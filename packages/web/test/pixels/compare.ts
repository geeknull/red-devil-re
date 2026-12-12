import { createHash } from "node:crypto";
import type { Scene } from "./cases.ts";

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function verifyFrames(scene: Scene, web: Buffer[], reference?: Buffer[]): void {
  const { title, frames, width, height, rgbHash } = scene;
  if (!frames.length) throw new Error(`${title} 没有指定对照帧`);
  for (const [label, images] of [["Web", web], ["FreeJ2ME", reference]] as const) {
    if (!images) continue;
    if (images.length !== frames.length) {
      throw new Error(`${title} ${label} 需要 ${frames.length} 帧，实际 ${images.length} 帧`);
    }
    for (let i = 0; i < images.length; i++) {
      if (images[i]?.length !== width * height * 3) {
        throw new Error(`${title} ${label} F${frames[i]} 缺少完整的 ${width}×${height} RGB 数据`);
      }
    }
  }
  if (reference) {
    // 先独立检查模拟器采样。事件错位或漏帧不能归咎于移植。
    const actual = sha256(Buffer.concat(reference));
    if (actual !== rgbHash) {
      throw new Error(`${title} 模拟器序列与已核对样本不符（${actual}），请检查采样是否漏帧或错位`);
    }
    for (let i = 0; i < frames.length; i++) {
      const a = reference[i], b = web[i];
      if (a.equals(b)) continue;
      let first = -1, count = 0;
      for (let j = 0; j < a.length; j += 3) {
        if (a[j] === b[j] && a[j + 1] === b[j + 1] && a[j + 2] === b[j + 2]) continue;
        if (first < 0) first = j;
        count++;
      }
      const color = (buf: Buffer) => "#" + buf.toString("hex", first, first + 3);
      const x = (first / 3) % width, y = Math.floor(first / 3 / width);
      throw new Error(`${title} F${frames[i]} 有 ${count} 个像素不同，首处 (${x},${y})，FreeJ2ME ${color(a)}，Web ${color(b)}`);
    }
  } else if (sha256(Buffer.concat(web)) !== rgbHash) {
    throw new Error(`${title} Web 像素摘要不符。请运行 pnpm test:pixels 定位首个差异`);
  }
}
