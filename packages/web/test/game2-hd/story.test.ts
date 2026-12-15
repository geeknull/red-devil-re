import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getCachedImage, type Image, ResourceArchive } from "@red-devil/j2me-shim";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import { ink4x } from "../../src/hd/ink.ts";
import { matchArt } from "../../src/hd/original.ts";

// 用原包实际缓存的对象与尺寸匹配。相同大小的其他图片、局部裁片均不能误套标题。
for (const game of [1, 2] as const) {
  await loadGameFixtures(game);
  const path = game === 1 ? "/res/image.bin" : "/res/logo.bin";
  const check = (id: number, name: string) => {
    const image = getCachedImage<Image>(path, id);
    const key = [0, 0, image.getWidth(), image.getHeight()].join();
    assert.equal(matchArt(game, image, key), name);
    assert.equal(matchArt(game, getCachedImage(path, 1), key), undefined);
    assert.equal(matchArt(game, image, "0,0,10,10"), undefined);
  };
  check(game === 1 ? 2 : 0, "title");
  if (game === 2) check(5, "cover");
}

// 从原始切片表读出坐标，检查头像、简报、对话框边、数字和物件标记不会串图。
const archive = (name: string) => new ResourceArchive(readFileSync(new URL(`../../public/res2/${name}.bin`, import.meta.url)));
const table = Buffer.from(archive("t").entry(6));
const sheet = getCachedImage<Image>("/res/actorPng.bin", 6);
const other = getCachedImage<Image>("/res/actorPng.bin", 0);
const names = [];
for (let i = 0; i < table.readUInt16LE(2); i++) {
  const pos = 4 + i * 6;
  const x = table.readUInt16LE(pos), y = table.readUInt16LE(pos + 2), w = table[pos + 4], h = table[pos + 5];
  const key = [x, y, w, h].join();
  const cell = matchArt(2, sheet, key);
  if (cell === undefined) continue;
  assert.equal(cell, i);
  assert.ok(x + w <= sheet.getWidth() && y + h <= sheet.getHeight());
  assert.equal(matchArt(2, other, key), undefined);
  names.push(i);
}
assert.deepEqual(names, Array.from({ length: 41 }, (_, i) => i));

// 没有单绘稿的原图裁片也要保留线条端点、透明边缘和镜像关系。
function ink(pixels: number[], width: number) {
  const dst = new Uint32Array(pixels.length * 16);
  ink4x(Uint32Array.from(pixels), width, pixels.length / width, dst);
  return dst;
}
const color = 0xff1546d8;
assert.ok(ink([color, color, color], 1).every(p => p === color));
assert.ok(ink([0], 1).every(p => p === 0));
const sprite = [color, color, 0, 0, color, color, 0, 0, color, 0, 0, 0];
const out = ink(sprite, 3), mirror = ink(sprite.map((_, i) => sprite[i - i % 3 + 2 - i % 3]), 3);
let soft = 0;
for (let p = 0; p < out.length; p++) {
  assert.equal(out[p], mirror[p - p % 12 + 11 - p % 12]);
  if (out[p] === 0 || out[p] === color) continue;
  assert.equal(out[p] & 0xffffff, color & 0xffffff, "透明边缘不混入黑色");
  soft++;
}
assert.ok(soft > 0);
assert.equal(out[9 * 12 + 10], color);
assert.equal(out.at(-1), 0);
console.log("两代标题、二代封面、头像与简报图号、透明轮廓和镜像通过");
