import type { Image, RegionLayer } from "@red-devil/j2me-shim";
import { refine4x } from "./refine.ts";
import { protect, type OnFailure } from "./view.ts";

function expand(source: ImageData, target: ImageData) {
  refine4x(new Uint32Array(source.data.buffer), source.width, source.height, new Uint32Array(target.data.buffer));
}

/** 原画裁片按原作绘制指令细化，转场和底栏也可按区域读取已经合成的画面。 */
export function originalView(ctx: CanvasRenderingContext2D, onFailure: OnFailure) {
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
      const raster = tile.getContext("2d")!;
      const pixels = raster.createImageData(w * 4, h * 4);
      const source = image.source() as HTMLCanvasElement | OffscreenCanvas;
      expand(source.getContext("2d")!.getImageData(x, y, w, h), pixels);
      raster.putImageData(pixels, 0, 0);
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
