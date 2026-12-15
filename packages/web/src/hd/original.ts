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
  ["0,0,176,32", 0], ["88,32,8,10", 12], ["96,32,11,9", 13],
  ["0,40,21,31", 14], ["107,32,24,32", 15], ["131,32,22,32", 16], ["153,32,23,32", 17],
  ["22,40,3,2", 18], ["26,40,3,2", 19], ["30,40,3,2", 20], ["22,45,3,3", 21], ["26,44,3,4", 22],
  ["30,43,3,5", 23], ["34,41,3,7", 24], ["38,40,3,10", 25], ["42,40,3,14", 26], ["46,40,3,20", 27],
  ["22,49,11,11", 28], ["0,71,136,43", 29], ["0,0,12,32", 30], ["159,0,17,32", 31],
  ["12,0,147,2", 32], ["12,30,147,2", 33], ["50,40,14,13", 34], ["64,40,14,11", 35],
  ["79,40,9,8", 36], ["79,48,9,7", 37], ["88,42,7,8", 38], ["50,53,14,11", 39], ["65,53,12,11", 40],
]);
for (let i = 0; i <= 10; i++) storyCells.set(`${i * 8},32,8,8`, i + 1);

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
type SecondArt = (c: CanvasRenderingContext2D, cell: "cover" | number) => void;

function illustrate(c: CanvasRenderingContext2D, game: 1 | 2, image: Image, key: string,
  x: number, y: number, w: number, h: number, firstHat?: Hat, secondArt?: SecondArt) {
  const art = matchArt(game, image, key);
  const splash = matchSplash(game, image, key);
  c.save();
  c.scale(4, 4);
  if (splash) {
    splash(c);
  } else if (secondArt && (art === "cover" || typeof art === "number")) {
    c.clearRect(0, 0, w, h);
    secondArt(c, art);
  } else if (typeof art === "number" && (art >= 14 && art <= 17 || art === 28 || art === 29 || art === 39 || art === 40)) {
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
export function originalView(ctx: CanvasRenderingContext2D, onFailure: OnFailure, game: 1 | 2, firstHat?: Hat, secondArt?: SecondArt) {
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
      illustrate(tile.getContext("2d")!, game, image, key, x, y, w, h, firstHat, secondArt);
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
