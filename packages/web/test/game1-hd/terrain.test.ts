// node --experimental-transform-types packages/web/test/game1-hd/terrain.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerImage, registerResource, ResourceArchive } from "@red-devil/j2me-shim";
import "../../../game1/src/ProjectileActor.ts";
import type { GameScreen } from "../../../game1/src/GameScreen.ts";
import { TileMap } from "../../../game1/src/TileMap.ts";
import { drawTerrain, type TerrainArt } from "../../src/game1-hd/terrain.ts";

// 只记录贴图落点。读原关卡及其碰撞表，像素与运行验证另走浏览器回放。
function noop() {}
const methods = {
  beginPath: noop, clip: noop, rect: noop, clearRect: noop, fillRect: noop, fill: noop,
  save: noop, restore: noop, translate: noop, rotate: noop, moveTo: noop, lineTo: noop,
  createLinearGradient: () => ({ addColorStop: noop }),
  drawImage: noop, putImageData: noop, getImageData: () => ({ data: [] }),
};
Object.assign(globalThis, { document: { createElement() {
  return { getContext() { return { ...methods, canvas: this }; } };
} } });

const resource = (name: string) => readFileSync(new URL(`../../public/res/${name}.bin`, import.meta.url));
for (const name of ["f", "image"]) registerResource(`/res/${name}.bin`, resource(name));
const levels = new ResourceArchive(resource("s"));
for (const id of [4, 5, 6]) {
  registerImage("/res/image.bin", id, { getWidth: () => id === 4 ? 144 : 128, getHeight: () => 112, source: noop });
}
const art = { valley: {}, rock: {}, steel: {}, cave: {} } as TerrainArt;
const source = {} as HTMLCanvasElement;
for (let levelIndex = 0; levelIndex < 8; levelIndex++) {
  const header = levels.entry(levelIndex);
  const entry = header[header[0] === 2 ? 6 : 3];
  const tileMap = TileMap.loadFromBin(entry > 2 ? entry - 2 : entry, 0, 0)!;
  const cols = tileMap.getPixelWidth() / 16, rows = tileMap.getPixelHeight() / 16;
  const expected = [art.valley, art.rock, art.steel][TileMap.loadedAtlasId];
  function frame(x: number, y: number) {
    const tiles = new Map<number, HTMLCanvasElement>();
    const scenery = new Set<number>();
    let background = false;
    const ctx = { ...methods, drawImage(image: HTMLCanvasElement, left: number, top: number, w: number, h: number) {
      assert.notEqual(image, source, "不应退回原生画面");
      if (!background) assert.equal(image, expected);
      background = true;
      if (w === 16 && h === 16) scenery.add((x + left) / 16 + (y + top) / 16 * cols);
      if (w !== 16 || h !== 20) return;
      const i = (x + left) / 16, j = (y + top + 4) / 16;
      assert.ok(Number.isInteger(i) && Number.isInteger(j));
      tiles.set(i + j * cols, image);
    } } as unknown as CanvasRenderingContext2D;
    const screen = { tileMap, levelIndex, cameraX: (x << 10) + 600, cameraY: (y << 10) + 200 } as GameScreen;
    drawTerrain(ctx, Object.freeze(screen) as GameScreen, source, art);
    assert.ok(background);
    if (levelIndex === 4 && x === 0) {
      assert.ok(scenery.has(5 * cols), "载具关的墙垛应作为中景绘制");
      assert.ok(!tiles.has(5 * cols), "墙垛不可站立");
    }
    return tiles;
  }
  const map = new Map<number, HTMLCanvasElement>();
  for (let j = 0; j < rows; j += 11) {
    for (let i = 0; i < cols; i += 11) {
      for (const [pos, tile] of frame(i * 16, Math.min(rows - 11, j) * 16)) map.set(pos, tile);
    }
  }
  const rungs = new Set<HTMLCanvasElement>(), tops = new Set<HTMLCanvasElement>();
  let count = 0;
  for (let i = 0; i < cols * rows; i++) {
    const x = i % cols, y = Math.floor(i / cols);
    const collision = tileMap.queryColumnTileAt(x, y, false);
    const tile = map.get(i);
    if (collision === 0) assert.equal(tile, undefined);
    if (levelIndex === 4 && tile) count++;
    if (collision === 2 || tileMap.queryColumnTileAt(x, y + 1, false) === 2) {
      assert.ok(tile, `任务${levelIndex + 1} 漏画梯子 (${x}, ${y})`);
      (collision === 2 ? rungs : tops).add(tile);
    }
  }
  assert.equal(rungs.size, levelIndex === 4 ? 0 : 1);
  assert.equal(tops.size, rungs.size);
  for (const tile of tops) assert.ok(!rungs.has(tile));
  if (levelIndex === 4) {
    assert.equal(count, cols, "载具关仅最底一行可站立");
    assert.ok(map.get(10 * cols));
    assert.equal(frame(cols * 16 + 5, 0).get(11 * cols), map.get(10 * cols));
  }
  if (levelIndex === 7) {
    assert.ok(map.get(0));
    assert.equal(frame(3, 2).get(rows * cols), map.get(0));
  }
}
console.log("一代八关地形、梯子和横纵回卷通过");
