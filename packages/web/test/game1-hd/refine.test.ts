import assert from "node:assert/strict";
import { refine4x } from "../../src/hd/refine.ts";

// 用相同的字节检查纯色、细点、单格竖线和直角，尤其是出入口箭头附近的细节。
const dark = 0xff241810, green = 0xff14fc25;
function raster(lines: string[], color = green, background = dark) {
  const width = lines[0].length;
  const pixels = Uint32Array.from([...lines.join("")].map(c => c === "#" ? color : background));
  const output = new Uint32Array(pixels.length * 16);
  refine4x(pixels, width, lines.length, output);
  return output;
}
for (const lines of [
  ["..."], [".#.", ".#.", ".#."], ["...", ".#.", "..."], ["...", ".##", ".##"],
]) {
  const w = lines[0].length * 4;
  raster(lines).forEach((color, i) => {
    assert.equal(color, lines[Math.floor(i / (4 * w))][Math.floor((i % w) / 4)] === "#" ? green : dark);
  });
}

const shape = ["..#.", ".##.", "###.", "...."];
const flip = (lines: string[]) => lines.map(line => [...line].reverse().join(""));
const expanded = raster(shape), mirrored = raster(flip(shape)), transparent = raster(shape, green, 0);
let changed = 0;
expanded.forEach((color, i) => {
  assert.equal(mirrored[i ^ 15], color, "镜像后轮廓应完全对称");
  assert.ok(transparent[i] === green || transparent[i] === 0, "透明边缘不能混入黑色");
  if (color !== dark && color !== green) changed++;
});
assert.ok(changed > 0, "斜线应有中间色阶");
console.log("四倍轮廓细化通过，含直线、直角、细点、透明边缘和镜像");
