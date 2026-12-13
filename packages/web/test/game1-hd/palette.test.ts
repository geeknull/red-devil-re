import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerResource } from "@red-devil/j2me-shim";
import "../../../game1/src/ProjectileActor.ts";
import { SpriteDef } from "../../../game1/src/SpriteDef.ts";
import { variant, type Sprite } from "../../src/hd/actor-art.ts";

for (const name of ["a", "t"]) {
  registerResource(`/res/${name}.bin`, readFileSync(new URL(`../../public/res/${name}.bin`, import.meta.url)));
}
const palettes = SpriteDef.loadFromBin(1)!["atlas"]["palettes"];
function rgb(palette: number, index: number) {
  const color = palettes[palette][index];
  return [8, 4, 0].map(shift => (color >> shift & 15) * 17);
}

// 第一格亮度为 60，余下取自 scout、scoutAim 图集的深浅布料、袖章、皮肤、护膝和道具。
const samples = [
  [45, 57, 81, 255], [46, 61, 84, 253], [85, 99, 129, 253], [125, 139, 168, 253],
  [240, 61, 83, 253], [255, 188, 122, 253], [142, 139, 161, 252], [160, 157, 171, 251],
  [38, 31, 38, 251], [19, 21, 23, 255],
];
const image = {
  ownerDocument: { createElement() {
    const data = new Uint8ClampedArray(samples.flat());
    const ctx = { drawImage() {}, getImageData: () => ({ data }), putImageData() {} };
    return { getContext: () => ctx };
  } },
} as unknown as HTMLImageElement;

for (const sheet of ["scout", "guards", "navy"] as const) {
  const crop: Sprite = [sheet, 0, 0, samples.length, 1];
  for (const palette of [0, 1, 2]) {
    const canvas = variant(image, crop, palette);
    assert.equal(variant(image, crop, palette), canvas);
    const data = canvas.getContext("2d")!.getImageData(0, 0, samples.length, 1).data;
    const pixel = (i: number) => [...data.slice(i * 4, i * 4 + 4)];
    if (palette) {
      assert.deepEqual(pixel(0).slice(0, 3), rgb(palette, 3), "制服中间调应与原包对应色一致");
      const channel = palette === 1 ? 0 : 1;
      for (const i of [1, 2, 3]) {
        assert.ok(pixel(i)[channel] >= rgb(palette, 3)[channel]);
        assert.ok(pixel(i)[channel] >= pixel(i - 1)[channel], "不能反转布料的明暗");
        assert.equal(pixel(i)[3], samples[i][3]);
      }
    }
    for (let i = palette ? 4 : 0; i < samples.length; i++) assert.deepEqual(pixel(i), samples[i]);
  }
}
console.log("两代共用制服调色通过，核对原包橙绿中间调及肤色、袖章、护膝和道具");
