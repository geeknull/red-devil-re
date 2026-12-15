import { FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game2/src/constants.ts";
import { load } from "../hd/view.ts";
import { drawUnit, Tailor } from "../hd/uniform.ts";
import { playerArt } from "./player.ts";
import type { drawActor } from "./actors.ts";

type Actor = Parameters<typeof drawActor>[1];
type Sheet = "deck" | "turn" | "gesture" | "stride";
type Pose = [Sheet, number, number, number, number, number, number, number, number];
// 二代独有的护膝、俯冲、攀爬和换手。前四项是画稿裁切框，后四项相对原作脚底锚点。
// 投掷的手指、手中物和衣袖在同一张画里。松手后仅由原作的独立演员负责飞行。
const poses: Record<number, Pose> = {
  0: ["deck", 78, 30, 266, 339, -10, -39, 34, 39],
  2: ["stride", 43, 840, 308, 371, -14, -39, 36, 39],
  3: ["deck", 522, 30, 258, 338, -10, -40, 34, 40],
  4: ["deck", 936, 30, 307, 338, -15, -39, 37, 39],
  5: ["stride", 920, 432, 254, 354, -11, -40, 35, 40],
  6: ["deck", 56, 477, 311, 252, -14, -26, 37, 26],
  7: ["turn", 57, 557, 316, 210, -15, -20, 30, 20],
  8: ["stride", 67, 19, 264, 354, -20, -38, 34, 39],
  9: ["stride", 469, 25, 284, 356, -10, -38, 32, 39],
  11: ["gesture", 49, 32, 301, 362, -14, -39, 36, 39],
  12: ["gesture", 472, 42, 305, 352, -15, -41, 38, 42],
  13: ["gesture", 883, 46, 318, 346, -11, -35, 36, 36],
  15: ["deck", 503, 410, 287, 299, -13, -31, 36, 38],
  16: ["stride", 907, 35, 278, 346, -11, -35, 34, 35],
  17: ["deck", 923, 413, 320, 303, -15, -37, 38, 38],
  18: ["gesture", 43, 501, 316, 253, -16, -26, 38, 26],
  19: ["gesture", 469, 508, 313, 247, -16, -28, 38, 28],
  20: ["gesture", 884, 518, 322, 236, -15, -24, 40, 24],
  21: ["turn", 95, 27, 228, 373, -10, -42, 26, 43],
  24: ["turn", 462, 51, 305, 341, -14, -31, 31, 31],
  27: ["gesture", 135, 806, 150, 413, -10, -48, 19, 49],
  28: ["gesture", 520, 827, 185, 388, -12, -44, 20, 39],
  31: ["turn", 858, 23, 332, 373, -15, -41, 36, 41],
  32: ["stride", 67, 430, 272, 355, -16, -40, 28, 40],
  33: ["stride", 477, 428, 290, 357, -11, -32, 26, 32],
  34: ["turn", 484, 462, 274, 309, -12, -22, 23, 22],
  38: ["turn", 55, 834, 304, 380, -10, -24, 20, 24],
  39: ["deck", 454, 890, 354, 204, -22, -20, 46, 28],
  42: ["deck", 101, 786, 198, 360, -14, -48, 27, 48],
  44: ["deck", 920, 850, 321, 260, -10, -25, 27, 25],
  49: ["stride", 515, 838, 222, 375, -11, -42, 27, 43],
  52: ["stride", 888, 857, 287, 354, -14, -31, 32, 31],
  54: ["turn", 501, 822, 225, 396, -15, -39, 26, 39],
  55: ["gesture", 910, 805, 260, 410, -14, -40, 33, 41],
  56: ["turn", 885, 822, 312, 398, -19, -40, 39, 41],
  57: ["turn", 905, 425, 286, 351, -11, -38, 33, 42],
};

function flash(p: Tailor, x: number, y: number, angle = 0) {
  const c = p.ctx;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  p.shape("M-.5 -.45L3 -.8 6 -2.2 13 0 6 2.2 3 .75 -.5 .4Z",
    p.wash(-2, 2, "#ef1c13", "#ffad28", "#fff479", "#ff570a", "#ed1714"), 0);
  p.shape("M0 0L5.8 -1.15 11.9 0 5.8 1.2Z", "#fffef3", 0);
  p.line("M2 -2.4L1.5 -3.8 M4.5 -3L5.1 -4.2 M2 2.1L1 3.5", "#ffca46", .46);
  c.restore();
}

function compose({ spriteDef: def }: Actor, group: number, sheets: Record<Sheet, HTMLImageElement>) {
  const tile = document.createElement("canvas");
  tile.width = 352;
  tile.height = 336;
  const c = tile.getContext("2d")!;
  c.setTransform(4, 0, 0, 4, 144, 252);
  c.imageSmoothingQuality = "high";
  const parts = def["groupTileIndices"][group];
  const ox = def.groupTileOffsetX[group], oy = def.groupTileOffsetY[group];
  const atlas = def["tileSheet"];
  const paint = (id: number, dx = 0, dy = 0) => {
    const [sheet, sx, sy, sw, sh, x, y, w, h] = poses[id];
    c.drawImage(sheets[sheet], sx, sy, sw, sh, x + dx, y + dy, w, h);
  };

  if (group >= 34 && group <= 37) {
    // 翻滚共用原图第 22 格。每帧的偏移、旋转中心都来自这一格。
    const turn = (parts[0] >>> 12) & 3;
    c.translate(ox[0] + (turn & 1 ? 23 : 26) / 2, oy[0] + (turn & 1 ? 26 : 23) / 2);
    c.rotate(-.06 - turn * Math.PI / 2);
    paint(34, 2, 11.5);
    // 翻滚露出的肩章和帽檐只占几格，补回红色的亮边。
    const p = new Tailor(c, 0);
    p.line("M-6.8 1.7Q-5.8 .65 -3.8 1.6 M.5 10.1Q4.3 9.5 7.9 5.1", "#ec2834", .83);
    p.line("M5.25 -9.25Q5 -8 4.6 -7", "#dc2435", 1);
    return tile;
  }
  if (group === 33) c.translate(.25, -.25);
  if (group === 29 || group === 30) c.scale(-1, 1);
  switch (group) {
    case 1: case 2: case 3: case 4: case 5: {
      // 和原表一样，跑步共用同一件上衣，两次迈步各有自己的膝盖和靴子。
      const dy = group === 1 ? 1 : group & 1 ? -1 : 0;
      c.save();
      c.beginPath();
      c.rect(-36, -15 + dy, 88, 36);
      c.clip();
      paint(group === 1 ? 0 : group);
      c.restore();
      c.save();
      c.beginPath();
      c.rect(-36, -63, 88, 48 + dy);
      c.clip();
      paint(0, 0, dy);
      c.restore();
      break;
    }
    case 10: case 45: paint(0, -1); break;
    case 14: case 46: paint(6, -1); break;
    case 22: case 23: paint(21); break;
    case 25: case 26: paint(24); break;
    case 29: case 30: paint(group - 2, 2.5, group === 30 ? 1 : 0); break;
    case 33: {
      // 原图弧光在刀背前面，沿肩线划到画幅的左缘。
      paint(33);
      new Tailor(c, 0).line("M-9 -31Q-4 -35 4 -30.85", "#e3fdffbc", .5);
      break;
    }
    case 44: {
      paint(44);
      const p = new Tailor(c, 0);
      p.line("M16.1 -10.1L17.25 -11.4M18.2 -12.7L18.6 -13.3", "#ddfbff", .85);
      break;
    }
    case 54:
      // 结算时背对镜头跨步，右靴比着地的左靴高四格。
      c.save();
      c.beginPath();
      c.moveTo(-20, -60);
      c.lineTo(20, -60);
      c.lineTo(20, -13);
      c.lineTo(-1, -13);
      c.lineTo(-1, 0);
      c.lineTo(-20, 0);
      c.clip();
      paint(54);
      c.restore();
      c.save();
      c.beginPath();
      c.rect(-1, -13, 16, 13);
      c.clip();
      c.translate(0, -13);
      c.scale(1, 9 / 13);
      c.translate(0, 13);
      paint(54);
      c.restore();
      break;
    case 40: paint(39, 0, -1); break;
    case 43: case 47: paint(42, 0, 1); break;
    case 48: case 50: paint(21, 1); break;
    case 51: case 53: paint(24, 1); break;
    default: paint(group);
  }
  for (let i = 0; i < parts.length; i++) {
    const cell = parts[i] & 0xfff;
    if (cell === 40 || cell === 41) {
      drawUnit(c, 0, 0, false, false, [parts[i]], [ox[i]], [oy[i]],
        atlas["cellWidth"], atlas.cellHeight, 0, playerArt);
    }
    if (cell === 55) flash(new Tailor(c, 0), 23, 5, Math.PI / 4);
    if (cell === 63) {
      const pen = new Tailor(c, 0);
      if (group === 43) flash(pen, .5, -47, -Math.PI / 2);
      else flash(pen, 22, group === 10 ? -26.35 : -15.65);
    }
  }
  return tile;
}

// 原调色表的第二套制服为海军蓝。只替换布料的橄榄色和皮革，保留红帽、金属及肤色。
function navy(tile: HTMLCanvasElement) {
  const c = tile.getContext("2d")!;
  const image = c.getImageData(0, 0, tile.width, tile.height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (!data[i + 3] || g < 12 || g < b) continue;
    const cloth = Math.min(1, (g - b) / 12, (g * 1.33 - r) / 11);
    if (cloth <= 0) continue;
    data[i] += (g * .75 - r) * cloth;
    data[i + 1] += g * .04 * cloth;
    data[i + 2] += (g * 1.24 + 9 - b) * cloth;
  }
  c.putImageData(image, 0, 0);
}

export async function loadPlayer(): Promise<typeof drawActor> {
  const [deck, turn, gesture, stride] = await Promise.all(
    ["deck", "turn", "gesture", "stride"].map(name => load(`game2-hd/a-${name}.webp`)));
  const sheets = { deck, turn, gesture, stride };
  const cache = new Map<number, HTMLCanvasElement>();
  return (ctx, actor, x, y) => {
    if (actor.typeId !== 0) return false;
    const action = actor.actionCode;
    const id = actor.spriteDef["actionFrameGroups"][action & SEQUENCE_MASK]?.[actor.frameIndex];
    if (id === undefined) return false;
    const key = id + actor.palette * 64;
    let pose = cache.get(key);
    if (!pose) {
      pose = compose(actor, id, sheets);
      if (actor.palette === 1) navy(pose);
      cache.set(key, pose);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(action & MIRROR_FLAG ? -1 : 1, action & FLIP_VERTICAL_BIT ? -1 : 1);
    ctx.drawImage(pose, -36, -63, 88, 84);
    ctx.restore();
    return true;
  };
}
