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
  action: image("game1-hd/action.webp"), stance: image("game1-hd/stance.webp"),
  legs: image("game1-hd/legs.webp"), low: image("game1-hd/low.webp"), events: image("game1-hd/events.webp"),
  guards: image("game1-hd/guards.webp"), scout: image("game1-hd/scout.webp"),
  reactions: image("game1-hd/reactions.webp"),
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
  const layers: number[][] = [];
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
      source.push(sheet, u, v, w, h);
      assert.ok(dw > 0 && dh > 0 && Math.abs(dw / w - dh / h) < 1e-9,
        `角色 ${type} 动作 ${sequence} 第 ${index} 帧变形，${w}×${h} → ${dw}×${dh}`);
      const [l, t] = map(x, y), [r, b] = map(x + dw, y + dh);
      bounds = [Math.min(l, r) - 60, Math.min(t, b) - 120, Math.max(l, r) - 60, Math.max(t, b) - 120].map(Math.round);
      layers.push(bounds);
      assert.ok(layers.length <= 2, "最多拼接上身和腿两层");
      if (layers.length === 2) {
        const [a, b] = layers;
        bounds = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
      }
      direction = Math.sign(r - l);
    },
    fillRect() { marks++; },
  } as unknown as CanvasRenderingContext2D;
  const drawn = drawActor(context, actor, 60, 120, art);
  assert.equal(stack.length, 0);
  assert.deepEqual(map(3, 7), [3, 7]);
  assert.equal(drawn, !!source.length);
  return { drawn, layers, bounds, source, direction, marks };
}

assert.deepEqual(frame(0, 0).bounds, [-8, -38, 23, 0]);
assert.deepEqual(frame(0, MIRROR_FLAG).bounds, [-23, -38, 8, 0]);
assert.deepEqual(frame(0, FLIP_VERTICAL_BIT).bounds, [-8, 0, 23, 38]);
assert.equal(frame(0, 0).direction, -1);
assert.equal(frame(0, MIRROR_FLAG).direction, 1);
assert.notDeepEqual(frame(0, 2).source, frame(0, 2, 1).source);
assert.deepEqual(frame(0, 3).bounds, [-10, -35, 19, 0]);
assert.deepEqual(frame(0, 19).bounds, [-13, -22, 12, 0]);
assert.deepEqual(frame(0, 19, 2).bounds, [-12, -22, 13, 0]);
assert.deepEqual(frame(0, 24).bounds, [-11, -40, 9, -5]);
assert.deepEqual(frame(0, 27).bounds, [-9, -37, 13, -12]);
assert.notEqual(frame(0, 18).direction, frame(0, 25).direction);
assert.deepEqual(frame(0, 6).bounds, [-9, -40, 24, 0], "闪光不应拉宽人物");
assert.ok(frame(0, 6).marks > 0);
assert.equal(frame(0, 6, 1).marks, 0);
assert.equal(frame(0, 29).marks, 0, "空弹匣不应绘制闪光");
assert.ok(frame(0, 23).marks > 0);
assert.deepEqual(frame(1, 3).bounds, [-21, -41, 13, 0]);
assert.equal(frame(1, 0).direction, -1);
assert.notDeepEqual(frame(2, 0).bounds, frame(2, 0, 1).bounds, "士兵待机仍保留一格起伏");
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
      const id = def["sequencePoseIndices"][seq][i];
      const dx = def.poseModuleOffsetX[id], dy = def.poseModuleOffsetY[id];
      const { widths, heights } = def["atlas"];
      const parts = Array.from(def["poseModuleFrames"][id]);
      assert.ok(l >= Math.min(...dx) && t >= Math.min(...dy));
      assert.ok(r <= Math.max(...parts.map((c, j) => dx[j] + widths[c])));
      assert.equal(b, Math.max(...parts.map((c, j) => dy[j] + heights[c])), "落脚点应和原包一致");
      assert.deepEqual(mirrored.bounds, [-r, t, -l, b]);
      assert.deepEqual(mirrored.source, normal.source);
      frames++;
    }
  }
}
const walk = Array.from({ length: 4 }, (_, i) => frame(0, 2, i));
assert.equal(new Set(walk.map(p => p.source[1])).size, 4, "四个腿部姿势不可合并");
for (const pose of walk) {
  assert.equal(pose.layers.length, 2);
  const [feet, upper] = pose.layers;
  assert.equal(feet[3], 1);
  assert.deepEqual([upper[0], upper[2]], [-6, 25]);
  assert.equal(upper[3] - upper[1], 24);
  assert.equal(upper[3] - feet[1], 2, "腰带要压住腿部");
}
assert.deepEqual(walk.map(p => p.layers[1][1]), [-38, -39, -38, -39]);
for (const type of [1, 2]) {
  const steps = Array.from({ length: 4 }, (_, i) => frame(type, 1, i));
  assert.equal(new Set(steps.map(p => p.source[1])).size, 4);
  for (const p of steps) assert.equal(p.source[5], type === 1 ? art.scout : art.cast);
}
// 换手、跳跃、招手和敬礼必须有不同的姿势，单靠调整同一张裁图的尺寸也应报错。
for (const [action, ...indices] of [[1, 0, 1, 4, 6, 7], [28, 0, 1, 2, 5, 6, 7], [14, 0, 1]]) {
  const crops = indices.map(i => JSON.stringify(frame(0, action, i).source));
  assert.equal(new Set(crops).size, indices.length, `动作 ${action} 缺少独立姿势`);
}
assert.equal(new Set([3, 4, 17].map(a => JSON.stringify(frame(0, a).source))).size, 3);
assert.equal(frame(0, 28, 6).source[0], art.reactions);
const windup = frame(0, 20);
const sweep = frame(0, 21);
assert.deepEqual(windup.source, [art.action, 80, 74, 281, 317]);
assert.deepEqual(sweep.source, [art.action, 491, 69, 280, 322]);
console.log(`一代人物 ${frames} 帧动作、原画锚点、镜像、步态、翻滚接招、特效时机和回退通过`);
