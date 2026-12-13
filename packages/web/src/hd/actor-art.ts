export interface ActorArt {
  cast: HTMLImageElement;
  turns: HTMLImageElement;
  action: HTMLImageElement;
  stance: HTMLImageElement;
  low: HTMLImageElement;
  legs: HTMLImageElement;
  events: HTMLImageElement;
  reactions: HTMLImageElement;
  guards: HTMLImageElement;
  scout: HTMLImageElement;
}

export type Sprite = readonly [sheet: string, x: number, y: number, width: number, height: number];

// 原包外框含背包、道具和伸出的手脚，不能直接作为新图的宽高。
// 只用一个缩放系数，绕原框中线收窄，脚底仍落在原帧的底边上。
export function fitSprite(sw: number, sh: number, left: number, top: number, right: number, bottom: number,
  turn: number, referenceHeight = bottom - top) {
  const swap = turn % 2 !== 0;
  const w = swap ? sh : sw, h = swap ? sw : sh;
  // 对同一裁片的相邻起伏帧，以最高帧定比例，否则两帧都受限于宽度时起伏会消失。
  const scale = Math.min((right - left) / w, referenceHeight / h) * ((bottom - top) / referenceHeight);
  const width = w * scale, height = h * scale;
  const x = (left + right - width) / 2;
  return { left: x, right: x + width, top: bottom - height, width, height };
}

// 透明图集的有效像素边界。不同的预备、出手、收势分别对应原包拼帧。
export const sprites = {
  idle: ["cast", 475, 54, 253, 315],
  roll: ["cast", 123, 129, 195, 219],
  tuck: ["turns", 814, 159, 241, 276],
  watch: ["cast", 497, 887, 279, 318],
  windup: ["turns", 94, 736, 445, 421],
  raise: ["cast", 881, 889, 319, 316],
  release: ["turns", 718, 739, 440, 418],

  bladeReady: ["action", 80, 74, 281, 317],
  bladeSweep: ["action", 491, 69, 280, 322],
  reach: ["action", 904, 68, 235, 299],
  crouch: ["action", 79, 492, 292, 270],
  liftLow: ["action", 473, 484, 296, 278],
  tossLow: ["action", 877, 505, 290, 257],
  climb: ["action", 157, 841, 163, 383],
  pull: ["action", 530, 878, 187, 326],

  look: ["stance", 95, 63, 256, 329],
  lower: ["stance", 502, 63, 253, 329],
  belt: ["stance", 915, 63, 259, 329],
  bring: ["stance", 91, 456, 249, 335],
  finish: ["stance", 494, 453, 265, 338],
  prepare: ["stance", 899, 454, 278, 337],
  lift: ["stance", 74, 855, 275, 347],
  toss: ["stance", 463, 875, 292, 327],
  wave: ["stance", 904, 852, 263, 350],

  lookLow: ["low", 78, 98, 279, 282],
  lowerLow: ["low", 486, 85, 299, 295],
  beltLow: ["low", 892, 83, 294, 297],
  bringLow: ["low", 78, 459, 295, 296],
  finishLow: ["reactions", 136, 118, 414, 388],
  collapse: ["reactions", 723, 179, 392, 328],
  hit: ["reactions", 116, 677, 376, 481],
  recoil: ["reactions", 663, 690, 420, 459],
  prepareLow: ["low", 879, 469, 314, 286],
  leap: ["low", 83, 823, 282, 342],
  knees: ["low", 513, 852, 254, 289],
  kick: ["low", 877, 833, 324, 299],

  back: ["events", 102, 66, 199, 336],
  salute: ["events", 497, 41, 259, 351],
  hurt: ["events", 884, 101, 257, 291],
  hurtLow: ["events", 90, 524, 285, 240],
  down: ["events", 462, 602, 311, 160],
  holdLow: ["events", 95, 909, 260, 300],
  rest: ["events", 495, 850, 255, 360],
  shoulder: ["events", 891, 863, 287, 347],

  scout: ["scout", 106, 77, 243, 316],
  scoutAim: ["scout", 500, 70, 267, 324],
  scoutKneel: ["scout", 899, 112, 288, 280],
  scoutHurt: ["scout", 113, 565, 205, 230],
  scoutHit: ["scout", 511, 470, 256, 327],
  scoutDown: ["scout", 868, 677, 338, 118],
  scoutBrace: ["scout", 118, 877, 189, 345],
  scoutPunch: ["scout", 449, 911, 315, 309],

  aim: ["guards", 97, 46, 271, 350],
  kneel: ["guards", 484, 109, 285, 286],
  guardHurt: ["guards", 930, 123, 250, 271],
  stagger: ["guards", 104, 472, 204, 343],
  brace: ["guards", 498, 456, 214, 356],
  punch: ["guards", 857, 475, 325, 336],
  prone: ["guards", 80, 1062, 283, 149],
  raiseLow: ["guards", 471, 892, 292, 319],
  releaseLow: ["guards", 886, 897, 289, 315],
} as const satisfies Record<string, Sprite>;

export type Pose = keyof typeof sprites;

// 图集的默认朝向按实际轮廓确定。外层的游戏镜像在此基础上独立应用。
export function facesLeft(pose: string) {
  return pose === "idle" || pose === "hurt" || pose === "punch" || pose === "stagger";
}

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
    // 去掉透明图集边界的极淡底色。
    if (p[i + 3] < 8) p[i + 3] = 0;
    if (sprite[0] === "legs") {
      // 原作靠远腿的暗色区分左右脚，换步时阴影也要换边。
      const u = (i / 4 % w) / w, v = i / 4 / w / h;
      const farRight = x < 500 || x > 1300;
      const depth = Math.min(1, Math.max(0, ((farRight ? u : 1 - u) - 0.44) * 9));
      const shade = 1 - 0.35 * depth * Math.min(1, v * 4);
      for (let c = 0; c < 3; c++) p[i + c] *= shade;
    }
    if (!palette) continue;
    const r = p[i], g = p[i + 1], b = p[i + 2];
    if (b <= g || g <= r || !p[i + 3]) continue;
    // 蓝布的中间调在 50–70，直接乘系数会把橙衣压成深褐色。
    // 按原包制服色阶插值，灰色金属、黑色轮廓和接近白色的反光保持原貌。
    const mix = Math.min(1, (b - r - 9) / 14, (g - r) / 5);
    if (mix <= 0) continue;
    const value = (r + 2 * g + b) / 4;
    const shade = Math.min(1, Math.max(0, (value - 12) / 48));
    const light = Math.min(1, Math.max(0, (value - 60) / 60));
    const glint = Math.max(0, value - 120);
    const orange = palette === 1;
    const red = orange ? 187 * shade + 68 * light : 68 * shade + 85 * light + glint * 0.8;
    const green = orange ? 102 * shade + 85 * light + glint * 0.5 : 119 * shade + 85 * light + glint * 0.4;
    const blue = orange ? 16 * light + glint * 1.8 : 51 * shade + 51 * light + glint * 1.2;
    p[i] += mix * (red - r);
    p[i + 1] += mix * (green - g);
    p[i + 2] += mix * (blue - b);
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
