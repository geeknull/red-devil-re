import { createHash } from "node:crypto";
import { stateFields } from "./state.ts";
import type { Script } from "./fixture.ts";
import type { Scene } from "./cases.ts";

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function imageHash(images: Buffer[]) {
  const hash = createHash("sha256");
  for (const bytes of images) hash.update(bytes);
  return hash.digest("hex");
}

export function verifyFrames(scene: Scene, web: Buffer[], reference?: Buffer[]): void {
  const { title, frames, width, height, rgbHash } = scene;
  if (!frames.length) throw new Error(`${title} 没有指定对照帧`);
  for (const [label, images] of [["Web", web], ["FreeJ2ME", reference]] as const) {
    if (!images) continue;
    if (images.length !== frames.length) {
      throw new Error(`${title} ${label} 需要 ${frames.length} 帧，实际 ${images.length} 帧`);
    }
    for (let i = 0; i < images.length; i++) {
      if (images[i]?.length !== width * height * 3) {
        throw new Error(`${title} ${label} F${frames[i]} 缺少完整的 ${width}×${height} RGB 数据`);
      }
    }
  }
  if (reference) {
    // 先独立检查模拟器采样。事件错位或漏帧不能归咎于移植。
    const actual = imageHash(reference);
    if (actual !== rgbHash) {
      throw new Error(`${title} 模拟器序列与已核对样本不符（${actual}），请检查采样是否漏帧或错位`);
    }
    for (let i = 0; i < frames.length; i++) {
      const a = reference[i], b = web[i];
      if (a.equals(b)) continue;
      let first = -1, count = 0;
      for (let j = 0; j < a.length; j += 3) {
        if (a[j] === b[j] && a[j + 1] === b[j + 1] && a[j + 2] === b[j + 2]) continue;
        if (first < 0) first = j;
        count++;
      }
      const color = (buf: Buffer) => "#" + buf.toString("hex", first, first + 3);
      const x = (first / 3) % width, y = Math.floor(first / 3 / width);
      throw new Error(`${title} F${frames[i]} 有 ${count} 个像素不同，首处 (${x},${y})，FreeJ2ME ${color(a)}，Web ${color(b)}`);
    }
  } else if (imageHash(web) !== rgbHash) {
    throw new Error(`${title} Web 像素摘要不符。请运行 pnpm test:pixels 定位首个差异`);
  }
}

const playerX = stateFields.indexOf("playerX"), playerY = stateFields.indexOf("playerY");

type Trace = { states: string[]; saved?: string | null };

// 单独钉住所到达的阶段，防止更新指纹时误把卡在菜单、跳关或没存盘的回放收进来。
export function verifyStates(scene: Scene, script: Script, web: Trace, reference?: Trace) {
  const { fixture, title, game } = scene;
  if (!fixture) throw new Error("缺少回放定义");
  const expected = [...fixture.checkpoints];
  if (fixture.mode === "results") {
    if (script.settlements?.length !== (game === 1 ? 8 : 7)) throw new Error(`${title} 结算关数不符`);
    for (const [level, frame] of script.settlements.entries()) {
      expected.push([frame - 1, 10, level], [frame, 16, level]);
    }
  } else if (script.settlements) {
    throw new Error(`${title} 按键回放禁止注入结算`);
  }
  for (const [label, trace] of [["FreeJ2ME", reference], ["Web", web]] as const) {
    if (!trace) continue;
    const { states, saved } = trace;
    if (states.length !== script.frames) throw new Error(`${title} ${label} 状态帧数错误 ${states.length}/${script.frames}`);
    const positions = new Set<string>();
    for (const [f, row] of states.entries()) {
      const values = row.split(",");
      if (values.length !== stateFields.length || Number(values[0]) !== f + 1) {
        throw new Error(`${title} ${label} F${f} 状态缺列或帧号错误`);
      }
      if (label === "Web" && reference && row !== reference.states[f]) {
        const original = reference.states[f].split(",");
        const column = values.findIndex((v, i) => v !== original[i]);
        throw new Error(`${title} F${f} ${stateFields[column]} 不同，FreeJ2ME ${original[column]}，Web ${values[column]}`);
      }
      if (fixture.mode !== "results" && values[1] === "10" && Number(values[2]) === fixture.level
          && (game === 1 || values[5] === "0") && values[playerX] !== "") positions.add(values[playerX]);
    }
    if (fixture.mode !== "results" && positions.size < 2) throw new Error(`${title} ${label} 未在目标关内移动`);
    for (const [f, ui, level] of expected) {
      const row = states[f]?.split(",");
      if (row?.[1] !== String(ui) || row[2] !== String(level)) {
        throw new Error(`${title} ${label} F${f} 应进入关卡索引 ${level}、状态 ${ui}`);
      }
    }
    for (const [f, x, y] of fixture.positions ?? []) {
      const row = states[f]?.split(",");
      if (row?.[playerX] !== String(x * 1024) || row[playerY] !== String(y * 1024)) {
        throw new Error(`${title} ${label} F${f} 玩家应位于 (${x},${y})`);
      }
    }
    if (saved !== fixture.saved) throw new Error(`${title} ${label} 落盘存档应为 ${fixture.saved}，实际 ${saved}`);
    const hash = sha256(Buffer.from(states.join("\n")));
    if (hash !== fixture.stateHash) throw new Error(`${title} ${label} 状态摘要不符 ${hash}，请用 pnpm test:pixels 现场对照`);
  }
}
