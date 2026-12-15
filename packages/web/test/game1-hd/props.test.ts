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
function sample(type: number, seq = 0, frame = 0, pixels?: Map<string, string>) {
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
      if (pixels) {
        // 取每个 4×4 格靠中心的一点，镜像后取对称点。后绘制的内容可以覆盖箱盖。
        const left = ox - 32 + sx * x, right = left + sx * w;
        const top = oy - 64 + sy * y;
        const u = sx > 0 ? 0.375 : 0.625;
        for (let py = Math.ceil(top - 0.375); py + 0.375 < top + sy * h; py++) {
          for (let px = Math.ceil(Math.min(left, right) - u); px + u < Math.max(left, right); px++) {
            pixels.set(px + "," + py, this.fillStyle);
          }
        }
      }
    },
  };
  const drawn = drawProp(ctx as unknown as CanvasRenderingContext2D, actor, 32, 64);
  assert.equal(drawn, colors.size > 0);
  assert.equal(stack.length, 0);
  assert.deepEqual(state, [0, 0, 1, 1]);
  return drawn ? [l - 32, t - 64, r - 32, b - 64] : null;
}

// 原包 a.bin 中三种补给共用箱体 0，叠加模块 1、2、3。下列轮廓来自 t.bin，
// 从 x=-10 起逐行记录箱盖以上的可见像素，保留第二、三种物件之间的空隙。
const silhouettes = [
  ["      #", "     ###", "    ##########", "   ############", "  ##############"],
  ["            ###", "   ###    ######", "  ####  #########", "  ###  ####### ##", " #############", "  ##############"],
  ["        #", "   #   ###", "  ### #####", " ###########", " #############   ##",
   "############### ####", "#####################", "######################", "######################"],
];
for (const [seq, rows] of silhouettes.entries()) {
  const pixels = new Map<string, string>(), mirror = new Map<string, string>();
  const top = -15 - rows.length, right = seq === 2 ? 12 : 9;
  assert.deepEqual(sample(3, seq, 0, pixels), [-10, top, right, 0]);
  assert.deepEqual(sample(3, seq | MIRROR_FLAG, 0, mirror), [-right, top, 10, 0]);
  assert.equal(pixels.size, [314, 338, 404][seq], "包含箱体的可见格数应与原包一致");
  for (let y = top; y < 0; y++) {
    let row = "";
    for (let x = -10; x < right; x++) {
      const color = pixels.get(x + "," + y);
      assert.equal(color, mirror.get((-x - 1) + "," + y));
      row += color ? "#" : " ";
    }
    if (y < -15) assert.equal(row.trimEnd(), rows[y - top], `补给 ${seq} 在 y=${y} 的轮廓`);
  }
  if (seq === 0) assert.equal(pixels.get("4,-9"), "#f5b43a", "金色补给沿右边垂到箱体正面");
  if (seq === 1) assert.equal(pixels.get("-7,-19"), "#91afc4", "蓝灰色补给左上角");
  if (seq === 2) assert.equal(pixels.get("-6,-20"), "#64775a", "绿色补给左侧");
}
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
  const images: number[][] = [], points: number[][] = [], scales: number[][] = [], angles: number[] = [];
  const ctx = {
    save: noop, restore: noop, clip: noop, beginPath: noop, arc: noop,
    rotate(angle: number) { angles.push(angle); },
    translate(x: number, y: number) { points.push([x, y]); },
    scale(x: number, y: number) { scales.push([x, y]); },
    drawImage(_: unknown, ...args: number[]) { images.push(args.slice(-4)); },
  } as unknown as CanvasRenderingContext2D;
  assert.ok(drawVehicle(ctx, car, 55, 160, sheet));
  assert.equal(images.length, 4);
  assert.deepEqual(images[0], [-37, -height, 71, height]);
  assert.deepEqual(images.slice(1), [[-7, -7, 14, 14], [-7, -7, 14, 14], [0, 0, 20, 5]]);
  assert.deepEqual(angles, [pose * Math.PI / 9, pose * Math.PI / 9]);
  assert.deepEqual(points[0], [55, 160]);
  assert.deepEqual(points.at(-1), [-34, 10 - height]);
  assert.deepEqual(scales, []);
  car.setFrame(MIRROR_FLAG);
  car.currentFrame = frame;
  assert.ok(drawVehicle(ctx, car, 128, 190, sheet));
  assert.deepEqual(scales, [[-1, 1]], "主菜单的车向左行驶");
  assert.deepEqual(images.slice(4), images.slice(0, 4));
  assert.deepEqual(angles.slice(2), angles.slice(0, 2));
  car.frameIndex = 1;
  assert.equal(drawVehicle(ctx, car, 55, 160, sheet), false, "保留首领特殊动作");
  car.setFrame(0);
}
