// FreeJ2ME-Plus v1.52。短片段使用 libretro 前端，实战回放用同一 JAR 的 LCDUI。
// 协议见 https://github.com/TASEmulators/freej2me-plus/blob/1.52/src/org/recompile/freej2me/Libretro.java
import { execFile, spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { save, type Scene } from "./cases.ts";
import { sha256 } from "./compare.ts";
import type { Script } from "./fixture.ts";

const root = resolve(import.meta.dirname, "../../../..");
const emulator = process.env.FREEJ2ME_LR_JAR ?? join(root, "tools/emulator/freej2me-v1.52/freej2me-lr.jar");
const lrHash = "358992e0b71b5b6a370c5f07b6fbd050fda3cb1fde7256bf818f1bbe20245dd4";

async function checked(path: string, expected: string): Promise<Buffer> {
  const file = await readFile(path);
  if (sha256(file) !== expected) throw new Error(`${path} 的 SHA-256 不符，期望 ${expected}`);
  return file;
}

async function prepare(dir: string, scene: Scene) {
  const jar = join(root, "reverse/game" + scene.game, "0-jar", scene.jar);
  await writeFile(join(dir, "game.jar"), await checked(jar, scene.jarHash));
  await writeFile(join(dir, "lr.jar"), await checked(emulator, lrHash));
  if (scene.game === 2 || scene.fixture) return;

  // 只在空的临时目录准备 TGS_CT 第一条记录，不依赖本机曾启动过游戏。
  const rms = join(dir, "rms/Sina-RedDevil");
  await mkdir(rms, { recursive: true });
  const baseName = "ea0128eb06vedtx0nu";
  const meta = {
    rmsVersion: "1.0.0", ownerVersion: "1.0", ownerVendor: "TGS", ownerName: "Sina-RedDevil",
    baseName, recordName: "TGS_CT", compatibleLastId: 2, "tag:1": 0, ids: [1],
  };
  await writeFile(join(rms, baseName + ".rms"), JSON.stringify(meta, null, 2));
  await writeFile(join(rms, baseName + ".1"), Buffer.from(save));
}

// stdout 分块边界与 16 字节帧头、RGB 数据都无关。
export function reader(chunks: AsyncIterable<Buffer>) {
  const iter = chunks[Symbol.asyncIterator]();
  let tail: Buffer = Buffer.alloc(0);
  return async (length: number) => {
    const result = Buffer.allocUnsafe(length);
    let pos = 0;
    while (pos < length) {
      if (!tail.length) {
        const chunk = await iter.next();
        if (chunk.done) throw new Error(`模拟器输出提前结束，只收到 ${pos}/${length} 字节`);
        tail = chunk.value;
      }
      const n = tail.copy(result, pos);
      tail = tail.subarray(n);
      pos += n;
    }
    return result;
  };
}

function packet(type: number, value = 0) {
  const b = Buffer.alloc(5);
  b[0] = type;
  b.writeUInt32BE(value, 1);
  return b;
}

export function checkHeader(header: Buffer, scene: Scene) {
  const w = header.readUInt16BE(1), h = header.readUInt16BE(3);
  if (header[0] !== 0xfe || w !== scene.width || h !== scene.height || header[5] || header[14]) {
    throw new Error(`模拟器帧头异常 ${header.toString("hex")}，要求 ${scene.width}×${scene.height}、无旋转`);
  }
}

// 模拟器与取帧线程异步。连续读到两次相同的完整画面才接纳，去掉刷新途中的瞬间撕裂。
// 只合并相邻重复，A→B→A 中第二个 A 仍须参与比较。
export function stableChanges() {
  let previous: Buffer | undefined, accepted: Buffer | undefined;
  return (frame: Buffer) => {
    const stable = previous?.equals(frame);
    previous = frame;
    if (!stable || accepted?.equals(frame)) return false;
    accepted = frame;
    return true;
  };
}

// 只用原包的静态区域识别场景，不按 Web 输出寻找最相似的帧。
function isMenu(frame: Buffer) {
  // image.bin[2] 在 (18,9) 的前 15 行。
  const rows = [];
  for (let y = 9; y < 24; y++) {
    const start = (y * 176 + 18) * 3;
    rows.push(frame.subarray(start, start + 139 * 3));
  }
  return sha256(Buffer.concat(rows)) === "2636a740fd2b5b5dab9434ce4ca07d26188d4ad0fe16e2d5d2f9d606f4bfae7e";
}

function startsScene(scene: Scene, frame: Buffer) {
  if (scene.game === 2) return sha256(frame) === "57265bfadfd86b52c4b09e6898e61f5a4e3f546d5760184ca58b9d2746687ac8";
  // image.bin[3] 底栏顶端三行，避开会闪烁的图标。
  return sha256(frame.subarray(176 * 176 * 3, 179 * 176 * 3)) === "28b535d73498e28e195701a235efb943d52e0faec9df83317500bd58cee290e4";
}

export async function capture(scene: Scene, script?: Script) {
  const dir = await mkdtemp(join(tmpdir(), "red-devil-pixels-"));
  try {
    await prepare(dir, scene);
    if (scene.fixture) {
      if (!script) throw new Error("实战场景缺少回放");
      return await replayGame(dir, scene, script);
    }
    return { images: await sample(dir, scene), states: [] as string[], saved: undefined };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function javaOptions(dir: string) {
  return ["-Djava.awt.headless=true", "-Dfile.encoding=ISO_8859_1", "-Duser.home=" + dir, "-Djava.io.tmpdir=" + dir];
}

async function replayGame(dir: string, scene: Scene, script: Script) {
  const run = promisify(execFile);
  const options = { cwd: dir, env: { ...process.env, HOME: dir }, timeout: 60_000 };
  const classPath = [".", "game.jar", "lr.jar"].join(delimiter);
  // 原版通过 String.class 读资源。和 jvm-oracle 一样只把 res 放进 java.base，
  // 游戏类直接从已核验的原包加载，时钟和字节码均不修改。
  await mkdir(join(dir, "resources"));
  await run("jar", ["xf", "../game.jar", "res"], { ...options, cwd: join(dir, "resources") });
  await run("javac", ["-encoding", "UTF-8", "-cp", classPath, "-d", ".",
    join(import.meta.dirname, "GameReplay.java"), join(import.meta.dirname, "StateTrace.java"),
    join(import.meta.dirname, "results/ResultEntry.java")], options);
  const events = script.keys.map(key => key.join(" "));
  await writeFile(join(dir, "input.txt"), [script.seed, script.save.join(" ") || "empty", ...events].join("\n"));
  await run("java", [
    ...javaOptions(dir), "--patch-module", "java.base=resources", "--add-opens", "java.base/res=ALL-UNNAMED",
    "-cp", classPath, "tjge.GameReplay", scene.frames.join(","), String(script.frames), String(scene.game),
    script.settlements?.join(",") ?? "",
  ], options);
  const bytes = await readFile(join(dir, "frames.rgb"));
  const size = scene.width * scene.height * 3;
  if (bytes.length !== scene.frames.length * size) throw new Error(`${scene.title} 回放输出长度异常 ${bytes.length}`);
  const states = (await readFile(join(dir, "states.csv"), "utf8")).trimEnd().split("\n");
  const saves = (await readFile(join(dir, "saves.csv"), "utf8")).split("\n").filter(Boolean);
  const saved = (await readFile(join(dir, "saved.bin"))).join(",");
  return { images: scene.frames.map((_, i) => bytes.subarray(i * size, (i + 1) * size)), states, saved, saves };
}

async function sample(dir: string, scene: Scene) {
  // 原生分辨率、Standard 键位、关闭声音和加速。v1.52 对编码名称做字面比较。
  const args = [scene.width, scene.height, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 200, 0];
  const child = spawn("java", [
    ...javaOptions(dir), "-jar", "lr.jar", ...args.map(String),
  ], { cwd: dir, env: { ...process.env, HOME: dir }, stdio: ["pipe", "pipe", "inherit"] });
  let failure: Error | undefined;
  const stop = () => { child.kill("SIGKILL"); };
  const closed = new Promise<void>(done => child.once("close", () => done()));
  child.on("error", e => { failure = e; });
  child.stdin.on("error", e => { failure ??= e; stop(); });
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  const timeout = setTimeout(() => { failure = new Error("模拟器采样超时"); stop(); }, 60_000);
  const frames: Buffer[] = [];
  let menu = 0, changes = 0;
  let lastChange = Date.now();
  try {
    const read = reader(child.stdout);
    if ((await read(6)).toString() !== "+READY") throw new Error("FreeJ2ME 启动握手失败");
    const newline = (await read(1))[0];
    if ((newline === 13 ? (await read(1))[0] : newline) !== 10) throw new Error("模拟器握手格式异常");
    const file = Buffer.from("game.jar");
    child.stdin.write(Buffer.concat([packet(10, file.length), file]));
    const changed = stableChanges();
    let pressed: number | undefined;
    while (frames.length < scene.frames.length) {
      child.stdin.write(packet(15));
      checkHeader(await read(16), scene);
      const frame = await read(scene.width * scene.height * 3);
      if (changed(frame)) {
        changes++;
        lastChange = Date.now();
        if (pressed !== undefined) {
          child.stdin.write(packet(2, pressed));
          pressed = undefined;
        }
        if (frames.length || startsScene(scene, frame)) {
          frames.push(frame);
        } else if (scene.game === 1 && isMenu(frame)) {
          // 菜单首画面为 F42。看到 F99、F129 后依次按方向下、数字 0。
          ++menu;
          if (menu === 58 || menu === 88) {
            pressed = menu === 58 ? 1 : 6;
            child.stdin.write(packet(3, pressed));
          }
        }
      }
      await delay(7);
    }
    return frames;
  } catch (e) {
    const cause = failure ?? e;
    const stalled = Date.now() - lastChange;
    throw new Error(`${scene.title} 采样中断（画面变化 ${changes} 次，菜单 ${menu}，已采 ${frames.length} 帧，静止 ${stalled}ms）`, { cause });
  } finally {
    clearTimeout(timeout);
    stop();
    await closed;
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
  }
}
