import { getCachedImage, type Image, type RegionLayer } from "@red-devil/j2me-shim";
import { refine4x } from "./refine.ts";
import { ink4x } from "./ink.ts";
import { briefing, portrait } from "./portraits.ts";
import { matchSplash } from "./splash.ts";
import { cover, title } from "./title.ts";
import { protect, type OnFailure } from "./view.ts";

function expand(source: ImageData, target: ImageData) {
  refine4x(new Uint32Array(source.data.buffer), source.width, source.height, new Uint32Array(target.data.buffer));
}

// 对应 actorPng.bin[6]。按裁片原点识别角色，避免同样大小的道具误用头像。
const storyCells = new Map([
  ["0,40,21,31", 14], ["107,32,24,32", 15], ["131,32,22,32", 16], ["153,32,23,32", 17],
  ["22,49,11,11", 28], ["0,71,136,43", 29], ["50,53,14,11", 39], ["65,53,12,11", 40],
]);

export function matchArt(game: 1 | 2, image: Image, key: string) {
  if (game === 1) {
    if (key === "0,0,139,74" && image === getCachedImage("/res/image.bin", 2)) return "title";
    return;
  }
  if (key === "0,0,176,56" && image === getCachedImage("/res/logo.bin", 0)) return "title";
  if (key === "0,0,176,146" && image === getCachedImage("/res/logo.bin", 5)) return "cover";
  const cell = storyCells.get(key);
  if (cell !== undefined && image === getCachedImage("/res/actorPng.bin", 6)) return cell;
}

type Hat = (c: CanvasRenderingContext2D) => void;

function illustrate(c: CanvasRenderingContext2D, game: 1 | 2, image: Image, key: string,
  x: number, y: number, w: number, h: number, firstHat?: Hat) {
  const art = matchArt(game, image, key);
  const splash = matchSplash(game, image, key);
  c.save();
  c.scale(4, 4);
  if (splash) {
    splash(c);
  } else if (typeof art === "number") {
    c.clearRect(0, 0, w, h);
    if (art <= 17) portrait(c, art);
    else briefing(c, art);
  } else {
    // 二代的副题保留原图墨迹。一代标题无需铺原图。
    if (game !== 1 || art !== "title") {
      const source = image.source() as HTMLCanvasElement | OffscreenCanvas;
      const native = source.getContext("2d")!.getImageData(x, y, w, h);
      const pixels = c.createImageData(w * 4, h * 4);
      ink4x(new Uint32Array(native.data.buffer), w, h, new Uint32Array(pixels.data.buffer));
      c.putImageData(pixels, 0, 0);
    }
    if (art === "title") title(c, game === 2, firstHat);
    if (art === "cover") cover(c);
  }
  c.restore();
}

/** 原画裁片按原作绘制指令细化，转场和底栏也可按区域读取已经合成的画面。 */
export function originalView(ctx: CanvasRenderingContext2D, onFailure: OnFailure, game: 1 | 2, firstHat?: Hat) {
  const buffers = new Map<number, ImageData>();
  function frame(source: HTMLCanvasElement, x = 0, y = 0, w = source.width, h = source.height) {
    const key = h * 1024 + w;
    let pixels = buffers.get(key);
    if (!pixels) {
      pixels = ctx.createImageData(w * 4, h * 4);
      buffers.set(key, pixels);
    }
    expand(source.getContext("2d")!.getImageData(x, y, w, h), pixels);
    // putImageData 使用画布物理坐标，严格限定到本次区域，避免对白或底栏盖到游戏区。
    ctx.putImageData(pixels, x * 4, y * 4);
  }

  // 不可变图第二次出现时才缓存裁片。一代临时解码的单帧和可变图只用工作画布。
  const sheets = new WeakMap<Image, Map<string, HTMLCanvasElement> | null>();
  let scratch: HTMLCanvasElement | undefined;
  function draw(image: Image, x: number, y: number, w: number, h: number) {
    if (!w || !h) return;
    let tiles = sheets.get(image);
    if (!tiles && !image.isMutable()) {
      tiles = tiles === undefined ? null : new Map();
      sheets.set(image, tiles);
    }
    const key = `${x},${y},${w},${h}`;
    let tile = tiles?.get(key);
    if (!tile) {
      if (tiles || !scratch) {
        tile = document.createElement("canvas");
        tile.width = w * 4;
        tile.height = h * 4;
        if (!tiles) scratch = tile;
      } else {
        tile = scratch;
        if (tile.width < w * 4) tile.width = w * 4;
        if (tile.height < h * 4) tile.height = h * 4;
      }
      illustrate(tile.getContext("2d")!, game, image, key, x, y, w, h, firstHat);
      tiles?.set(key, tile);
    }
    ctx.drawImage(tile, 0, 0, w * 4, h * 4, 0, 0, w, h);
  }
  const isolate = protect(onFailure);
  const clipped: RegionLayer["clipped"] = (clip, paint) => {
    ctx.save();
    try {
      ctx.beginPath();
      ctx.rect(clip.x, clip.y, clip.w, clip.h);
      ctx.clip();
      paint(ctx);
    } finally {
      ctx.restore();
    }
  };
  const layer: RegionLayer = { ctx, draw: isolate(draw), clipped: isolate(clipped) };
  return { frame, layer };
}
