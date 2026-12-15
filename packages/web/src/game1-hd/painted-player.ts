import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";
import { held } from "./hand.ts";
import { load } from "../hd/view.ts";
import type { drawActor } from "./actors.ts";

type Ctx = CanvasRenderingContext2D;
type Frame = [sheet: "stance" | "low" | "motion" | "back" | "action" | "reaction" | "salute" | "blade", sx: number, sy: number, sw: number, sh: number,
  x: number, y: number, w: number, h: number];

// 下标是原动作表的姿势号。前四个数裁透明画稿，后四个数以原作脚底为锚点，包含腾空偏移。
const frames: Record<number, Frame> = {
  0: ["stance", 33, 16, 291, 345,  -10, -38, 34, 38],
  2: ["stance", 29, 389, 294, 341,  -10, -39, 34.75, 39],
  3: ["stance", 364, 390, 306, 340,  -10, -38, 34.75, 38],
  5: ["stance", 717, 390, 311, 340,  -10, -37, 34.75, 37],
  6: ["stance", 1069, 389, 311, 341,  -9, -38, 34.75, 38],
  7: ["action", 76, 565, 314, 390,  -10.75, -37.25, 35.75, 37.25],
  13: ["reaction", 15, 118, 386, 356, -17, -35, 42, 35],
  14: ["action", 565, 135, 369, 314, -12, -30, 38, 30],
  16: ["action", 80, 61, 316, 388,  -11, -37.5, 35, 37.5],
  19: ["stance", 718, 16, 315, 345,  -12, -40, 37.75, 40],
  20: ["stance", 1084, 28, 299, 329,  -17.5, -40, 40.25, 40],
  21: ["reaction", 554, 136, 379, 339, -9, -33, 39, 33],
  23: ["low", 722, 24, 306, 318,  -14, -35, 35.75, 35],
  24: ["low", 1083, 29, 308, 308,  -19, -35, 38, 35],
  25: ["reaction", 1057, 156, 376, 320, -12, -30, 38, 30],
  26: ["action", 555, 601, 342, 354,  -13, -33.25, 35.5, 33.25],
  27: ["back", 64, 24, 273, 393,  -14, -35, 26.5, 35],
  28: ["stance", 356, 762, 314, 335,  -14.5, -39, 37.25, 39],
  29: ["salute", 12, 6, 309, 433,  -12.75, -36.5, 38, 36.5],
  31: ["reaction", 55, 621, 367, 354, -10, -35, 38, 35],
  32: ["salute", 482, 196, 377, 220, -13, -17, 32, 17],
  33: ["reaction", 555, 647, 359, 331, -8, -32, 34, 32],
  34: ["action", 1145, 99, 297, 308, -10, -33, 33, 33],
  35: ["action", 1064, 589, 389, 312,  -14, -35, 39, 35],
  36: ["back", 531, 16, 150, 404,  -8, -47.75, 17, 47.75],
  37: ["back", 921, 22, 189, 398,  -11, -44.5, 20.5, 40],
  38: ["back", 123, 445, 147, 395,  -9, -47.75, 17, 47.75],
  39: ["back", 518, 445, 186, 392,  -8.5, -46, 18.5, 40],
  40: ["back", 31, 890, 364, 353,  -13, -24.75, 25, 23.25],
  41: ["back", 429, 883, 358, 381,  -11, -25, 23.25, 25],
  42: ["back", 830, 899, 370, 339,  -12, -24, 25, 23.25],
  43: ["blade", 1, 1, 357, 441,  -18, -39.75, 30, 40],
  44: ["motion", 1, 1, 306, 399,  -9, -32.5, 26, 34],
  45: ["reaction", 1067, 568, 296, 409,  -9, -38, 27.5, 38],
  46: ["salute", 494, 508, 312, 439, -11, -40, 32, 40],
  47: ["back", 885, 457, 288, 368,  -8.5, -39, 22.5, 27.5],
  48: ["low", 20, 392, 303, 312,  -12, -35, 35.75, 35],
  49: ["low", 359, 392, 312, 313,  -12, -34, 35.75, 34],
  50: ["low", 712, 392, 315, 312,  -12, -34, 35.75, 34],
  51: ["low", 1067, 394, 310, 311,  -12, -34, 35.75, 34],
  52: ["low", 17, 760, 313, 325,  -12, -35, 35.75, 35],
};

