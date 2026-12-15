import { getCachedImage, type Image } from "@red-devil/j2me-shim";
import { TileMap } from "../../../game1/src/TileMap.ts";
import { mountain, wallTexture } from "./mountain.ts";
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

// 图集只画一次。原图和高清图每行的格数相同，原作已定义空白、遮挡和物件摆放。
function atlasCanvas(entry: number, grain: HTMLImageElement, peaks: HTMLImageElement) {
  const source = getCachedImage<Image>("/res/image.bin", entry);
  const canvas = document.createElement("canvas");
  canvas.width = source.getWidth() * 4;
  canvas.height = source.getHeight() * 4 * (entry === 4 ? 3 : 1);
  const ctx = canvas.getContext("2d")!;
  if (entry === 4) mountain(ctx, grain, peaks);
  else industrial(ctx, entry);
  return canvas;
}

export function terrain(grain: HTMLImageElement, peaks: HTMLImageElement) {
  const sheets = new Map<number, HTMLCanvasElement>();
  const shadows = new WeakMap<TileMap, HTMLCanvasElement>();
  const wall = wallTexture(grain);
  return (ctx: Ctx, map: TileMap) => {
    const entry = TileMap.loadedAtlasId + 4;
    if (!sheets.has(entry)) sheets.set(entry, atlasCanvas(entry, grain, peaks));
    const sheet = sheets.get(entry)!;
    const columns = sheet.width / 64;
    if (entry === 4) {
      // 只在山体的深色衬底处透出石纹，不改变平台外形。俯仰与回卷都跟随地图原点。
      const w = wall.width / 4, h = wall.height / 4;
      for (let y = -(map["viewportOriginY"] % h); y < 176; y += h) {
        for (let x = -(map["viewportOriginX"] % w); x < 176; x += w) {
          ctx.drawImage(wall, x, y, w, h);
        }
      }
      if (!shadows.has(map)) shadows.set(map, recesses(map));
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(shadows.get(map)!, map["viewportOriginX"], map["viewportOriginY"], 176, 176, 0, 0, 176, 176);
      ctx.imageSmoothingEnabled = false;
    }
    visibleTiles(map, (id, x, y) => {
      // 同样的图块允许不同叶脉、碎石和苔痕。用世界坐标挑选，来回走仍是同一幅图。
      let variant = 0;
      if (entry === 4) {
        const wx = x + map["viewportOriginX"], wy = y + map["viewportOriginY"];
        variant = ((wx / 16) ^ (wy / 16 * 7)) % 3;
        // 图号 16 是树冠伸出的右枝。仅当右边确有这一格时才延长枝条。
        if (id === 8) variant = Number(map["resolveTileIndex"](wx + 16, wy) === 16);
      }
      ctx.drawImage(sheet, id % columns * 64, (Math.floor(id / columns) + variant * 7) * 64, 64, 64, x, y, 16, 16);
    });
  };
}
