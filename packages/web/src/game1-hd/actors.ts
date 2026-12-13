import type { ActorBase } from "../../../game1/src/ActorBase.ts";
import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";
import { flash, sprites, variant, type ActorArt, type Pose } from "../hd/actor-art.ts";

export type { ActorArt } from "../hd/actor-art.ts";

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
  const crop = image.ownerDocument && (palette || sheet === "motion") ? variant(image, sprites[pose], palette) : null;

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