// 四对腿各自的腰中心、腰顶、靴底和接缝余量。帽顶随原作步态上下起伏一格。
const strides = [
  [374, 64, 434, 5, 7], [1145, 48, 439, 7, 10],
  [374, 593, 940, 4, 6], [1082, 580, 943, 3, 8],
];

// 站立和蹲下各有两帧握持物，松手后由独立角色沿原轨迹绘制。
const grip: Record<number, [number, number, boolean]> = {
  19: [-10.35, -11.8, false], 20: [-14.2, -35.6, true],
  23: [-12.2, -9.4, false], 24: [-15.47, -29.8, true],
};

// 近侧手掌和手中的小片会垂到膝盖前面，沿着前臂下缘保留它们。
const cuffs: Record<number, string> = {
  49: "M-6 -13H10V-8.5L6.7 -7 5.25 -7 3 -8.8 -4 -11Z",
  50: "M-8 -15H3.8V-7.45H.6V-9L-.9 -8.6 -3 -8.7 -5 -11Z",
  51: "M-7 -13H9.9V-8L5 -7.3 2 -9.3 -4 -10Z",
};

// 第 30 片在 16、22 组各出现一次，保留原版两条短火星，中心对准对应画稿的出口。
function flash(c: Ctx, low: boolean) {
  c.save();
  c.translate(low ? 25 : 24, low ? -17.7 : -22.9);
  const glow = c.createLinearGradient(0, 0, 15, 0);
  glow.addColorStop(0, "#ffef74");
  glow.addColorStop(.3, "#ff2631");
  glow.addColorStop(.9, "#fd1524");
  c.fillStyle = glow;
  c.fill(new Path2D("M-1.6 0L2.8 -.55 4.6 -2.2 8 -3 11 -1.4 15 0 10.6 .55 7.3 2.8 4 1.8 2 .6Z"));
  c.fillStyle = "#ffca29";
  c.fill(new Path2D("M1 0L6 -2 9.5 -.6 12.8 0 8.7 .5 6 1.8Z"));
  c.fillStyle = "#ffffec";
  c.fill(new Path2D("M2 0L6.2 -1.4 10 .1 5.8 1.12Z"));
  for (let i = 0; i < 2; i++) {
    c.scale(1, -1);
    c.fillStyle = "#ff5729";
    c.fill(new Path2D("M1.3 2.1L2 2.4 2.6 5.4 1.6 4.5Z"));
    c.fillStyle = "#fff9ae";
    c.fillRect(1.6, 3.7, .8, 1.2);
  }
  c.restore();
}

function impact(c: Ctx, x: number, y: number) {
  c.save();
  c.translate(x, y);
  c.fillStyle = "#e51226";
  c.fill(new Path2D("M0 4L2 2 4.6 1 7 .2 8 1 6.2 2.1 7 4 5.1 3.8 7.2 7.8 4.1 6.8 2 7Z"));
  c.fillRect(8.5, 4.1, 2.2, 1.1);
  c.fillRect(8, 6.5, 1.15, 1.1);
  c.fillRect(10, .75, 1, 1.2);
  c.fillStyle = "#ff8159";
  c.fill(new Path2D("M1.2 3.6L5.8 1.4 3.8 3.7Z"));
  c.restore();
}

function walk(ctx: Ctx, group: number, hero: HTMLImageElement, legs: HTMLImageElement) {
  const [waist, edge, sole, shift, overlap] = strides[group - 8];
  const left = group % 2 * 756, upper = group >= 10 ? 520 : 0;
  const top = group % 2 ? -154 : -150, ground = 4;
  const body = 156 / 1025;
  const belt = top + (746 - 123) * body;
  const scale = (ground - belt + overlap) / (sole - edge);
  // 第四步换成远腿，脚尖比第二步收回三格。
  const reach = group === 11 ? .86 : 1;
  ctx.scale(.25, .25);
  ctx.drawImage(legs, left, upper, 756, 520,
    6 + shift + (left - waist) * scale * reach, ground + (upper - sole) * scale, 756 * scale * reach, 520 * scale);
  ctx.drawImage(hero, 0, 0, 1254, 746, 12 - 526 * body, top - 123 * body, 1254 * body, 746 * body);
}

