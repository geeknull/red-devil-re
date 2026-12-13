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
const defs = [0, 1, 2, 3].map(id => SpriteDef.loadFromBin(id)!);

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
for (const type of [0, 1, 2]) {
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
const hero = new ActorBase(0, defs[0]);
hero.orientation = 270;
assert.equal(drawActor(ctx, hero, 0, 0), false);
hero.orientation = 0;
hero.currentFrame = 99;
assert.equal(drawActor(ctx, hero, 0, 0), false);
// 翻滚接招和空弹匣不能借用普通开火画面。
assert.notEqual(frame(0, 20).layers.at(-1), frame(0, 21).layers.at(-1));
assert.ok(frame(0, 6).layers.length > frame(0, 6, 1).layers.length);
console.log(`一代人物 ${total} 帧，所有部件位置、大小、四种朝向与原包拼帧一致`);
