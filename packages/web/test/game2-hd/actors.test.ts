// node --experimental-transform-types packages/web/test/game2-hd/actors.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Graphics } from "@red-devil/j2me-shim";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game2/src/index.ts";
import { ActorBase } from "../../../game2/src/ActorBase.ts";
import { SpriteDef } from "../../../game2/src/SpriteDef.ts";
import { MIRROR_FLAG, FLIP_VERTICAL_BIT } from "../../../game2/src/constants.ts";
import { drawActor, type ActorArt } from "../../src/game2-hd/actors.ts";

await loadGameFixtures(2);
const defs = Array.from({ length: 7 }, (_, type) => SpriteDef.loadFromArchive(type)!);
function image(path: string) {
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
  navy: image("game2-hd/navy.webp"),
};

type Transform = (x: number, y: number) => [number, number];

function frame(type: number, action: number, index = 0, x = 0, y = 0) {
  const def = defs[type];
  const actor = new ActorBase(type, def);
  actor.setAction(action);
  actor.frameIndex = index;
  actor.palette = type > 0 && type < 5 ? 1 : 0;
  actor.paint = () => assert.fail("高清人物不可重绘原画");
  Object.freeze(actor);

  // 独立调用原作的拼帧器采集各图块最终的裁剪区，作为高清人物不能超出的边界。
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  const transforms: number[] = [];
  const graphics = {
    setClip(dx: number, dy: number, w: number, h: number) {
      l = Math.min(l, dx); t = Math.min(t, dy);
      r = Math.max(r, dx + w); b = Math.max(b, dy + h);
    },
    drawRegion(_source: unknown, _x: number, _y: number, _w: number, _h: number, transform: number) {
      transforms.push(transform);
    },
  } as unknown as Graphics;
  def.drawFrame(graphics, x, y, action, index, actor.palette, 0);

  let map: Transform = (a, b) => [a, b];
  const stack: Transform[] = [];
  let body: number[] = [], source: number[] = [], direction = 0, effects = 0;
  const layers: number[][] = [];
  const rotations: number[] = [];
  const context = {
    save() { stack.push(map); },
    restore() { map = stack.pop()!; },
    translate(dx: number, dy: number) {
      const before = map;
      map = (a, b) => before(a + dx, b + dy);
    },
    scale(sx: number, sy: number) {
      const before = map;
      map = (a, b) => before(a * sx, b * sy);
    },
    rotate(angle: number) {
      rotations.push(angle);
      const before = map, c = Math.cos(angle), s = Math.sin(angle);
      map = (a, b) => before(a * c - b * s, a * s + b * c);
    },
    drawImage(_image: HTMLImageElement, u: number, v: number, w: number, h: number, dx: number, dy: number, dw: number, dh: number) {
      assert.ok(dw > 0 && dh > 0 && Math.abs(dw / w - dh / h) < 1e-9,
        `角色 ${type} 动作 ${action} 第 ${index} 帧变形，${w}×${h} → ${dw}×${dh}`);
      source.push(u, v, w, h);
      const [x0, y0] = map(dx, dy), [x1, y1] = map(dx + dw, dy + dh);
      body = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)].map(Math.round);
      layers.push(body);
      assert.ok(layers.length <= 2, "最多拼接上身和腿两层");
      if (layers.length === 2) {
        const [a, b] = layers;
        body = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
      }
      direction = Math.sign(x1 - x0);
    },
    fillRect() { effects++; },
  } as unknown as CanvasRenderingContext2D;
  const drawn = drawActor(context, actor, x, y, art);
  assert.deepEqual(map(2, 3), [2, 3]);
  assert.equal(stack.length, 0);
  assert.equal(drawn, body.length > 0);
  if (drawn) {
    assert.ok(body[0] >= l && body[1] >= t && body[2] <= r && body[3] <= b,
      `角色 ${type} 动作 ${action} 第 ${index} 帧偏出原拼帧`);
  }
  return { drawn, layers, body, source, direction, effects, transforms, rotations };
}

