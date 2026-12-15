import { getCachedImage, type Image } from "@red-devil/j2me-shim";
import type { TileMap } from "../../../game2/src/TileMap.ts";
import { load } from "../hd/view.ts";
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
  // b.bin 的第 15 块上沿一行仍属天空。背景自有平铺周期，
  // 第七关前景高 192，背景只高 176，末尾 16 行已经绕回天空。
  const background = Array.from({ length: map["backgroundPaletteRows"] }, (_, y) =>
    Array.from({ length: map["backgroundPaletteCols"] }, (_, x) => map.sampleBackgroundTile(x * 8, y * 8)));
  const horizon = outdoor ? background.findIndex(row => row[0] === 15) * 8 + 1 : 0;
  return { atlas, width, height, outdoor, blocks, horizon, background };
}

type Textures = { cabin: HTMLImageElement; sea: HTMLImageElement };

function prepare(map: TileMap, textures?: Textures) {
  const { atlas, width, height, outdoor, blocks, horizon, background } = shipLayout(map);
  const tiles = new Map<string, HTMLCanvasElement>();
  const water = outdoor ? ocean(horizon, background, textures?.sea) : null;
  const sheet = atlas.source();
  // 每种组合只在第一次可见时绘制。纹路随世界移动，出入屏或镜头回卷不重抽。
  const visible = blocks.map(cells => {
    if (!cells) return null;
    const key = cells.join();
    return () => {
      let tile = tiles.get(key);
      if (!tile) {
        tile = metalBlock(sheet, cells, outdoor, textures?.cabin);
        tiles.set(key, tile);
      }
      return tile;
    };
  });
  return (ctx: CanvasRenderingContext2D) => {
    const { cameraX: x, cameraY: y } = map;
    water?.(ctx, x, y);
    for (let dy = -(y % 32); dy < 172; dy += 32) {
      const row = ((y + dy) % height) / 32 * (width / 32);
      for (let dx = -(x % 32); dx < 176; dx += 32) {
        const block = visible[row + ((x + dx) % width) / 32];
        if (block) ctx.drawImage(block(), dx, dy, 32, 32);
      }
    }
  };
}

function terrainRenderer(textures?: Textures) {
  const scenes = new WeakMap<TileMap, ReturnType<typeof prepare>>();
  return function drawTerrain(ctx: CanvasRenderingContext2D, map: TileMap) {
    let paint = scenes.get(map);
    if (!paint) {
      paint = prepare(map, textures);
      scenes.set(map, paint);
    }
    paint(ctx);
  };
}

// 保留无需外部画稿的同步绘制入口。可玩版用实际船舱与海面笔触，两者独立缓存。
export const drawTerrain = terrainRenderer();

export async function loadTerrain() {
  const [cabin, sea] = await Promise.all([load("game2-hd/cabin.webp"), load("game2-hd/sea.webp")]);
  return terrainRenderer({ cabin, sea });
}
