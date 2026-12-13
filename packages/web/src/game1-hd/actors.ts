import type { ActorBase } from "../../../game1/src/ActorBase.ts";
import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";

export interface ActorArt {
  cast: HTMLImageElement;
  turns: HTMLImageElement;
  extra: HTMLImageElement;
  motion: HTMLImageElement;
}

type Sprite = readonly [sheet: keyof ActorArt, x: number, y: number, width: number, height: number];

// 透明图集的有效像素边界。主角素材朝左、士兵朝右，均与一代未翻转的原图相反。
const sprites = {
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

type Pose = keyof typeof sprites;

// 键为 a.bin 中的拼帧编号，不能拿 update 阶段的 actionId 代替真正绘制的那一帧。
const player: Record<number, Pose> = {
  0: "idle", 1: "idle",
  2: "reload", 3: "reload", 5: "reload", 6: "reload", 7: "reload",
  8: "run", 9: "step", 10: "run", 11: "step",
  13: "jump", 14: "crouch", 16: "idle", 17: "idle",
  19: "prepare", 20: "prepare", 21: "throw", 22: "crouch",
  23: "prepare", 24: "prepare", 25: "throw", 26: "reloadLow",
  27: "back", 28: "salute", 29: "salute",
  31: "reloadLow", 32: "down", 33: "reloadLow", 34: "jump", 35: "jump",
  36: "climb", 37: "climb", 38: "climb", 39: "climb",
  40: "roll", 41: "roll", 42: "roll", 43: "drawBack", 44: "punch",
  45: "jump", 46: "hit", 47: "tuck",
  48: "reloadLow", 49: "reloadLow", 50: "reloadLow", 51: "reloadLow", 52: "reloadLow",
  53: "idle", 54: "crouch",
};

// 两类士兵用同一套拼帧，序列 2、3 分别指向瞄准射击和投掷。
const soldier: Record<number, Pose> = {
  0: "stride", 1: "walk", 2: "stride", 3: "walk", 4: "watch",
  5: "watch", 6: "watch", 7: "windup", 8: "raise", 9: "release",
  10: "watch", 11: "release", 12: "kneel", 13: "kneel",
  14: "kneel", 15: "prone", 16: "stagger", 17: "watch",
};

// 敌人的原版调色板 1、2 分别对应橙色、绿色制服（不同耐久）。只给蓝灰布料换色，
// 保留肤色、红袖章和明暗。每种姿势和颜色只处理一次，图集释放后可一并回收。
const variants = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();
function variant(image: HTMLImageElement, pose: Pose, palette: number): HTMLCanvasElement {
  let cache = variants.get(image);
  if (!cache) {
    cache = new Map();
    variants.set(image, cache);
  }
  const key = pose + palette;
  const cached = cache.get(key);
  if (cached) return cached;
  const [, x, y, w, h] = sprites[pose];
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
function flash(ctx: CanvasRenderingContext2D, x: number, y: number, length: number) {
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

/** 调用方已执行原版可见性判断。只读拼帧表，不再调用 paint 或推进动画。 */
export function drawActor(ctx: CanvasRenderingContext2D, actor: ActorBase, x: number, y: number, art: ActorArt): boolean {
  const hero = actor.typeId === ActorType.Player;
  if (!hero && actor.typeId !== ActorType.ReconScoutEnemy && actor.typeId !== ActorType.MeleeBomberEnemy) return false;
  if (actor.orientation !== 0) return false;

  // SpriteDef 公开的是碰撞框，拼帧表只在这里按原字段读取，不改动游戏层。
  const def = actor.spriteDef;
  const id = def["sequencePoseIndices"][actor.frameIndex & SEQUENCE_MASK]?.[actor.currentFrame];
  const pose = (hero ? player : soldier)[id];
  if (!pose) return false;

  // 沿用 SpriteDef.paintSequenceFrame 的实际部件外框。倒地、腾空及爬梯时
  // 底边有独立偏移，碰撞框或强行贴地都会让角色在这些帧上下跳动。
  const cells = def["poseModuleFrames"][id];
  const { widths, heights } = def["atlas"];
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  let tip: number | undefined;
  let impactX: number | undefined, impactY = 0;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const dx = def.poseModuleOffsetX[id][i], dy = def.poseModuleOffsetY[id][i];
    if (cell === (hero ? 30 : 20)) {
      tip = hero ? dx + widths[cell] : dx;
      continue;
    }
    if (cell === (hero ? 73 : 27)) {
      // 新图中受击的士兵上身偏向模块右侧。
      impactX = dx + Math.round(widths[cell] * (hero ? 0.5 : 0.72));
      impactY = dy + heights[cell] / 2;
      continue;
    }
    left = Math.min(left, dx);
    top = Math.min(top, dy);
    right = Math.max(right, dx + widths[cell]);
    bottom = Math.max(bottom, dy + heights[cell]);
  }
  if (left >= right || top >= bottom) return false;
  const [sheet, sx, sy, sw, sh] = sprites[pose];
  const image = art[sheet];
  if (!image || image.naturalWidth < sx + sw || image.naturalHeight < sy + sh) return false;
  const palette = !hero && (actor.drawParam === 1 || actor.drawParam === 2) ? actor.drawParam : 0;
  const crop = image.ownerDocument && (palette || sheet === "motion") ? variant(image, pose, palette) : null;

  // 敬礼和换弹素材没有原版伸出身体的道具。保留脚底与锚点，避免把人物拉满道具的宽度。
  if (pose === "reload" || pose === "reloadLow" || pose === "salute" || pose === "back") {
    const bodyWidth = Math.min(right - left, Math.round((bottom - top) * sw / sh * 1.1));
    left = Math.max(left, Math.min(right - bodyWidth, Math.round(-bodyWidth / 2)));
    right = left + bodyWidth;
  } else if (pose === "prone" || pose === "down") {
    top = Math.max(top, bottom - Math.round((right - left) * sh / sw * 1.15));
  }
  const w = right - left, h = bottom - top;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(actor.frameIndex & MIRROR_FLAG ? -1 : 1, actor.frameIndex & FLIP_VERTICAL_BIT ? -1 : 1);
  ctx.save();
  ctx.translate((left + right) / 2, (top + bottom) / 2);
  // 原拼帧 40、41、42 的头部依次在左下、左上、右上。攀爬则交替换手。
  const turn = pose === "roll" ? id - 41 : 0;
  if (turn) ctx.rotate(turn * Math.PI / 2);
  if (pose !== "roll" && !(pose === "climb" && (id === 36 || id === 39))) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  const dw = turn ? h : w, dh = turn ? w : h;
  ctx.drawImage(crop ?? image, crop ? 0 : sx, crop ? 0 : sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  if (tip !== undefined) {
    const edge = hero ? right : left;
    const line = pose === "crouch" ? 0.47 : pose === "kneel" ? 0.43 : hero ? 0.36 : 0.34;
    flash(ctx, edge, top + h * line, tip - edge);
  } else if (impactX !== undefined) {
    ctx.fillStyle = "#c43236";
    ctx.fillRect(impactX - 2, impactY - 1, 4, 2);
    ctx.fillRect(impactX - 3, impactY + 1, 1.5, 1);
    ctx.fillRect(impactX + 2, impactY - 2, 1, 1);
    ctx.fillStyle = "#ff8650";
    ctx.fillRect(impactX - 0.75, impactY - 0.75, 1.5, 1.5);
  }
  ctx.restore();
  return true;
}
