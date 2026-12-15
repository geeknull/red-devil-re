import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";
import { load } from "../hd/view.ts";
import type { drawActor } from "./actors.ts";
import { playerArt } from "./player.ts";
import { ball } from "./painted-props.ts";

type Ctx = CanvasRenderingContext2D;
type Frame = [sheet: "stance" | "low" | "motion" | "back", sx: number, sy: number, sw: number, sh: number,
  x: number, y: number, w: number, h: number];

// 下标是原动作表的姿势号。前四个数裁透明画稿，后四个数以原作脚底为锚点，包含腾空偏移。
const frames: Record<number, Frame> = {
  0: ["stance", 33, 16, 291, 345,  -10, -38, 34, 38],
  2: ["stance", 29, 389, 294, 341,  -10, -39, 34.75, 39],
  3: ["stance", 364, 390, 306, 340,  -10, -38, 34.75, 38],
  5: ["stance", 717, 390, 311, 340,  -10, -37, 34.75, 37],
  6: ["stance", 1069, 389, 311, 341,  -9, -38, 34.75, 38],
  7: ["stance", 28, 760, 288, 339,  -10, -39, 34.75, 39],
  13: ["motion", 37, 65, 335, 308,  -17, -35, 42, 35],
  14: ["low", 21, 33, 296, 292,  -12, -30, 35, 30],
  16: ["stance", 373, 49, 237, 285,  -10, -40, 34.5, 40],
  19: ["stance", 718, 16, 315, 345,  -12, -40, 37.75, 40],
  20: ["stance", 1084, 28, 299, 329,  -17.5, -40, 40.25, 40],
  21: ["low", 366, 29, 319, 298,  -9, -33, 38, 33],
  23: ["low", 722, 24, 306, 318,  -14, -35, 35.75, 35],
  24: ["low", 1083, 29, 308, 308,  -19, -35, 38, 35],
  25: ["low", 713, 782, 310, 288,  -12, -30, 36, 30],
  26: ["low", 362, 759, 309, 329,  -12, -35, 34.75, 35],
  27: ["back", 64, 24, 273, 393,  -14, -35, 26.5, 35],
  28: ["stance", 356, 762, 314, 335,  -14.5, -39, 37.25, 39],
  29: ["stance", 724, 762, 303, 336,  -11, -38, 36.75, 38],
  31: ["motion", 22, 473, 354, 340,  -10, -35, 38, 35],
  32: ["motion", 823, 960, 374, 200,  -12.5, -16.75, 31.5, 16.75],
  33: ["low", 1065, 767, 321, 316,  -10, -32, 34, 32],
  34: ["motion", 445, 41, 327, 359,  -11, -32, 33, 32],
  35: ["motion", 847, 47, 335, 352,  -12, -33.5, 35, 34],
  36: ["back", 531, 16, 150, 404,  -8, -47.75, 17, 47.75],
  37: ["back", 921, 22, 189, 398,  -11, -44.5, 20.5, 40],
  38: ["back", 123, 445, 147, 395,  -9, -47.75, 17, 47.75],
  39: ["back", 518, 445, 186, 392,  -8.5, -46, 18.5, 40],
  40: ["back", 31, 890, 364, 353,  -13, -24.75, 25, 23.25],
  41: ["back", 429, 883, 358, 381,  -11, -25, 23.25, 25],
  42: ["back", 830, 899, 370, 339,  -12, -24, 25, 23.25],
  43: ["motion", 56, 871, 289, 394,  -19.5, -42, 29, 42],
  44: ["motion", 443, 867, 306, 399,  -9, -32.5, 26, 34],
  45: ["motion", 467, 446, 277, 383,  -9, -38.75, 27.5, 39.25],
  46: ["stance", 1079, 759, 293, 341,  -13, -40.5, 32.25, 40.5],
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
const grip: Record<number, [number, number, number]> = {
  19: [-10, -13, 0], 20: [-14.6, -35.7, 2.7],
  23: [-12.2, -10.5, 0], 24: [-17, -30.8, 2.7],
};

function walk(ctx: Ctx, group: number, hero: HTMLImageElement, legs: HTMLImageElement) {
  const [waist, edge, sole, shift, overlap] = strides[group - 8];
  const left = group % 2 * 756, upper = group >= 10 ? 520 : 0;
  const top = group % 2 ? -154 : -150, ground = 4;
  const body = 156 / 1025;
  const belt = top + (746 - 123) * body;
  const scale = (ground - belt + overlap) / (sole - edge);
  ctx.scale(.25, .25);
  ctx.drawImage(legs, left, upper, 756, 520,
    6 + shift + (left - waist) * scale, ground + (upper - sole) * scale, 756 * scale, 520 * scale);
  ctx.drawImage(hero, 0, 0, 1254, 746, 12 - 526 * body, top - 123 * body, 1254 * body, 746 * body);
}

export async function loadPlayer(hero: HTMLImageElement): Promise<typeof drawActor> {
  const [stance, low, motion, back, legs] = await Promise.all([
    load("game1-hd/a-stance.webp"), load("game1-hd/a-low.webp"), load("game1-hd/a-motion.webp"),
    load("game1-hd/a-back.webp"), load("game1-hd/a-legs.webp"),
  ]);
  const sheets = { stance, low, motion, back };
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
        c.drawImage(sheets[sheet], sx, sy, sw, sh, dx - shift, dy + breathe, w, h - breathe);
        if (grip[group]) {
          const [x, y, angle] = grip[group];
          c.save();
          c.translate(x, y);
          c.scale(.69, .69);
          ball(c, angle);
          c.restore();
        }
        // 只在原拼帧点名时叠加短暂的闪光或受击标记。
        def["poseModuleFrames"][group].forEach((id, i) => {
          if (id !== 30 && id !== 73) return;
          const w = def["atlas"].widths[id], h = def["atlas"].heights[id];
          const part = playerArt(id, w, h, 0);
          const offset = group === 22 ? -1 : 0;
          c.drawImage(part, def.poseModuleOffsetX[group][i] + offset, def.poseModuleOffsetY[group][i], w, h);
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
