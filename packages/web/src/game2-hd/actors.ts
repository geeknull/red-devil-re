import type { ActorBase } from "../../../game2/src/ActorBase.ts";
import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game2/src/constants.ts";
import { gait } from "../hd/gait.ts";
import { facesLeft, flash, sprites, variant, type ActorArt as CommonArt, type Sprite } from "../hd/actor-art.ts";

export interface ActorArt extends CommonArt {
  navy: HTMLImageElement;
}

const poses = {
  ...sprites,
  dive: ["cast", 439, 524, 366, 209],
  diagonal: ["navy", 98, 71, 260, 323],
  diagonalLow: ["navy", 494, 132, 262, 259],
  overhead: ["navy", 912, 5, 212, 389],
  upward: ["navy", 130, 442, 165, 353],
  downward: ["navy", 526, 558, 211, 237],
  crew: ["navy", 941, 460, 215, 335],
  sentry: ["navy", 134, 864, 151, 354],
  rush: ["navy", 476, 863, 282, 347],
  officer: ["navy", 957, 858, 143, 361],
} as const satisfies Record<string, Sprite>;

type Pose = keyof typeof poses;
type Groups = Partial<Record<number, Pose>>;

// 以每个角色自己的 a.bin 拼帧组为键。例如甲板俯冲是动作 25 的组 39，
// 同一个动作内还可能交替出现多个组，不能单凭动作号或逻辑状态选姿势。
const player: Groups = {
  0: "idle", 1: "idle", 2: "idle", 3: "idle", 4: "idle", 5: "idle",
  6: "crouch", 7: "down", 8: "recoil", 9: "bring", 10: "idle",
  11: "prepare", 12: "lift", 13: "toss", 14: "crouch",
  15: "leap", 16: "knees", 17: "kick", 18: "prepareLow", 19: "liftLow", 20: "tossLow",
  21: "diagonal", 22: "diagonal", 23: "diagonal",
  24: "diagonalLow", 25: "diagonalLow", 26: "diagonalLow",
  27: "climb", 28: "pull", 29: "climb", 30: "pull", 31: "reach",
  32: "bladeReady", 33: "bladeSweep", 34: "roll", 35: "roll", 36: "roll", 37: "roll",
  38: "tuck", 39: "dive", 40: "dive",
  42: "overhead", 43: "overhead", 44: "collapse", 45: "idle", 46: "crouch", 47: "overhead",
  48: "diagonal", 49: "diagonal", 50: "diagonal",
  51: "diagonalLow", 52: "diagonalLow", 53: "diagonalLow",
  54: "back", 55: "salute", 56: "wave", 57: "rest",
};
const infantry: Groups = {
  0: "watch", 1: "watch", 2: "watch", 3: "watch", 4: "watch", 5: "watch",
  6: "kneel", 7: "prone", 8: "stagger", 9: "aim", 17: "brace", 18: "punch",
};
const groups: Partial<Record<number, Groups>> = {
  [ActorType.Player]: player,
  [ActorType.RiflemanGrunt]: {
    ...infantry, 10: "watch", 11: "guardHurt", 12: "downward", 13: "downward",
    14: "upward", 15: "upward", 16: "kneel",
  },
  [ActorType.VehicleGunner]: { 0: "crew", 1: "crew", 2: "prone", 3: "stagger", 5: "guardHurt" },
  [ActorType.GrenadierGrunt]: {
    ...infantry, 10: "windup", 11: "raise", 12: "release", 13: "guardHurt",
    14: "kneel", 15: "raiseLow", 16: "releaseLow",
  },
  [ActorType.SentryGrunt]: {
    0: "rush", 1: "rush", 2: "rush", 3: "rush", 4: "prone", 5: "kneel", 6: "sentry", 7: "sentry",
  },
  [ActorType.NavalOfficerNpc]: { 0: "officer" },
};

