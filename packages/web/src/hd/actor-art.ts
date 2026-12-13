export interface ActorArt {
  cast: HTMLImageElement;
  turns: HTMLImageElement;
  extra: HTMLImageElement;
  motion: HTMLImageElement;
}

export type Sprite = readonly [sheet: string, x: number, y: number, width: number, height: number];

// 透明图集的有效像素边界。主角素材朝左、士兵朝右，均与一代未翻转的原图相反。
export const sprites = {
  idle: ["cast", 475, 54, 253, 315],
  run: ["cast", 864, 66, 319, 298],
  step: ["turns", 125, 93, 338, 435],
  crouch: ["cast", 56, 535, 279, 233],
  jump: ["cast", 889, 449, 300, 303],
  roll: ["cast", 123, 129, 195, 219],
  climb: ["cast", 127, 859, 174, 368],
  tuck: ["turns", 814, 159, 241, 276],
  watch: ["cast", 497, 887, 279, 318],
  windup: ["turns", 94, 736, 445, 421],
  raise: ["cast", 881, 889, 319, 316],
  release: ["turns", 718, 739, 440, 418],
  reload: ["extra", 117, 65, 188, 324],
  prepare: ["extra", 455, 61, 271, 328],
  throw: ["extra", 823, 95, 379, 294],
  reloadLow: ["extra", 111, 511, 199, 256],
  hit: ["extra", 417, 469, 337, 309],
  down: ["extra", 818, 599, 397, 145],
  kneel: ["extra", 94, 916, 262, 275],
  stagger: ["extra", 469, 869, 298, 324],
  prone: ["extra", 821, 1032, 382, 118],
  back: ["motion", 154, 51, 216, 426],
  salute: ["motion", 651, 49, 236, 428],
  drawBack: ["motion", 1128, 50, 303, 427],
  punch: ["motion", 44, 605, 438, 358],
  stride: ["motion", 592, 575, 353, 396],
  walk: ["motion", 1132, 568, 330, 407],
} as const satisfies Record<string, Sprite>;

export type Pose = keyof typeof sprites;

// 一代士兵的原版调色板 1、2 分别对应橙色、绿色制服（不同耐久）。只给蓝灰布料换色，
// 保留肤色、红袖章和明暗。每种姿势和颜色只处理一次，图集释放后可一并回收。
const variants = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();
export function variant(image: HTMLImageElement, sprite: Sprite, palette: number): HTMLCanvasElement {
  let cache = variants.get(image);
  if (!cache) {
    cache = new Map();
    variants.set(image, cache);
  }
  const [, x, y, w, h] = sprite;
  const key = `${x},${y},${palette}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = image.ownerDocument.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h);
  const p = pixels.data;
  for (let i = 0; i < p.length; i += 4) {
    // motion 透明背景有极淡的雾，不能让姿势周围出现矩形色块。
    if (p[i + 3] < 8) p[i + 3] = 0;
    if (!palette) continue;
    const r = p[i], g = p[i + 1], b = p[i + 2];
    if (b <= g || g <= r || !p[i + 3]) continue;
    const mix = Math.min(1, (b - r) / 26);
    const value = (r + 2 * g + b) / 4;
    p[i] += mix * (value * (palette === 1 ? 1.52 : 0.95) - r);
    p[i + 1] += mix * (value * (palette === 1 ? 0.97 : 1.2) - g);
    p[i + 2] += mix * (value * (palette === 1 ? 0.28 : 0.57) - b);
  }
  ctx.putImageData(pixels, 0, 0);
  cache.set(key, canvas);
  return canvas;
}

/** 只在原版含闪光模块的那一帧画，起点对齐新素材，末端不超过原模块。 */
export function flash(ctx: CanvasRenderingContext2D, x: number, y: number, length: number) {
  ctx.translate(x, y);
  ctx.scale(length / 10, 1);
  ctx.fillStyle = "#e35c34";
  ctx.fillRect(0, -0.75, 10, 1.5);
  ctx.fillRect(2, -2.5, 3, 5);
  ctx.fillStyle = "#ffb338";
  ctx.fillRect(1, -1.5, 5, 3);
  ctx.fillStyle = "#fff8c3";
  ctx.fillRect(0, -0.75, 7, 1.5);
}