export async function loadPlayer(hero: HTMLImageElement): Promise<typeof drawActor> {
  const [stance, low, motion, back, legs, action, reaction, salute, blade] = await Promise.all([
    load("game1-hd/a-stance.webp"), load("game1-hd/a-low.webp"), load("game1-hd/a-motion.webp"),
    load("game1-hd/a-back.webp"), load("game1-hd/a-legs.webp"),
    load("game1-hd/a-action.webp"), load("game1-hd/a-reaction.webp"), load("game1-hd/a-salute.webp"),
    load("game1-hd/a-blade.webp"),
  ]);
  const sheets = { stance, low, motion, back, action, reaction, salute, blade };
  const cache = new Map<number, HTMLCanvasElement>();
  // 站姿呼吸、后坐和闪光共享底画，仍按原来每帧的位移与前后关系合成。
  const shared: Record<number, number> = { 1: 0, 17: 16, 22: 14, 53: 16, 54: 14 };
  return (ctx, actor, x, y) => {
    if (actor.typeId !== ActorType.Player || actor.orientation !== 0) return false;
    const { frameIndex, currentFrame, spriteDef: def } = actor;
    const group = def["sequencePoseIndices"][frameIndex & SEQUENCE_MASK]?.[currentFrame];
    if (group === undefined) return false;
    let pose = cache.get(group);
    if (!pose) {
      pose = document.createElement("canvas");
      pose.width = 272;
      pose.height = 224;
      const c = pose.getContext("2d")!;
      c.setTransform(4, 0, 0, 4, 96, 208);
      c.imageSmoothingQuality = "high";
      if (group >= 8 && group <= 11) {
        walk(c, group, hero, legs);
      } else {
        const source = frames[shared[group] ?? group];
        if (!source) return false;
        const [sheet, sx, sy, sw, sh, dx, dy, w, h] = source;
        const breathe = Number(group === 1);
        const shift = Number(group === 17 || group === 22 || group === 54);
        // 原 37 号腿片在低姿换手和投掷之间保持膝盖落地，手臂与上衣盖住腰部接缝。
        const kneeling = group === 23 || group === 24 || group >= 48 && group <= 52;
        if (kneeling) {
          c.save();
          c.clip(new Path2D("M-16 -13H12V0H-16Z"));
          const [, ...base] = frames[26];
          c.drawImage(action, ...base);
          c.restore();
          c.save();
          const torso = "M-24 -52H40V-11L7 -11.2 3 -12 -1 -10.25 -8 -11.2 -10 -9.5H-24Z";
          c.clip(new Path2D(torso + (cuffs[group] ?? "")));
        }
        c.drawImage(sheets[sheet], sx, sy, sw, sh, dx - shift, dy + breathe, w, h - breathe);
        if (kneeling) c.restore();
        if (grip[group]) held(c, ...grip[group]);
        // 原包上身第 23 片抬手后，腰带上方会露出带一道反光的深色梯形。
        if (group === 6 || group === 52) {
          c.save();
          c.translate(group === 6 ? 8.3 : 6.6, group === 6 ? -15.9 : -12.6);
          const steel = c.createLinearGradient(0, 0, 3.6, 1.8);
          steel.addColorStop(0, "#22212a");
          steel.addColorStop(.47, "#605d53");
          steel.addColorStop(1, "#232326");
          c.fillStyle = steel;
          c.strokeStyle = "#16131b";
          c.lineWidth = .55;
          const tab = new Path2D("M0 0L4 -.7 3.1 2.65 -.47 3.3Z");
          c.fill(tab);
          c.stroke(tab);
          c.fillStyle = "#beb8a3";
          c.fill(new Path2D("M.23 2.38L2.53 .28 2.14 1.78Z"));
          c.restore();
        }
        if (group === 31 || group === 33) {
          c.fillStyle = "#cf2921";
          const x = group === 31 ? 6 : 5;
          c.fillRect(x, -14.1, 1.4, 1.45);
          c.fillRect(x - 1.6, -13, 1.1, 1.1);
        }
        if (group === 44) {
          c.fillStyle = "#becfc2";
          for (const [x, y] of [[-12.2, -28.2], [-11, -29.8], [-8.9, -31]]) c.fillRect(x, y, .86, .8);
        }
        def["poseModuleFrames"][group].forEach((id, i) => {
          if (id === 30) flash(c, group === 22);
          if (id === 73) impact(c, def.poseModuleOffsetX[group][i], def.poseModuleOffsetY[group][i]);
        });
      }
      cache.set(group, pose);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(frameIndex & MIRROR_FLAG ? -1 : 1, frameIndex & FLIP_VERTICAL_BIT ? -1 : 1);
    ctx.drawImage(pose, -24, -52, 68, 56);
    ctx.restore();
    return true;
  };
}
