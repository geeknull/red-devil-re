// node --experimental-transform-types packages/web/test/game1-hd/actors.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerResource } from "@red-devil/j2me-shim";
// 保持与一代行为测试相同的模块初始化顺序，避开 ActorBase 和 ProjectileActor 的循环引用。
import "../../../game1/src/ProjectileActor.ts";
import { ActorBase } from "../../../game1/src/ActorBase.ts";
import { SpriteDef } from "../../../game1/src/SpriteDef.ts";
import { FLIP_VERTICAL_BIT, MIRROR_FLAG } from "../../../game1/src/constants.ts";
import { drawActor, type ActorArt } from "../../src/game1-hd/actors.ts";

for (const name of ["a", "t"]) {
  registerResource(`/res/${name}.bin`, readFileSync(new URL(`../../public/res/${name}.bin`, import.meta.url)));
}
const defs = [0, 1, 2, 3].map(id => SpriteDef.loadFromBin(id)!);
function image(path: string) {
  // 从实际图集头读取尺寸，检查每个姿势的取图边界。
  const file = readFileSync(new URL(`../../public/${path}`, import.meta.url));
  if (path.endsWith(".webp")) {
    assert.equal(file.toString("ascii", 8, 16), "WEBPVP8L");
    const size = file.readUInt32LE(21);
    return { naturalWidth: (size & 0x3fff) + 1, naturalHeight: ((size >>> 14) & 0x3fff) + 1 } as HTMLImageElement;
  }
  return { naturalWidth: file.readUInt32BE(16), naturalHeight: file.readUInt32BE(20) } as HTMLImageElement;
}
const art: ActorArt = {
  cast: image("deck/cast.png"), turns: image("deck/turns.png"),
  extra: image("game1-hd/extra.webp"), motion: image("game1-hd/motion.webp"),
};
type Transform = (x: number, y: number) => [number, number];

// 记录画布变换后的目标矩形，与原包逐帧检查出的部件边界比较。
function frame(type: number, sequence: number, index = 0, rotation = 0) {
  const actor = new ActorBase(type, defs[type]);
  actor.setFrame(sequence);
  actor.currentFrame = index;
  actor.orientation = rotation;
  actor.paint = () => assert.fail("高清层不能二次调用角色 paint");
  Object.freeze(actor);
  let map: Transform = (x, y) => [x, y];
  const stack: Transform[] = [];
  let source: unknown[] = [], bounds: number[] = [], direction = 0, marks = 0;
  const context = {
    save() { stack.push(map); },
    restore() { map = stack.pop()!; },
    translate(x: number, y: number) {
      const before = map;
      map = (a, b) => before(a + x, b + y);
    },
    scale(x: number, y: number) {
      const before = map;
      map = (a, b) => before(a * x, b * y);
    },
    rotate(angle: number) {
      const before = map, c = Math.cos(angle), s = Math.sin(angle);
      map = (a, b) => before(a * c - b * s, a * s + b * c);
    },
    drawImage(sheet: HTMLImageElement, u: number, v: number, w: number, h: number, x: number, y: number, dw: number, dh: number) {
      assert.equal(source.length, 0, "同一角色同帧只绘制一个姿势");
      source = [sheet, u, v, w, h];
      const [l, t] = map(x, y), [r, b] = map(x + dw, y + dh);
      bounds = [Math.min(l, r) - 60, Math.min(t, b) - 120, Math.max(l, r) - 60, Math.max(t, b) - 120].map(Math.round);
      direction = Math.sign(r - l);
    },
    fillRect() { marks++; },
  } as unknown as CanvasRenderingContext2D;
  const drawn = drawActor(context, actor, 60, 120, art);
  assert.equal(stack.length, 0);
  assert.deepEqual(map(3, 7), [3, 7]);
  assert.equal(drawn, !!source.length);
  return { drawn, bounds, source, direction, marks };
}

assert.deepEqual(frame(0, 0).bounds, [-10, -38, 25, 0]);
assert.deepEqual(frame(0, MIRROR_FLAG).bounds, [-25, -38, 10, 0]);
assert.deepEqual(frame(0, FLIP_VERTICAL_BIT).bounds, [-10, 0, 25, 38]);
assert.equal(frame(0, 0).direction, -1);
assert.equal(frame(0, MIRROR_FLAG).direction, 1);
assert.notDeepEqual(frame(0, 2).source, frame(0, 2, 1).source);
assert.deepEqual(frame(0, 3).bounds, [-17, -35, 26, 0]);
assert.deepEqual(frame(0, 19).bounds, [-13, -26, 12, 0]);
assert.deepEqual(frame(0, 19, 2).bounds, [-12, -25, 13, 0]);
assert.deepEqual(frame(0, 24).bounds, [-11, -46, 9, -5]);
assert.deepEqual(frame(0, 27).bounds, [-9, -38, 13, -12]);
assert.notEqual(frame(0, 18).direction, frame(0, 25).direction);
assert.deepEqual(frame(0, 6).bounds, [-10, -40, 25, 0], "闪光不应拉宽人物");
assert.ok(frame(0, 6).marks > 0);
assert.equal(frame(0, 6, 1).marks, 0);
assert.equal(frame(0, 29).marks, 0, "空弹匣不应绘制闪光");
assert.ok(frame(0, 23).marks > 0);
assert.deepEqual(frame(1, 3).bounds, [-21, -41, 13, 0]);
assert.equal(frame(1, 0).direction, -1);
assert.notDeepEqual(frame(1, 1).source, frame(1, 1, 1).source);
assert.notDeepEqual(frame(1, 2).source, frame(2, 2).source);
assert.notDeepEqual(frame(2, 2).source, frame(2, 2, 1).source);
assert.equal(frame(3, 0).drawn, false);
assert.equal(frame(0, 0, 0, 270).drawn, false);
assert.equal(frame(0, 0, 99).drawn, false);
let frames = 0;
for (const type of [0, 1, 2]) {
  const def = defs[type];
  for (let seq = 0; seq < def.getSequenceCount(); seq++) {
    for (let i = 0; i < def.getSequenceFrameCount(seq); i++) {
      const normal = frame(type, seq, i);
      const mirrored = frame(type, seq | MIRROR_FLAG, i);
      assert.ok(normal.drawn && mirrored.drawn, `缺少角色 ${type} 动作 ${seq} 帧 ${i}`);
      const [l, t, r, b] = normal.bounds;
      assert.deepEqual(mirrored.bounds, [-r, t, -l, b]);
      assert.deepEqual(mirrored.source, normal.source);
      frames++;
    }
  }
}
console.log(`一代人物 ${frames} 帧动作、原画锚点、镜像、特效时机和回退通过`);
