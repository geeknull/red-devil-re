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
  right: number;
  top: number;
  bottom: number;
  legsLeft: number;
  legsRight: number;
}

export function gait(ctx: CanvasRenderingContext2D, art: ActorArt, torso: HTMLImageElement,
  { body, role, phase, palette, right, top, bottom, legsLeft, legsRight }: Gait) {
  const hero = role === "hero";
  const sentry = role === "sentry";
  const leg = steps[(role === "guard" ? 4 : 0) + phase];
  const [, lx, ly, lw, lh] = leg;
  const [, sx, sy, sw] = body;
  const legArt = art.legs;
  if (legArt.naturalWidth < lx + lw || legArt.naturalHeight < ly + lh) return false;
  const shorts = legArt.ownerDocument ? variant(legArt, leg, palette) : null;
  const upper = torso.ownerDocument && palette ? variant(torso, body, palette) : null;
  const torsoHeight = hero ? 24 : 22;
  const torsoWidth = hero ? 34 : sentry ? 23 : 29;
  const cropHeight = hero ? 194 : sentry ? 201 : body === sprites.scout ? 186 : 199;
  const waist = top + torsoHeight - 2;
  // 高清上身有更宽的腰带。跨步时收一点后脚，提膝时给前腿留出宽度，
  // 否则二代 12 格宽的收腿模块会把两条腿挤在腰带左半边。
  const start = hero ? Math.max(legsLeft, right - (phase % 2 ? 32 : 35)) : legsLeft;
  const end = hero ? Math.max(legsRight, right - (phase % 2 ? 13 : 12)) : legsRight;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(shorts ?? legArt, shorts ? 0 : lx, shorts ? 0 : ly, lw, lh,
    start, waist, end - start, bottom - waist);
  if (hero) ctx.scale(-1, 1);
  ctx.drawImage(upper ?? torso, upper ? 0 : sx, upper ? 0 : sy, sw, cropHeight,
    hero ? -right : right - torsoWidth, top, torsoWidth, torsoHeight);
  ctx.restore();
  return true;
}