// 竖直姿势复用站姿的手持道具，前手在道具前面。按图集缓存，不在每帧裁切。
const dressed = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function withProp(body: HTMLCanvasElement, cast: HTMLImageElement, up: boolean) {
  const ready = dressed.get(body);
  if (ready) return ready;
  const out = body.ownerDocument.createElement("canvas");
  out.width = body.width;
  out.height = body.height;
  const c = out.getContext("2d")!;
  const inset = up ? 56 : 0;
  c.drawImage(body, 0, inset, out.width, out.height - inset);
  c.save();
  c.translate(up ? 141 : 107, up ? 0 : out.height);
  c.rotate((up ? -1 : 1) * Math.PI / 2);
  const span = up ? 85 : 104;
  c.drawImage(cast, 714, 974, 63, 34, -span, -17, span, 34);
  c.restore();
  if (up) c.drawImage(body, 120, 1, 45, 35, 120, 57, 45, 29);
  else c.drawImage(body, 66, 174, 40, 40, 66, 174, 40, 40);
  dressed.set(body, out);
  return out;
}

/** 只读当前帧原包拼图，不调 paint / drawCell，保留原游戏的闪烁、图层和动画时钟。 */
export function drawActor(ctx: CanvasRenderingContext2D, actor: ActorBase, x: number, y: number, art: ActorArt): boolean {
  const lookup = groups[actor.typeId];
  if (!lookup) return false;
  const def = actor.spriteDef;
  const id = def["actionFrameGroups"][actor.actionCode & SEQUENCE_MASK]?.[actor.frameIndex];
  const pose = lookup[id];
  if (!pose) return false;
  const [sheet, sx, sy, sw, sh] = poses[pose];
  const image = art[sheet];
  if (!image || image.naturalWidth < sx + sw || image.naturalHeight < sy + sh) return false;

  const hero = actor.typeId === ActorType.Player;
  const tiles = def["groupTileIndices"][id], atlas = def["tileSheet"];
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  let legLeft = Infinity, legRight = -Infinity;
  let sparkX = 0, sparkY = 0, spark = false;
  let fleckX = 0, fleckY = 0, fleck = false, fleckAngle = 0;
  for (let i = 0; i < tiles.length; i++) {
    // 与 TileSheet.drawCell 一致。单块的 90° / 270° 旋转先交换宽高，
    // 其内部翻转只影响纹理；整个角色的镜像要最后绕原锚点做。
    const raw = tiles[i], cell = raw & 0xfff, swap = (raw & 0x1000) !== 0;
    const dx = def.groupTileOffsetX[id][i], dy = def.groupTileOffsetY[id][i];
    const w = swap ? atlas.cellHeight[cell] : atlas["cellWidth"][cell];
    const h = swap ? atlas["cellWidth"][cell] : atlas.cellHeight[cell];
    if ((cell >= 2 && cell <= 5) || cell === 32) {
      legLeft = Math.min(legLeft, dx);
      legRight = Math.max(legRight, dx + w);
    }
    if (cell === 63 || (hero && cell === 55)) {
      spark = true;
      sparkX = dx + w;
      sparkY = pose === "overhead" || pose === "upward" ? dy : dy + h;
      continue;
    }
    if (hero && (cell === 40 || cell === 41)) {
      fleck = true;
      // 图块 41 斜向飞出，旋转四分之一圈或单轴镜像都会改变斜率。40 落下时竖直。
      const reflected = !!(raw & 0x8000) !== !!(raw & 0x4000);
      if (cell === 41) fleckAngle = (swap !== reflected ? -1 : 1) * Math.PI / 4;
      fleckX = dx + w / 2;
      fleckY = dy + h / 2;
      continue;
    }
    left = Math.min(left, dx);
    top = Math.min(top, dy);
    right = Math.max(right, dx + w);
    bottom = Math.max(bottom, dy + h);
  }
  if (left >= right || top >= bottom) return false;

  // 二代士兵的原生调色板 1 已是蓝灰制服。0 才是绿色。
  const green = !hero && actor.typeId !== ActorType.NavalOfficerNpc &&
    (actor.palette === 0 || (actor.typeId === ActorType.SentryGrunt && sheet !== "navy"));
  // 同一张原包腿图有时拆成两块。按组号匹配四相，不能按播放顺序猜左右脚。
  const sentry = actor.typeId === ActorType.SentryGrunt;
  if ((sentry && id < 4) || ((hero || actor.typeId === ActorType.RiflemanGrunt ||
    actor.typeId === ActorType.GrenadierGrunt) && id >= 2 && id <= 5)) {
    if (legLeft >= legRight) return false;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(actor.actionCode & MIRROR_FLAG ? -1 : 1, actor.actionCode & FLIP_VERTICAL_BIT ? -1 : 1);
    const result = gait(ctx, art, image, {
      body: poses[pose], role: hero ? "hero" : sentry ? "sentry" : "guard",
      phase: sentry ? id : id - 2, palette: green ? 2 : 0,
      right, top, bottom, legsLeft: legLeft, legsRight: legRight,
    });
    ctx.restore();
    return result;
  }
  let crop = image.ownerDocument && (green || sheet !== "cast")
    ? variant(image, poses[pose], green ? 2 : 0) : null;
  if (crop && (pose === "upward" || pose === "downward")) crop = withProp(crop, art.cast, pose === "upward");

  // 蹲姿和敬礼时原画道具会伸出身体。将新图收进同一个框，避免拉宽头部。
  if (pose === "kneel" || pose === "windup" || pose === "raise" || pose === "release") {
    const maxWidth = Math.round((bottom - top) * sw / sh * 1.28);
    const inset = Math.max(0, Math.floor((right - left - maxWidth) / 2));
    left += inset;
    right -= inset;
  }
  if (pose === "prone" || pose === "down") {
    top = Math.max(top, bottom - Math.round((right - left) * sh / sw * 1.2));
  }
  const w = right - left, h = bottom - top;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(actor.actionCode & MIRROR_FLAG ? -1 : 1, actor.actionCode & FLIP_VERTICAL_BIT ? -1 : 1);
  ctx.save();
  ctx.translate((left + right) / 2, (top + bottom) / 2);
  // 翻滚四帧的头巾依次在右下、左下、左上、右上。
  const quarter = pose === "roll" ? id - 35 : 0;
  if (quarter) ctx.rotate(quarter * Math.PI / 2);
  if (pose === "roll") ctx.scale(1, -1);
  else if (facesLeft(pose) || pose === "dive" || (hero && (id === 28 || id === 29))) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  const dw = quarter % 2 ? h : w, dh = quarter % 2 ? w : h;
  ctx.drawImage(crop ?? image, crop ? 0 : sx, crop ? 0 : sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  // 附加模块不计入人物体型，且仅在原包实际出现的帧绘制。
  if (fleck) {
    ctx.save();
    ctx.translate(fleckX, fleckY);
    if (fleckAngle) ctx.rotate(fleckAngle);
    ctx.fillStyle = "#232c35";
    ctx.fillRect(-1.25, -2.5, 2.5, 5);
    ctx.fillStyle = "#c1cdcd";
    ctx.fillRect(-0.75, -1.75, 1.25, 3.5);
    ctx.restore();
  }
  if (spark) {
    if (pose === "dive") {
      ctx.translate(right - 1, bottom - 1);
      ctx.rotate(Math.PI / 4);
      flash(ctx, 0, 0, Math.hypot(sparkX - right, sparkY - bottom));
    } else if (pose === "overhead" || pose === "upward" || pose === "downward") {
      const up = pose !== "downward";
      const axis = pose === "overhead" ? 0.75 : up ? 0.85 : 0.5;
      ctx.translate(left + w * axis, up ? top : bottom);
      ctx.rotate((up ? -1 : 1) * Math.PI / 2);
      flash(ctx, 0, 0, up ? top - sparkY : sparkY - bottom);
    } else {
      const line = pose === "crouch" ? 0.41 : pose === "kneel" ? 0.29 : hero ? 0.36 : 0.34;
      flash(ctx, right, top + h * line, sparkX - right);
    }
  }
  ctx.restore();
  return true;
}
