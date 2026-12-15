import type { ActorBase } from "../../../game1/src/ActorBase.ts";
import { ActorType, MIRROR_FLAG } from "../../../game1/src/constants.ts";

/** 第五关行驶的车和乘员是两个角色。四、七关虽然共用图集，但有单独的动作。 */
type VehicleFrame = Pick<ActorBase, "typeId" | "spriteDef" | "frameIndex" | "currentFrame" | "orientation" | "drawParam">;
const standard = { x: 218, y: 98, w: 1249, h: 760, hubs: [484, 1194], axle: 674, radius: 125 };
const menu = { x: 100, y: 46, w: 568, h: 346, hubs: [220, 545], axle: 309, radius: 56 };

export function drawVehicle(ctx: CanvasRenderingContext2D, actor: VehicleFrame, x: number, y: number,
  image: HTMLImageElement, onMenu = false) {
  if (actor.typeId !== ActorType.AtvVehicleBoss || (actor.frameIndex & ~MIRROR_FLAG) || actor.orientation || actor.drawParam) return false;
  const pose = actor.spriteDef["sequencePoseIndices"][0]?.[actor.currentFrame];
  if (!(pose >= 0 && pose <= 2)) return false;
  // 三帧的轮胎底边不动，中间帧车体降低一个原生像素。
  const h = pose === 1 ? 42 : 43;
  ctx.save();
  ctx.translate(x, y);
  if (actor.frameIndex & MIRROR_FLAG) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  const art = onMenu ? menu : standard;
  if (onMenu) ctx.imageSmoothingQuality = "high";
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
  if (onMenu) {
    // 车斗上沿与踏板共用同一块旧漆和铆钉。
    ctx.drawImage(image, 101, 160, 184, 39, 0, 0, 20, 5);
  } else {
    ctx.fillStyle = "#121a13";
    ctx.fillRect(0, 0, 20, 5);
    ctx.fillStyle = "#586925";
    ctx.fillRect(0.5, 0.5, 19, 4);
    ctx.fillStyle = "#a1ac48";
    ctx.fillRect(0.5, 0.5, 19, 0.75);
    ctx.fillStyle = "#2c3520";
    for (const u of [2, 15]) ctx.fillRect(u, 0, 2, 5);
  }
  ctx.restore();
  return true;
}
