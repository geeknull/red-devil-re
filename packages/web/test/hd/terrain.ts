// Node 单测只提供原包 PNG 和画布，索引、叠层、碰撞与滚动由游戏自身的 TileMap 处理。
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { Image, registerImage, ResourceArchive, setCanvasFactory, type Graphics } from "@red-devil/j2me-shim";
import { refine4x } from "../../src/hd/refine.ts";

interface Raster { width: number; height: number; pixels: Uint32Array }

// 和网页共用浏览器的 PNG 解码器，完整读取两代六张地图图集的 RGBA，包含透明格。
export async function registerTiles(...images: [string, ResourceArchive, number[]][]) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage();
    for (const [path, archive, indices] of images) {
      for (const id of indices) {
        const data = Buffer.from(archive.entry(id)).toString("base64");
        const raster = await page.evaluate(async encoded => {
          const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
          const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
          const { width, height } = bitmap;
          const ctx = new OffscreenCanvas(width, height).getContext("2d")!;
          ctx.drawImage(bitmap, 0, 0);
          bitmap.close();
          const pixels = new Uint32Array(ctx.getImageData(0, 0, width, height).data.buffer);
          return { width, height, pixels: Array.from(pixels) };
        }, data);
        assert.ok(raster.pixels.every(c => c === 0 || c >>> 24 === 255), "地图图集只能含全透明或不透明像素");
        registerImage(path, id, Image.fromSource(raster as unknown as CanvasImageSource, raster.width, raster.height));
      }
    }
  } finally {
    await browser.close();
  }
}

// 只实现地图的矩形裁剪和原尺寸贴图。透明格露出之前绘制的背景，越界的图块不覆盖画面。
setCanvasFactory((width, height) => {
  const pixels = new Uint32Array(width * height);
  let x = 0, y = 0, w = width, h = height;
  const ctx = {
    save() {}, restore() {}, beginPath() {}, clip() {},
    fillRect() { pixels.fill(0xffffffff); }, // Image.createMutable 初始化白底
    rect(left: number, top: number, wide: number, high: number) {
      x = left; y = top; w = wide; h = high;
    },
    drawImage(src: Raster, dx: number, dy: number) {
      const right = Math.min(x + w, dx + src.width, width);
      const bottom = Math.min(y + h, dy + src.height, height);
      for (let j = Math.max(y, dy, 0); j < bottom; j++) {
        for (let i = Math.max(x, dx, 0); i < right; i++) {
          const color = src.pixels[(j - dy) * src.width + i - dx];
          if (color) pixels[j * width + i] = color;
        }
      }
    },
  };
  return { canvas: { width, height, pixels }, ctx: ctx as unknown as CanvasRenderingContext2D };
});

export function checkMap(width: number, height: number, viewHeight: 176 | 172,
  draw: (g: Graphics, x: number, y: number) => void) {
  const viewWidth = 176, stride = viewWidth * 4;
  const image = Image.createMutable(viewWidth, viewHeight);
  const graphics = image.getGraphics();
  const native = (image.source() as unknown as Raster).pixels;
  const output = new Uint32Array(native.length * 16);
  let refined = 0;
  function sample(x: number, y: number) {
    native.fill(0);
    draw(graphics, x, y);
    const original = native.slice();
    refine4x(native, viewWidth, viewHeight, output);
    for (let i = 0; i < original.length; i++) {
      const col = i % viewWidth, row = Math.floor(i / viewWidth);
      const p = row * 4 * stride + col * 4, center = p + stride + 1;
      const c = original[i];
      if (!c || native[i] !== c || output[center] !== c || output[center + 1] !== c ||
        output[center + stride] !== c || output[center + stride + 1] !== c) {
        assert.fail(`原图或高清中心 2×2 原色丢失，地图坐标 (${x + col},${y + row})`);
      }
      if (output[p] !== c || output[p + 3] !== c) refined++;
    }
    return original;
  }
  // 扫过所有地图格，包括不能步行到达的部分。最后一屏对齐地图边缘。
  for (let y = 0; y < height; y += viewHeight) {
    for (let x = 0; x < width; x += viewWidth) sample(Math.min(x, width - viewWidth), Math.min(y, height - viewHeight));
  }
  assert.ok(refined > 0, "本关没有任何轮廓细化");
  return sample;
}
