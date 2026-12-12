import assert from "node:assert/strict";
import { test } from "node:test";
import { Graphics } from "../../../j2me-shim/src/Graphics.ts";
import type { Image } from "../../../j2me-shim/src/Image.ts";
import { Canvas } from "../../../j2me-shim/src/Runtime.ts";
import { scenes } from "./cases.ts";
import { sha256, verifyFrames } from "./compare.ts";
import { checkHeader, reader, stableChanges } from "./emulator.ts";
import { loadScript, parseScript } from "./fixture.ts";

const frame = Buffer.alloc(176 * 208 * 3);
const scene = { ...scenes[0], frames: [213], rgbHash: sha256(frame) };

test("按键回放保留重复按下和同帧事件顺序，拒绝乱序、缺帧、坏存档和非法键值", () => {
  const header = "# 二代\nseed=54321\nframes=3\nsave=0,0,1,0,0\n";
  const keys = "0,49,1\n1,49,1\n1,49,0\n1,-22,1";
  assert.deepEqual(parseScript(header + keys, 2, 2), {
    seed: 54321, save: [0, 0, 1, 0, 0], keys: [[0, 49, 1], [1, 49, 1], [1, 49, 0], [1, -22, 1]],
  });
  assert.throws(() => parseScript(header, 3, 2), /帧数/);
  assert.throws(() => parseScript(header, 2, 1), /存档/);
  assert.throws(() => parseScript(header.replace("1,0,0", "256,0,0"), 2, 2), /存档/);
  for (const event of ["1,5,1\n0,5,0", "3,5,1", "0,5,2", "1,,1"]) {
    assert.throws(() => parseScript(header + event, 2, 2), /按键/);
  }
});

test("实战样本保留镜像旋转和结算的目标帧号，以及触发二段跳的连续按键", async () => {
  const win = scenes.find(s => s.fixture?.name === "game2-beat-level0")!;
  const lose = scenes.find(s => s.fixture?.name === "game2-fail-level2")!;
  for (const f of [208, 562, 563, 659, 667]) assert.ok(win.frames.includes(f));
  for (const f of [371, 379]) assert.ok(lose.frames.includes(f));
  const script = await loadScript(win);
  assert.deepEqual(script?.keys.filter(([f]) => f === 561 || f === 562), [[561, 49, 1], [562, 49, 1]]);
});

test("重绘结束或抛错后恢复整屏裁剪，下一帧无需主动设裁剪区", () => {
  const stack: boolean[] = [];
  let clipped = false;
  const ctx = {
    save() { stack.push(clipped); },
    restore() { clipped = stack.pop() ?? clipped; },
    beginPath() {}, rect() {}, clip() { clipped = true; }, translate() {},
    drawImage() { throw new Error("贴图失败"); },
  } as unknown as CanvasRenderingContext2D;
  class Screen extends Canvas {
    frame = 0;
    paint(g: Graphics) {
      assert.equal(clipped, false);
      if (++this.frame === 4) return;
      g.setClip(0, 195, 11, 9);
      assert.equal(clipped, true);
      if (this.frame === 2) throw new Error("绘制中断");
      if (this.frame === 3) {
        // 游戏会捕获绘制异常。drawRegion 的内部变换也必须在异常时释放。
        const img = { oracleId: "test", source() {} } as unknown as Image;
        assert.throws(() => g.drawRegion(img, 0, 0, 1, 1, 0, 0, 0, 20), /贴图失败/);
      }
    }
  }
  const screen = new Screen();
  screen.bindScreen({ drawImage() {} } as unknown as CanvasRenderingContext2D, ctx, {});
  screen.repaint();
  assert.equal(clipped, false);
  assert.throws(() => screen.repaint(), /绘制中断/);
  screen.repaint();
  screen.repaint();
  assert.equal(stack.length, 0);
});

test("横竖线和单点覆盖两端，斜线与后续绘制保留原样式", () => {
  const caps: string[] = [];
  const ctx = {
    lineCap: "butt", beginPath() {}, moveTo() {}, lineTo() {},
    stroke() { caps.push(this.lineCap); },
  };
  const graphics = new Graphics(ctx as unknown as CanvasRenderingContext2D, 8, 8);
  graphics.drawLine(1, 2, 6, 2);
  graphics.drawLine(3, 7, 3, 0);
  graphics.drawLine(2, 2, 2, 2);
  graphics.drawLine(1, 0, 4, 3);
  assert.deepEqual(caps, ["square", "square", "square", "butt"]);
  assert.equal(ctx.lineCap, "butt");
});

test("过滤刷新中间态，保留再次出现的非相邻重复画面", () => {
  const changed = stableChanges();
  const input = ["A", "A", "过渡", "B", "B", "B", "A", "A"];
  assert.deepEqual(input.filter(s => changed(Buffer.from(s))), ["A", "B", "A"]);
});

test("同一像素有多个通道不同只算一次，并能定位最后一行", () => {
  const altered = Buffer.from(frame);
  altered.set([255, 0, 128], altered.length - 3);
  verifyFrames(scene, [frame], [frame]);
  verifyFrames(scene, [frame]);
  assert.throws(() => verifyFrames(scene, [altered], [frame]), /F213 有 1 个像素不同.*\(175,207\).*#000000.*#ff0080/);
  assert.throws(() => verifyFrames(scene, [altered]), /Web 像素摘要不符/);
});

test("拒绝空序列、漏帧、短帧和两侧同时卡住的画面", () => {
  assert.throws(() => verifyFrames({ ...scene, frames: [] }, [], []), /没有指定/);
  assert.throws(() => verifyFrames(scene, [frame], []), /实际 0 帧/);
  assert.throws(() => verifyFrames(scene, [frame.subarray(1)], [frame]), /缺少完整/);
  const other = Buffer.alloc(frame.length, 1);
  assert.throws(() => verifyFrames(scene, [other], [other]), /模拟器序列/);
});

test("帧头校验尺寸、旋转与模拟器重启请求", () => {
  const header = Buffer.alloc(16);
  header[0] = 0xfe;
  header.writeUInt16BE(176, 1);
  header.writeUInt16BE(208, 3);
  checkHeader(header, scene);
  for (const index of [0, 2, 4, 5, 14]) {
    const bad = Buffer.from(header);
    bad[index] ^= 1;
    assert.throws(() => checkHeader(bad, scene), /帧头异常/);
  }
});

test("跨 stdout 分块读取，保留余下字节并拒绝意外 EOF", async () => {
  async function* chunks() {
    yield Buffer.from([1, 2]);
    yield Buffer.from([3, 4, 5]);
    yield Buffer.from([6]);
  }
  const read = reader(chunks());
  assert.deepEqual(await read(3), Buffer.from([1, 2, 3]));
  assert.deepEqual(await read(1), Buffer.from([4]));
  await assert.rejects(read(3), /2\/3/);
});
