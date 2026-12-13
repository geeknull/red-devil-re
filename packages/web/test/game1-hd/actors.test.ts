// node --experimental-transform-types packages/web/test/game1-hd/actors.test.ts
import { compareParts } from "../hd/parts.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerResource } from "@red-devil/j2me-shim";
// 保持与一代行为测试相同的模块初始化顺序，避开 ActorBase 和 ProjectileActor 的循环引用。
import "../../../game1/src/ProjectileActor.ts";
import { ActorBase } from "../../../game1/src/ActorBase.ts";
import { SpriteDef } from "../../../game1/src/SpriteDef.ts";
import { FLIP_VERTICAL_BIT, MIRROR_FLAG } from "../../../game1/src/constants.ts";
import { drawActor } from "../../src/game1-hd/actors.ts";

for (const name of ["a", "t"]) {
  registerResource(`/res/${name}.bin`, readFileSync(new URL(`../../public/res/${name}.bin`, import.meta.url)));
}
const defs = Object.fromEntries([0, 1, 2, 3, 4, 5, 13, 18].map(id => [id, SpriteDef.loadFromBin(id)!]));

function frame(type: number, action: number, i = 0, x = 60, y = 120) {
  const def = defs[type];
  const actor = new ActorBase(type, def);
  actor.setFrame(action);
  actor.currentFrame = i;
  actor.paint = () => assert.fail("高清层不能二次调用角色 paint");
  Object.freeze(actor);
  return compareParts(
    g => def.paintSequenceFrame(g, x, y, action, i, actor.drawParam, actor.orientation),
    ctx => drawActor(ctx, actor, x, y),
    `角色 ${type} 动作 ${action} 帧 ${i}`,
  );
}

let total = 0;
for (const type of [0, 1, 2, 4, 5, 18]) {
  const def = defs[type];
  for (let action = 0; action < def.getSequenceCount(); action++) {
    for (let i = 0; i < def.getSequenceFrameCount(action); i++) {
      const normal = frame(type, action, i);
      for (const flip of [MIRROR_FLAG, FLIP_VERTICAL_BIT, MIRROR_FLAG | FLIP_VERTICAL_BIT]) {
        const mirror = frame(type, action | flip, i);
        normal.layers.forEach((part, n) => assert.equal(mirror.layers[n], part));
      }
      total++;
    }
  }
}
const ctx = {} as CanvasRenderingContext2D;
const unsupported = new ActorBase(3, defs[3]);
assert.equal(drawActor(ctx, unsupported, 0, 0), false);
// 13 号实际是一台绿色电台，仍走道具绘制路径。
assert.equal(drawActor(ctx, new ActorBase(13, defs[13]), 0, 0), false);
const hero = new ActorBase(0, defs[0]);
hero.orientation = 270;
assert.equal(drawActor(ctx, hero, 0, 0), false);
hero.orientation = 0;
hero.currentFrame = 99;
assert.equal(drawActor(ctx, hero, 0, 0), false);
// 翻滚接招和空弹匣不能借用普通开火画面。
assert.notEqual(frame(0, 20).layers.at(-1), frame(0, 21).layers.at(-1));
assert.ok(frame(0, 6).layers.length > frame(0, 6, 1).layers.length);
// 白大褂转头只更换头部，士兵受击只覆盖额外的小图。
const heads = Array.from({ length: 6 }, (_, i) => frame(4, 0, i).layers);
assert.ok(heads.every(([coat]) => coat === heads[0][0]));
assert.deepEqual(heads.map(([, head]) => head === heads[0][1]), [true, true, false, false, true, true]);
const waiting = frame(5, 0).layers, hit = frame(5, 1).layers;
assert.equal(waiting.length, 2);
assert.equal(hit.length, 3);
assert.equal(hit[0], waiting[0]);
assert.equal(hit[1], waiting[1]);
// 军官站立时转头，四步走路共用侧脸，挥臂只改最上层的手臂。
const facing = frame(18, 0).layers, profile = frame(18, 0, 2).layers;
assert.equal(facing[0], profile[0]);
assert.equal(facing[1], profile[1]);
assert.notEqual(facing[2], profile[2]);
const gait = Array.from({ length: 4 }, (_, i) => frame(18, 1, i).layers);
assert.equal(new Set(gait.map(([body]) => body)).size, 4);
assert.ok(gait.every(([, head]) => head === profile[2]));
const wave = frame(18, 2).layers, salute = frame(18, 2, 1).layers;
assert.equal(wave[0], salute[0]);
assert.notEqual(wave[1], salute[1]);
assert.notEqual(frame(18, 3).layers[0], frame(18, 4).layers[0]);
assert.equal(total, 123);
console.log(`一代人物 ${total} 帧，所有部件位置、大小、四种朝向与原包拼帧一致`);
