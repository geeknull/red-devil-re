import { getCachedImage, type Image } from "@red-devil/j2me-shim";
import type { TileMap } from "../../../game2/src/TileMap.ts";
import { metalBlock } from "./steel.ts";
import { ocean } from "./water.ts";

// 二代的关卡把 4×4 个 8 像素瓦片编在同一个块中。沿用游戏查询得到的每格图号，
// 先画海天，再按原透明度叠加甲板。第六关有图集外的索引，这些格子应透出海天。
export function shipLayout(map: TileMap) {
  const width = map.getMapWidth(), height = map.getMapHeight();
  const outdoor = map.layerMode === 2;
  const atlas = getCachedImage<Image>("/res/fpng.bin", outdoor ? 0 : 1);
  const count = atlas.getWidth() * atlas.getHeight() / 64;
  const blocks = Array.from({ length: width * height / 1024 }, (_, i) => {
    const x = (i * 32) % width, y = Math.floor(i * 32 / width) * 32;
    const cells = Array.from({ length: 16 }, (_, j) => {
      const id = map.sampleForegroundTile(x + j % 4 * 8, y + (j >> 2) * 8);
      return id >= 0 && id < count ? id : -1;
    });
    return cells.some(c => c !== -1) ? cells : null;
  });
  // b.bin 的第 15 块上沿一行仍属天空。第七关从另一段海天起步。
  let horizon = 0;
  if (outdoor) {
    while (horizon < height && map.sampleBackgroundTile(0, horizon) < 15) horizon += 8;
    horizon++;
  }
  return { atlas, width, height, outdoor, blocks, horizon };
}

const materials = new WeakMap<Image, Map<string, HTMLCanvasElement>>();
function prepare(map: TileMap) {
  const { atlas, width, height, outdoor, blocks, horizon } = shipLayout(map);
  let cache = materials.get(atlas);
  if (!cache) {
    cache = new Map();
    materials.set(atlas, cache);
  }
  const tiles = cache;
  const background = outdoor ? ocean(horizon, height) : null;
  const sheet = atlas.source();
  // 每种组合只在第一次可见时绘制。纹路随世界移动，出入屏或镜头回卷不重抽。
  const visible = blocks.map(cells => {
    if (!cells) return null;
    const key = cells.join();
    return () => {
      let tile = tiles.get(key);
      if (!tile) {
        tile = metalBlock(sheet, cells, outdoor);
        tiles.set(key, tile);
      }
      return tile;
    };
  });
  return (ctx: CanvasRenderingContext2D) => {
    const { cameraX: x, cameraY: y } = map;
    background?.(ctx, x, y);
    for (let dy = -(y % 32); dy < 172; dy += 32) {
      const row = ((y + dy) % height) / 32 * (width / 32);
      for (let dx = -(x % 32); dx < 176; dx += 32) {
        const block = visible[row + ((x + dx) % width) / 32];
        if (block) ctx.drawImage(block(), dx, dy, 32, 32);
      }
    }
  };
}

const scenes = new WeakMap<TileMap, ReturnType<typeof prepare>>();
export function drawTerrain(ctx: CanvasRenderingContext2D, map: TileMap) {
  let paint = scenes.get(map);
  if (!paint) {
    paint = prepare(map);
    scenes.set(map, paint);
  }
  paint(ctx);
}
