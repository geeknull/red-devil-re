import type { TileMap } from "../../../game1/src/TileMap.ts";
import { industrial } from "./industrial.ts";
import { visibleTiles } from "./tiles.ts";

type Ctx = CanvasRenderingContext2D;

// 34 是无亮面的暗岩，也构成山洞内壁。相邻格的暗部连续过渡，避免可见的方块边界。
export function recesses(map: TileMap) {
  const shadows = document.createElement("canvas");
  shadows.width = map.getPixelWidth();
  shadows.height = map.getPixelHeight();
  const c = shadows.getContext("2d")!;
  const penumbra = c.createRadialGradient(0, 0, 4, 0, 0, 20);
  penumbra.addColorStop(0, "#000908bc");
  penumbra.addColorStop(1, "#00090800");
  c.fillStyle = penumbra;
  for (let y = 0; y < shadows.height; y += 16) {
    for (let x = 0; x < shadows.width; x += 16) {
      if (map["resolveTileIndex"](x, y) !== 34) continue;
      c.setTransform(1, 0, 0, 1, x + 8, y + 8);
      c.fillRect(-20, -20, 40, 40);
    }
  }
  return shadows;
}

// 只缓存两套图集，不生成覆盖整条道路的大画布。回卷时以原地图中的列、行选材，
// 避免第五关跨过世界右沿时砖缝移动，末关震屏时最下沿也能接回顶部。
export function worksTerrain(materials: HTMLImageElement) {
  const sheets = new Map<number, HTMLCanvasElement>();
  return (ctx: Ctx, map: TileMap, atlas: 1 | 2) => {
    let sheet = sheets.get(atlas);
    if (!sheet) {
      sheet = document.createElement("canvas");
      sheet.width = 8 * 64;
      sheet.height = (atlas === 1 ? 7 : 6) * 64 * 4;
      industrial(sheet.getContext("2d")!, atlas + 4, materials);
      sheets.set(atlas, sheet);
    }
    const width = map.getPixelWidth(), height = map.getPixelHeight();
    visibleTiles(map, (id, x, y) => {
      const col = ((x + map["viewportOriginX"]) % width) / 16;
      const row = ((y + map["viewportOriginY"]) % height) / 16;
      const variant = (col * 7 ^ row * 13 ^ (col >> 2)) & 3;
      ctx.drawImage(sheet, id % 8 * 64, Math.floor(id / 8) * 64 + variant * sheet.height / 4, 64, 64, x, y, 16, 16);
    });
  };
}