// 首关回放 F562 和 F563。两帧都是向左俯冲，其中五个部件先旋转再镜像。
for (const y of [86, 81]) {
  const dive = frame(0, 25 | MIRROR_FLAG, 0, 132, y);
  assert.deepEqual(dive.transforms, [4, 4, 2, 4, 4, 2, 4]);
  assert.deepEqual(dive.body, [107, y - 19, 154, y + 8]);
  assert.deepEqual(dive.source, [439, 524, 366, 209]);
  assert.equal(dive.direction, 1);
}
const opponent = frame(3, 8, 0, 50, 81);
assert.deepEqual(opponent.body, [35, 44, 74, 81]);
assert.equal(opponent.direction, 1);
assert.notDeepEqual(opponent.source, frame(3, 8, 1).source);
assert.notDeepEqual(frame(3, 8, 1).source, frame(3, 8, 3).source);
assert.deepEqual(frame(0, 26).body, [-22, -20, 25, 7]);
assert.ok(frame(0, 26).effects > 0);
assert.equal(frame(0, 25).effects, 0);
assert.deepEqual(frame(0, 19).body, [-12, -41, 8, -6]);
assert.notEqual(frame(0, 18).direction, frame(0, 20).direction);
assert.equal(frame(5, 0).drawn, false);

let total = 0;
for (const type of [0, 1, 2, 3, 4, 6]) {
  const def = defs[type];
  for (let action = 0; action < def.getActionCount(); action++) {
    for (let i = 0; i < def.getFrameCount(action); i++) {
      const normal = frame(type, action, i);
      assert.ok(normal.drawn, `未覆盖角色 ${type} 动作 ${action} 第 ${i} 帧`);
      const [l, t, r, b] = normal.body;
      const mirror = frame(type, action | MIRROR_FLAG, i);
      assert.deepEqual(mirror.body, [-r, t, -l, b]);
      assert.deepEqual(mirror.source, normal.source);
      assert.deepEqual(frame(type, action | FLIP_VERTICAL_BIT, i).body, [l, -b, r, -t].map(n => n || 0));
      total++;
    }
  }
}
const walk = Array.from({ length: 4 }, (_, i) => frame(0, 1, i));
assert.equal(new Set(walk.map(p => p.source[0])).size, 4, "四个腿部姿势不可合并");
for (const pose of walk) {
  assert.equal(pose.layers.length, 2);
  const [feet, upper] = pose.layers;
  assert.equal(feet[3], 0);
  assert.deepEqual([upper[0], upper[2]], [-9, 22]);
  assert.equal(upper[3] - upper[1], 24);
  assert.equal(upper[3] - feet[1], 2, "腰带要压住腿部");
}
assert.deepEqual(walk.map(p => p.layers[1][1]), [-40, -39, -40, -39]);
for (const type of [1, 3, 4]) {
  const steps = Array.from({ length: 4 }, (_, i) => frame(type, 3, i));
  assert.equal(new Set(steps.map(p => p.source[0])).size, 4);
}
assert.deepEqual(frame(0, 3).source, [723, 179, 392, 328], "倒地过渡应低头跪下");
assert.deepEqual(frame(4, 1).source, [113, 565, 205, 230], "哨兵跪倒时不能变成戴盔士兵蹲姿");
assert.deepEqual(frame(4, 2).source, [868, 677, 338, 118], "哨兵趴下时也不能戴盔");
assert.notDeepEqual(frame(0, 7).body, frame(0, 29, 1).body, "举手时应保留原作的一格起伏");
assert.deepEqual(frame(0, 10, 1).rotations, [-Math.PI / 4]);
assert.deepEqual(frame(0, 10, 2).rotations, [Math.PI / 4]);
assert.deepEqual(frame(0, 10, 3).rotations, []);
assert.deepEqual(frame(0, 11, 1).rotations, [-Math.PI / 4]);
const windup = frame(0, 24, 0);
const sweep = frame(0, 24, 3);
assert.deepEqual(windup.source, [80, 74, 281, 317]);
assert.deepEqual(sweep.source, [491, 69, 280, 322]);
console.log(`二代人物 ${total} 帧姿势、原包外框、镜像、步态、翻滚接招和甲板 F562/F563 通过`);
