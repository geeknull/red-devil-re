import assert from "node:assert/strict";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game2/src/index.ts";
import { ActorBase } from "../../../game2/src/ActorBase.ts";
import { SpriteDef } from "../../../game2/src/SpriteDef.ts";
import { MIRROR_FLAG } from "../../../game2/src/constants.ts";
import { drawProp } from "../../src/game2-hd/props.ts";

await loadGameFixtures(2);

// 用两侧相同、中心较亮的图模拟海面远景，验证透底和缓存。
let prepared = 0;
const sea = {
  ownerDocument: {
    createElement() {
      prepared++;
      return {
        getContext: () => ({
          drawImage() {},
          getImageData(_x: number, _y: number, w: number) {
            const data = new Uint8ClampedArray(w * 4).fill(80);
            data[4] = 160;
            return { data };
          },
          putImageData({ data }: ImageData) {
            assert.equal(data[3], 0, "去除天空底色");
            assert.ok(data[7] > 0 && data[7] < 160, "云层不应完全不透明");
          },
        }),
      };
    },
  },
} as unknown as HTMLImageElement;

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
  const drawn = drawProp(ctx as unknown as CanvasRenderingContext2D, actor, 50, 71, sea);
  assert.equal(saves, 0);
  assert.equal(drawn, points.length > 0);
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  return { points, bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}

assert.deepEqual([0, 1, 2].map(i => sample(7, i).bounds), [
  [-8, -17, 9, 0], [-7, -18, 8, 0], [-7, -14, 8, 0],
]);
assert.deepEqual(sample(7, 2 | MIRROR_FLAG).bounds, [-8, -14, 7, 0]);
assert.deepEqual([0, 1, 2, 3, 4].map(i => sample(14, i).bounds), [
  [-6, -7, 10, 2], [-13, -8, 17, 5], [-20, -9, 25, 5], [-8, -9, 14, 4], [-9, -9, 15, 4],
]);
assert.equal(prepared, 2, "同一张远景仅提取两朵云");
const wings = Array.from({ length: 6 }, (_, i) => sample(15, 0, i).points);
assert.deepEqual(wings[0], wings[2]);
assert.notDeepEqual(wings[2], wings[3]);
assert.deepEqual(wings[3], wings[5]);
assert.deepEqual(sample(15, MIRROR_FLAG).points, wings[0].map(([x, y]) => [-x, y]));
assert.deepEqual(sample(15, 0, 6).points, []);
assert.deepEqual(sample(0, 0).points, []);
console.log("二代三种补给、五组云、海鸥双翼姿态与镜像通过");
