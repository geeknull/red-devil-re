import type { ActorBase } from "../../../game1/src/ActorBase.ts";
import { ActorType, MIRROR_FLAG } from "../../../game1/src/constants.ts";

/** 菜单车的画稿包含驾驶员，车斗上的乘客另画。实战和片尾按 machines.ts 拆件拼帧。 */
type VehicleFrame = Pick<ActorBase, "typeId" | "spriteDef" | "frameIndex" | "currentFrame" | "orientation" | "drawParam">;
const art = { x: 100, y: 46, w: 568, h: 346, hubs: [220, 545], axle: 309, radius: 56 };

export function drawVehicle(ctx: CanvasRenderingContext2D, actor: VehicleFrame, x: number, y: number,
  image: HTMLImageElement) {
  if (actor.typeId !== ActorType.AtvVehicleBoss || (actor.frameIndex & ~MIRROR_FLAG) || actor.orientation || actor.drawParam) return false;
  const pose = actor.spriteDef["sequencePoseIndices"][0]?.[actor.currentFrame];
  if (!(pose >= 0 && pose <= 2)) return false;
  // 三帧的轮胎底边不动，中间帧车体降低一个原生像素。
  const h = pose === 1 ? 42 : 43;
  ctx.save();
  ctx.translate(x, y);
  if (actor.frameIndex & MIRROR_FLAG) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, art.x, art.y, art.w, art.h, -37, -h, 71, h);
  for (const hub of art.hubs) {
    ctx.save();
    ctx.translate(-37 + (hub - art.x) * 71 / art.w, (art.axle - art.y - art.h) * h / art.h);
    ctx.beginPath();
    ctx.arc(0, 0, 6.75, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(pose * Math.PI / 9);
    const r = art.radius;
    ctx.drawImage(image, hub - r, art.axle - r, 2 * r, 2 * r, -7, -7, 14, 14);
    ctx.restore();
  }
  // 后斗的踏板回到原拼帧的 -33 / -32，乘员的脚底正好压在上沿。
  ctx.translate(-34, 10 - h);
  ctx.drawImage(image, 101, 160, 184, 39, 0, 0, 20, 5);
  ctx.restore();
  return true;
}
