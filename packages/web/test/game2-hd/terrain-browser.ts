import { Image, registerImage, registerResource, ResourceArchive } from "@red-devil/j2me-shim";
import "../../../game2/src/GameMIDlet.ts";
import { TileMap } from "../../../game2/src/TileMap.ts";
import { load } from "../../src/hd/view.ts";
import { shipLayout } from "../../src/game2-hd/terrain.ts";
import { metalBlock } from "../../src/game2-hd/steel.ts";
export { loadTerrain } from "../../src/game2-hd/terrain.ts";

// 浏览器加载的原包图块与游戏一致，高清端和抽查逻辑均使用真实地图。
export async function loadMaps() {
  const bytes = async (name: string) => new Uint8Array(await (await fetch("/res2/" + name + ".bin")).arrayBuffer());
  for (const name of ["b", "p", "m", "fpng", "bpng"]) {
    const data = await bytes(name);
    const path = "/res/" + name + ".bin";
    registerResource(path, data);
    if (!name.endsWith("png")) continue;
    const archive = new ResourceArchive(data);
    for (let i = 0; i < archive.entryCount; i++) {
      const image = await createImageBitmap(new Blob([new Uint8Array(archive.entry(i))], { type: "image/png" }));
      registerImage(path, i, Image.fromSource(image, image.width, image.height));
      image.close();
    }
  }
  const levels = new ResourceArchive(await bytes("s"));
  return Array.from({ length: levels.entryCount }, (_, level) => {
    const header = levels.entry(level);
    const map = new TileMap(176, 172);
    const sea = header[4] === 2;
    map.load(header[sea ? 8 : 6], sea ? header[6] : 0, header[4]);
    return map;
  });
}

// 直接在铺海天之前检查，避免背景把透明格误差盖过去。只比较每个原像素的中心，
// 外缘的四倍抗锯齿仍可自然延展。两套图集分别去重，覆盖所有组合。
export async function checkMasks(maps: TileMap[]) {
  const material = await load("game2-hd/cabin.webp");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const seen = [new Set<string>(), new Set<string>()];
  for (const map of maps) {
    const { atlas, blocks, outdoor } = shipLayout(map);
    const sheet = atlas.source(), cache = seen[outdoor ? 0 : 1];
    const columns = atlas.getWidth() / 8;
    for (const cells of blocks) {
      if (!cells || cache.has(cells.join())) continue;
      cache.add(cells.join());
      ctx.clearRect(0, 0, 32, 32);
      cells.forEach((id, i) => {
        if (id < 0) return;
        const x = id % columns * 8, y = Math.floor(id / columns) * 8;
        ctx.drawImage(sheet, x, y, 8, 8, i % 4 * 8, (i >> 2) * 8, 8, 8);
      });
      const native = ctx.getImageData(0, 0, 32, 32).data;
      const tile = metalBlock(sheet, cells, outdoor, material);
      const hd = tile.getContext("2d")!.getImageData(0, 0, 128, 128).data;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const i = 4 * ((4 * y + 1) * 128 + 4 * x + 1) + 3;
        const alpha = (hd[i] + hd[i + 4] + hd[i + 512] + hd[i + 516]) / 4;
        if ((alpha > 127) !== (native[4 * (32 * y + x) + 3] === 255)) {
          throw new Error(`图块 ${cells.join()} 在 (${x}, ${y}) 改变前景遮挡`);
        }
      }
    }
  }
  return seen.map(ids => ids.size);
}
