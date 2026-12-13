import { sprites, variant, type ActorArt, type Sprite } from "./actor-art.ts";

// 后蹬、提膝、换脚落地、另一侧提膝。原作让上身保持同宽，腿在腰带后独立换帧。
const steps = [
  ["legs", 42, 120, 370, 242], ["legs", 562, 115, 226, 253],
  ["legs", 927, 120, 368, 248], ["legs", 1457, 115, 218, 254],
  ["legs", 42, 563, 370, 243], ["legs", 562, 559, 231, 252],
  ["legs", 927, 563, 368, 248], ["legs", 1458, 559, 224, 253],
] as const satisfies Sprite[];

export interface Gait {
  body: Sprite;
  role: "hero" | "guard" | "sentry";
  phase: number;
  palette: number;
  // 统一朝右的局部坐标，四相共用上身宽度。腰线和落脚点由原包决定。
  left: number;
  right: number;
  top: number;
  bottom: number;
  legsLeft: number;
  legsRight: number;
}

export function gait(ctx: CanvasRenderingContext2D, art: ActorArt, torso: HTMLImageElement,
  { body, role, phase, palette, left, right, top, bottom, legsLeft, legsRight }: Gait) {
  const hero = role === "hero";
  const sentry = role === "sentry";
  const leg = steps[(role === "guard" ? 4 : 0) + phase];
  const [, lx, ly, lw, lh] = leg;
  const [, sx, sy, sw] = body;
  const legArt = art.legs;
  if (legArt.naturalWidth < lx + lw || legArt.naturalHeight < ly + lh) return false;
  const shorts = legArt.ownerDocument ? variant(legArt, leg, palette) : null;
  const upper = torso.ownerDocument && palette ? variant(torso, body, palette) : null;
  // 各图集裁到腰带下缘，保持上身等比。四帧沿用同一尺寸，只跟随原作上下起伏。
  const cropHeight = hero ? 194 : sentry ? 243 : body === sprites.scout ? 192 : 219;
  const torsoWidth = hero ? sw * 24 / cropHeight : sentry ? 23 : 29;
  const torsoHeight = torsoWidth * cropHeight / sw;
  const torsoRight = hero ? right - 2 : right;
  const torsoLeft = torsoRight - torsoWidth;
  // 图中腰带和裤腰的中心均偏离裁片中心。保留原作换脚时的微移，
  // 限制在腰带中心一格之内，避免原包两腿宽度变化时把髋部拉离上身。
  const hip = torsoLeft + torsoWidth * (hero ? 0.38 : sentry ? 0.48 : 0.35);
  const center = Math.min(hip + 1, Math.max(hip - 1, (legsLeft + legsRight) / 2));
  const legHeight = Math.min(bottom - top - torsoHeight + 2, (right - left) * lh / lw);
  const legWidth = legHeight * lw / lh;
  const start = Math.max(left, Math.min(right - legWidth, center - legWidth * (phase % 2 ? 0.46 : 0.51)));
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(shorts ?? legArt, shorts ? 0 : lx, shorts ? 0 : ly, lw, lh,
    start, bottom - legHeight, legWidth, legHeight);
  if (hero) ctx.scale(-1, 1);
  ctx.drawImage(upper ?? torso, upper ? 0 : sx, upper ? 0 : sy, sw, cropHeight,
    hero ? -torsoRight : torsoLeft, top, torsoWidth, torsoHeight);
  ctx.restore();
  return true;
}
