import assert from "node:assert/strict";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game2/src/index.ts";
import { ActorBase } from "../../../game2/src/ActorBase.ts";
import { SpriteDef } from "../../../game2/src/SpriteDef.ts";
import { MIRROR_FLAG } from "../../../game2/src/constants.ts";
import { drawProp } from "../../src/game2-hd/props.ts";

await loadGameFixtures(2);

function sample(type: number, action: number, index = 0) {
  const actor = new ActorBase(type, SpriteDef.loadFromArchive(type)!);
  actor.setAction(action);
  actor.frameIndex = index;
  actor.paint = () => assert.fail("道具不可重复执行原版绘制");
  Object.freeze(actor);
  const points: number[][] = [];
  let sx = 1, sy = 1, saves = 0;
  const ctx = {
    save() { saves++; },
    restore() { saves--; },
    translate(x: number, y: number) { assert.deepEqual([x, y], [50, 71]); },
    scale(x: number, y: number) { sx *= x; sy *= y; },
    beginPath() {}, stroke() {},
    moveTo(x: number, y: number) { points.push([x * sx, y * sy]); },
    quadraticCurveTo(x: number, y: number, a: number, b: number) { this.moveTo(x, y); this.moveTo(a, b); },
    fillRect(x: number, y: number, w: number, h: number) { this.moveTo(x, y); this.moveTo(x + w, y + h); },
    drawImage(_source: unknown, x: number, y: number, w: number, h: number) { this.fillRect(x, y, w, h); },
  };
  const drawn = drawProp(ctx as unknown as CanvasRenderingContext2D, actor, 50, 71);
  assert.equal(saves, 0);
  assert.equal(drawn, points.length > 0);
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  return { points, bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}

assert.deepEqual([0, 1, 2].map(i => sample(7, i).bounds), [
  [-8, -17, 9, 0], [-7, -18, 8, 0], [-7, -14, 8, 0],
]);
assert.deepEqual(sample(7, 2 | MIRROR_FLAG).bounds, [-8, -14, 7, 0]);
// 五组云和海鸥的两种翼形都必须交回原包绘制，不能在道具层重画或重复叠加。
for (const i of [0, 1, 2, 3, 4]) assert.deepEqual(sample(14, i).points, []);
for (let i = 0; i < 6; i++) {
  assert.deepEqual(sample(15, 0, i).points, []);
  assert.deepEqual(sample(15, MIRROR_FLAG, i).points, []);
}
console.log("二代三种补给通过，云和海鸥全部沿用原包动态拼帧");
