import type { ActorBase } from "../../../game1/src/ActorBase.ts";
import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";
import { gait } from "../hd/gait.ts";
import { facesLeft, fitSprite, flash, sprites, variant, type ActorArt, type Pose } from "../hd/actor-art.ts";

export type { ActorArt } from "../hd/actor-art.ts";

type ActorFrame = Pick<ActorBase, "typeId" | "spriteDef" | "frameIndex" | "currentFrame" | "drawParam" | "orientation">;

// 键为 a.bin 中的拼帧编号，不能拿 update 阶段的 actionId 代替真正绘制的那一帧。
const player: Record<number, Pose> = {
  0: "idle", 1: "idle",
  2: "look", 3: "lower", 5: "belt", 6: "bring", 7: "finish",
  8: "idle", 9: "idle", 10: "idle", 11: "idle", // 在下方独立拼步态
  13: "leap", 14: "crouch", 16: "shoulder", 17: "shoulder",
  19: "prepare", 20: "lift", 21: "toss", 22: "crouch",
  23: "prepareLow", 24: "liftLow", 25: "tossLow", 26: "holdLow",
  27: "back", 28: "wave", 29: "salute",
  31: "hurt", 32: "down", 33: "hurtLow", 34: "knees", 35: "kick",
  36: "climb", 37: "pull", 38: "climb", 39: "pull",
  40: "roll", 41: "roll", 42: "roll", 43: "bladeReady", 44: "bladeSweep",
  45: "reach", 46: "hit", 47: "tuck",
  48: "lookLow", 49: "lowerLow", 50: "beltLow", 51: "bringLow", 52: "finishLow",
  53: "shoulder", 54: "crouch",
};

// 一代两类士兵共用动作号，但只有第二类会叠加头盔。
const scout: Record<number, Pose> = {
  0: "scout", 1: "scout", 2: "scout", 3: "scout", 4: "scout",
  5: "scoutAim", 6: "scoutAim", 10: "scoutBrace", 11: "scoutPunch",
  12: "scoutKneel", 13: "scoutKneel", 14: "scoutHurt", 15: "scoutDown",
  16: "scoutHit", 17: "scout",
};
const soldier: Record<number, Pose> = {
  0: "watch", 1: "watch", 2: "watch", 3: "watch", 4: "watch",
  7: "windup", 8: "raise", 9: "release", 10: "brace", 11: "punch",
  12: "kneel", 14: "guardHurt", 15: "prone", 16: "stagger", 17: "watch",
};

/** 调用方已执行原版可见性判断。只读拼帧表，不再调用 paint 或推进动画。 */
export function drawActor(ctx: CanvasRenderingContext2D, actor: ActorFrame, x: number, y: number, art: ActorArt): boolean {
  const hero = actor.typeId === ActorType.Player;
  if (!hero && actor.typeId !== ActorType.ReconScoutEnemy && actor.typeId !== ActorType.MeleeBomberEnemy) return false;
  if (actor.orientation !== 0) return false;

  // SpriteDef 公开的是碰撞框，拼帧表只在这里按原字段读取，不改动游戏层。
  const def = actor.spriteDef;
  const id = def["sequencePoseIndices"][actor.frameIndex & SEQUENCE_MASK]?.[actor.currentFrame];
  const pose = (hero ? player : actor.typeId === ActorType.ReconScoutEnemy ? scout : soldier)[id];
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
  const mirrored = actor.frameIndex & MIRROR_FLAG;
  const flipped = actor.frameIndex & FLIP_VERTICAL_BIT;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirrored ? -1 : 1, flipped ? -1 : 1);
  if (hero ? id >= 8 && id <= 11 : id <= 3) {
    // 只取腿的模块边界。上身由躯干锚定，不能随着跨步把整个人拉宽。
    const i = cells.findIndex(c => hero ? c >= 45 && c <= 48 : c === 26 || (c >= 3 && c <= 5));
    if (i < 0) { ctx.restore(); return false; }
    const legX = def.poseModuleOffsetX[id][i], legEnd = legX + widths[cells[i]];
    if (!hero) ctx.scale(-1, 1);
    const result = gait(ctx, art, image, {
      body: sprites[pose], role: hero ? "hero" : "guard", phase: hero ? id - 8 : id,
      palette, top, bottom, left: hero ? left : -right, right: hero ? right : -left,
      legsLeft: hero ? legX : -legEnd, legsRight: hero ? legEnd : -legX,
    });
    ctx.restore();
    return result;
  }
  const crop = image.ownerDocument && (palette || sheet !== "cast") ? variant(image, sprites[pose], palette) : null;
  const turn = pose === "roll" ? id - 41 : 0;
  // 戴盔士兵的两个待机帧（组 4、17）相差一格高度。
  const box = fitSprite(sw, sh, left, top, right, bottom, turn, pose === "watch" ? 40 : undefined);
  const { width: w, height: h } = box;
  ctx.save();
  ctx.translate(box.left + w / 2, box.top + h / 2);
  if (turn) ctx.rotate(turn * Math.PI / 2);
  // 红头巾随原包旋至右下、左下、左上。攀爬的伸手、屈肘分别换边。
  if (pose === "roll") ctx.scale(1, -1);
  else if (hero ? facesLeft(pose) || id === 37 || id === 38 : !facesLeft(pose)) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  const dw = turn ? h : w, dh = turn ? w : h;
  ctx.drawImage(crop ?? image, crop ? 0 : sx, crop ? 0 : sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  if (tip !== undefined) {
    const edge = hero ? box.right : box.left;
    const line = pose === "crouch" ? 0.39 : pose === "scoutKneel" ? 0.29 : hero ? 0.28 : 0.23;
    flash(ctx, edge, box.top + h * line, tip - edge);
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
