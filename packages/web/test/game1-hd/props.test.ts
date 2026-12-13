import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerResource } from "@red-devil/j2me-shim";
import "../../../game1/src/ProjectileActor.ts";
import { ActorBase } from "../../../game1/src/ActorBase.ts";
import { SpriteDef } from "../../../game1/src/SpriteDef.ts";
import { MIRROR_FLAG } from "../../../game1/src/constants.ts";
import { drawProp } from "../../src/game1-hd/props.ts";
import { drawVehicle } from "../../src/game1-hd/vehicle.ts";

for (const name of ["a", "t"]) {
  registerResource(`/res/${name}.bin`, readFileSync(new URL(`../../public/res/${name}.bin`, import.meta.url)));
}

// 从实际 a.bin 取单箱、三箱堆和闪烁电台的拼帧。用矩形的边界检查原地绘制和镜像。
function sample(type: number, seq = 0, frame = 0) {
  const actor = new ActorBase(type, SpriteDef.loadFromBin(type)!);
  actor.setFrame(seq);
  actor.currentFrame = frame;
  Object.freeze(actor);
  let state = [0, 0, 1, 1];
  const stack: number[][] = [];
  const colors = new Set<string>();
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  const ctx = {
    fillStyle: "",
    save() { stack.push(state.slice()); },
    restore() { state = stack.pop()!; },
    translate(x: number, y: number) { state[0] += x * state[2]; state[1] += y * state[3]; },
    scale(x: number, y: number) { state[2] *= x; state[3] *= y; },
    fillRect(x: number, y: number, w: number, h: number) {
      colors.add(this.fillStyle);
      const [ox, oy, sx, sy] = state;
      l = Math.min(l, ox + sx * x, ox + sx * (x + w));
      r = Math.max(r, ox + sx * x, ox + sx * (x + w));
      t = Math.min(t, oy + sy * y);
      b = Math.max(b, oy + sy * (y + h));
    },
  };
  const drawn = drawProp(ctx as unknown as CanvasRenderingContext2D, actor, 32, 64);
  assert.equal(drawn, colors.size > 0);
  assert.equal(stack.length, 0);
  assert.deepEqual(state, [0, 0, 1, 1]);
  return drawn ? [l - 32, t - 64, r - 32, b - 64] : null;
}

assert.deepEqual([0, 1, 2].map(seq => sample(3, seq)?.[1]), [-20, -21, -24]);
assert.deepEqual(sample(7), [-11, -34, 11, 3]);
assert.deepEqual(sample(11), [-9.5, -17, 10, 0]);
assert.ok(sample(12));
assert.deepEqual(sample(19), [-11, -21, 11, 0]);
assert.deepEqual(sample(19, 1), [-8, -33, 19, 5]);
assert.deepEqual(sample(19, 1 | MIRROR_FLAG), [-19, -33, 8, 5]);
assert.deepEqual([0, 1, 2].map(i => sample(13, 0, i)?.[2]), [15, 17, 19]);
assert.equal(sample(13, 0, 3), null);
assert.equal(sample(0), null);
console.log("一代高清道具六类通过，含补给变体、木箱堆叠、镜像和电台逐帧信号");

const car = new ActorBase(8, SpriteDef.loadFromBin(8)!);
car.setFrame(0);
const sheet = {} as HTMLImageElement;
const noop = () => {};
for (let frame = 0; frame < car.frameCount; frame++) {
  car.currentFrame = frame;
  const pose = car.spriteDef["sequencePoseIndices"][0][frame];
  const height = pose === 1 ? 42 : 43;
  const images: number[][] = [], points: number[][] = [];
  const ctx = {
    save: noop, restore: noop, clip: noop, rotate: noop, beginPath: noop, arc: noop, fillRect: noop,
    translate(x: number, y: number) { points.push([x, y]); },
    drawImage(_: unknown, ...args: number[]) { images.push(args.slice(-4)); },
  } as unknown as CanvasRenderingContext2D;
  assert.ok(drawVehicle(ctx, car, 55, 160, sheet));
  assert.equal(images.length, 3);
  assert.deepEqual(images[0], [-37, -height, 71, height]);
  assert.deepEqual(points[0], [55, 160]);
  assert.deepEqual(points.at(-1), [-34, 10 - height]);
  car.setFrame(MIRROR_FLAG);
  assert.equal(drawVehicle(ctx, car, 55, 160, sheet), false, "保留首领特殊动作");
  car.setFrame(0);
}
