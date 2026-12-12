import { LEFT, TOP, type Graphics } from "./Graphics.ts";
import { Image } from "./Image.ts";

/**
 * 一代实际使用的 Nokia DirectGraphics.drawPixels 子集，ARGB4444、透明、无旋转。
 * FreeJ2ME-Plus 1.52 的 PlatformGraphics.blendPixels 对通道加权后做整数除法。
 * Canvas 自行合成时会舍入，连续淡出时每帧的微小差异会累积。
 */
export function drawPixels4444(
  graphics: Graphics, pixels: Int16Array, offset: number, scanlength: number,
  x: number, y: number, width: number, height: number,
): void {
  // 只在这一类遮罩读取底图。指令录制环境没有像素，仍记录原始 ARGB 贴图。
  const background = graphics.ctx.getImageData?.(
    x + graphics.getTranslateX(), y + graphics.getTranslateY(), width, height,
  )?.data;
  const argb = new Int32Array(width * height);
  let index = 0;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const p = pixels[offset + row * scanlength + col];
      let a = (p >>> 12) & 15;
      let r = ((p >>> 8) & 15) * 17;
      let g = ((p >>> 4) & 15) * 17;
      let b = (p & 15) * 17;
      const dest = index * 4;
      // 4 位 alpha 扩展到 8 位是 a * 17，除以 255 可约成除以 15。
      // 只预合成不透明底图。透明区域保留原始 alpha，交由画布处理。
      if (a > 0 && a < 15 && background && background[dest + 3] === 255) {
        const remain = 15 - a;
        r = Math.floor((r * a + background[dest] * remain) / 15);
        g = Math.floor((g * a + background[dest + 1] * remain) / 15);
        b = Math.floor((b * a + background[dest + 2] * remain) / 15);
        a = 15;
      }
      argb[index++] = ((a * 17) << 24) | (r << 16) | (g << 8) | b;
    }
  }
  // 仍经 drawImage 贴出，保留平移、裁剪及语义层绘制记录。
  graphics.drawImage(Image.createRGBImage(argb, width, height, true), x, y, LEFT | TOP);
}
