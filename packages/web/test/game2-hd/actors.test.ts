// node --experimental-transform-types packages/web/test/game2-hd/actors.test.ts
import { compareParts } from "../hd/parts.ts";
import assert from "node:assert/strict";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game2/src/index.ts";
import { ActorBase } from "../../../game2/src/ActorBase.ts";
import { SpriteDef } from "../../../game2/src/SpriteDef.ts";
import { MIRROR_FLAG, FLIP_VERTICAL_BIT } from "../../../game2/src/constants.ts";
import { drawActor } from "../../src/game2-hd/actors.ts";

await loadGameFixtures(2);
const defs = Array.from({ length: 8 }, (_, type) => SpriteDef.loadFromArchive(type)!);

function frame(type: number, action: number, i = 0, x = 60, y = 120) {
  const def = defs[type];
  const actor = new ActorBase(type, def);
  actor.setAction(action);
  actor.frameIndex = i;
  actor.palette = type > 0 && type < 6 ? 1 : 0;
  actor.paint = () => assert.fail("高清层不能二次调用角色 paint");
  Object.freeze(actor);
  return compareParts(
    g => def.drawFrame(g, x, y, action, i, actor.palette, actor.drawAlpha),
    ctx => drawActor(ctx, actor, x, y),
    `角色 ${type} 动作 ${action} 帧 ${i}`,
  );
}

let total = 0;
for (const type of [0, 1, 2, 3, 4, 5, 6]) {
  const def = defs[type];
  for (let action = 0; action < def.getActionCount(); action++) {
    for (let i = 0; i < def.getFrameCount(action); i++) {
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
const unsupported = new ActorBase(7, defs[7]);
assert.equal(drawActor(ctx, unsupported, 0, 0), false);
const hero = new ActorBase(0, defs[0]);
hero.frameIndex = 99;
assert.equal(drawActor(ctx, hero, 0, 0), false);
// 首关甲板 F562/F563 向左俯冲，五个部件先旋转再镜像。
for (const y of [86, 81]) {
  assert.deepEqual(frame(0, 25 | MIRROR_FLAG, 0, 132, y).transforms, [4, 4, 2, 4, 4, 2, 4]);
}
for (const action of [30, 31]) {
  const wrist = [1, 2, 3, 4].map(i => {
    const group = defs[0]["actionFrameGroups"][action][i];
    const part = defs[0]["groupTileIndices"][group].indexOf(i === 2 || i === 3 ? 67 : 66);
    assert.ok(part >= 0);
    return frame(0, action, i).layers[part];
  });
  assert.notEqual(wrist[0], wrist[1]);
  assert.equal(wrist[1], wrist[2]);
  assert.equal(wrist[0], wrist[3]);
}
console.log(`二代人物 ${total} 帧，所有部件位置、大小、四种朝向与原包拼帧一致`);
