import assert from "node:assert/strict";
import { test } from "node:test";
import { Graphics } from "../../../j2me-shim/src/Graphics.ts";
import { scenes } from "./cases.ts";
import { sha256, verifyFrames } from "./compare.ts";
import { checkHeader, reader, stableChanges } from "./emulator.ts";

const frame = Buffer.alloc(176 * 208 * 3);
const scene = { ...scenes[0], frames: [213], rgbHash: sha256(frame) };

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
