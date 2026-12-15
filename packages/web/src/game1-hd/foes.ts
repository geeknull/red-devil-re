import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";
import { drawUnit, Tailor, wardrobe, type CellArt } from "../hd/uniform.ts";
import { load } from "../hd/view.ts";
import type { drawActor } from "./actors.ts";
import { held } from "./hand.ts";

type Crop = [number, number, number, number];

// 下标沿用原包的小图编号。姿势、偏移和前后遮挡仍逐帧从原动作表读取。
const common: Record<number, Crop> = {
  0: [79, 31, 293, 312], 23: [529, 43, 284, 300], 1: [932, 110, 380, 211],
  2: [42, 437, 367, 258], 26: [488, 431, 376, 271], 3: [960, 414, 318, 316],
  4: [36, 820, 376, 272], 5: [512, 794, 312, 344],
};
const poses: Record<number, Crop> = {
  6: [33, 55, 346, 217], 18: [440, 92, 351, 142], 8: [893, 27, 247, 273],
  10: [46, 425, 332, 151], 12: [451, 391, 301, 185], 13: [871, 350, 275, 266],
  14: [31, 704, 345, 212], 15: [494, 686, 223, 257], 16: [856, 676, 312, 266],
  25: [72, 1003, 229, 258], 9: [428, 1059, 349, 159], 21: [893, 984, 247, 280],
};
const officer: Record<number, Crop> = {
  10: [76, 29, 212, 289], 11: [440, 29, 215, 288], 0: [781, 37, 277, 284],
  1: [51, 377, 265, 296], 2: [465, 378, 175, 295], 3: [828, 378, 205, 295],
  4: [93, 732, 174, 304], 5: [457, 733, 203, 310], 6: [840, 738, 185, 307],
  7: [33, 1165, 305, 156], 8: [413, 1100, 286, 287], 9: [842, 1100, 177, 283],
  12: [85, 572, 190, 101],
};

// 衣料和头盔使用亮色阶。手持物、腰带与靴面分开处理，暖色皮肤按饱和度保留。
function cloth(id: number, x: number, y: number) {
  switch (id) {
    case 0: return false;
    case 1: return y < .82 && (x > .75 || y < .33 || y > .76);
    case 2: case 3: case 4: case 5: case 26: return y < .67;
    case 6: case 7: return (x > .8 || y > .47 || y > .3 && x > .51) && (y < .73 || y > .87);
    case 8: return (x > .62 || y > .415) && (x > .59 || Math.abs(y + x * .385 - .811) > .072)
      && !(x > .385 && x < .505 && y > .64 && y < .864) && (x < .63 || y < .824);
    case 10: return x < .85 && (x > .54 || Math.abs(y + x * .74 - .65) > .15)
      && !(x > .295 && x < .38 && y > .4 && y < .735);
    case 11: return y < (x < .42 ? .42 : .55 - (x - .42) * .38);
    case 12: return Math.abs(y + x * .5 - .645) > .13 && !(x > .464 && x < .58 && y > .375 && y < .739);
    case 13: return y > .48;
    case 14: return y < .85 && (x < .765 || y < .69) && (x < .24 || y > .71 || Math.abs(y + x * .77 - .868) > .1)
      && !(x > .46 && x < .57 && y > .49 && y < .712);
    case 15: case 16: return y < .83 && (y < .42 || y > .51) && (x < .56 || y > .21);
    case 17: case 18: return x > .8 || y > .62;
    case 19: return x > .5;
    case 21: return y < .87 - .44 * x;
    case 23: return y < .62 || x > .69;
    case 25: return y < .84 && (x < .44 || y > .51 || y < .415) && (x > .79 || Math.abs(y - x * .28 - .04) > .092)
      && !(x > .24 && x < .44 && y > .1 && y < .33);
    default: return true;
  }
}

// 从原作四档制服色补出折痕的暗部与反光，保留画稿里的连续明暗变化。
const ramps = [
  [],
  [0x100e14, 0x774400, 0xbb6600, 0xee8800, 0xffbb00, 0xffedaa],
  [0x100e14, 0x336611, 0x447733, 0x77aa44, 0x99cc66, 0xe2f6b4],
];
// 靴面随原包调色板换成深灰、赭黄、墨绿。抬脚、侧蹲与受击各有自己的鞋口高度。
const boots = [[0x22, 0x33, 0x33], [0x77, 0x44, 0], [0x33, 0x66, 0x11]];
function leather(id: number, x: number, y: number) {
  switch (id) {
    case 2: case 3: case 4: case 5: case 26: return y >= .68;
    case 8: return y > .84 && x > .62 || y > .78 && x > .84;
    case 11: return y > .39 && (x < .42 || y > .51 || x > .81);
    case 14: return x > .76 && y > .69 || x > .22 && x < .49 && y > .82;
    case 15: return y > .865 || x > .74 && y > .81;
    case 16: return x > .26 && x < .54 && y > .855 || x > .835 && y > .69;
    case 19: return x < .49;
    case 25: return x < .43 && y > .804 || y > .858;
    default: return false;
  }
}

function tint(ctx: CanvasRenderingContext2D, id: number, palette: number, helmet: boolean) {
  const ramp = ramps[palette];
  const { width, height } = ctx.canvas;
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const x = i / 4 % width / width, y = Math.floor(i / 4 / width) / height;
    if (!data[i + 3]) continue;
    if (leather(id, x, y)) {
      // 只在皮革中间调叠色，鞋底的墨线、鞋头的高光保留原画。
      const light = (r + 2 * g + b) / 4;
      const weight = .85 * Math.max(0, Math.min(1, (light - 14) / 36, (192 - light) / 94));
      for (let j = 0; j < 3; j++) {
        const tone = Math.max(4, boots[palette][j] + light - 58);
        data[i + j] += weight * (tone - data[i + j]);
      }
      continue;
    }
    const brim = helmet && id === 8 && y < .342 - .25 * x;
    if (!palette || !(brim || cloth(id, x, y))) continue;
    const mix = Math.min(1, Math.max(0, (b - r * .52) / 36), Math.max(0, (g - 18) / 24));
    const tone = (r + 2 * g + b) / 204;
    const n = Math.min(4, Math.floor(tone));
    for (let j = 0; j < 3; j++) {
      const a = ramp[n] >> (16 - 8 * j) & 255, z = ramp[n + 1] >> (16 - 8 * j) & 255;
      data[i + j] += mix * (a + (z - a) * (tone - n) - data[i + j]);
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

// 侦察兵没有叠加 23、21 号头盔。沿原包 13×15 头部的起伏画短发，
// 保留额前和后脑的蓝黑反光。8 号片的头与躯干连在一起，按耳朵和眉骨定位。
function scoutHead(ctx: CanvasRenderingContext2D, sheet: HTMLImageElement, low: boolean, w: number, h: number) {
  ctx.save();
  const face = low ? "M7.9 9.7L8.2 6.8 13 5 18 6 19 8.6H30V31H0V12H7.9Z"
    : "M2 8L3 6 6 4.5 10 5 11 9 10.8 12H13V15H0V8.6Z";
  ctx.clip(new Path2D(face));
  ctx.drawImage(sheet, ...(low ? poses[8] : common[0]), 0, 0, w, h);
  ctx.restore();
  ctx.save();
  if (low) {
    ctx.clip(new Path2D("M0 0H25V6L17 9L14 11H0Z"));
    ctx.transform(.95, -.35, .36, .85, 3.35, 3.02);
  }
  const p = new Tailor(ctx, 0);
  p.shape(
    "M.65 6.1L.9 5 .4 5.4Q.25 3.9 1.9 2.7L1.35 2.8Q2.2 1.65 4.45 1.45L4 1Q5.5 .05 7.5 1.05" +
    "L8.85 1.48 10 1.18 9.72 1.88Q11.6 2.2 12.3 4.5L11.8 4.2Q12.9 6 12.2 8.1" +
    "L12 7.5 11.7 10.4 11.3 10.1 10.3 11.8 10.2 11 9.7 12.2 9.2 11.3Q10.8 7.9 8.4 8.1" +
    "L7.4 9.6 7 9.6 6.4 7.9 5.8 5.9 4.7 6.7 4.9 6.2 2.1 7.6 2.4 6.6 1.1 7.1 1.5 6.1Z",
    p.wash(0, 10, "#10121b", "#1d2532", "#121725", "#090d17", "#15131b"), .65);
  p.shape("M.7 5.6Q2 1.3 7.5 1.3L5.1 2.1Q8.4 1.4 10.1 2.6L8 2.4Q4.7 3.3 .7 5.6",
    p.wash(1, 5.5, "#192130", "#394861", "#233048", "#131725"), 0);
  p.shape("M.9 6Q3.8 3.6 8.8 2.9Q7.3 3.4 6 4.9L7.5 4.5Q5.1 6 1.2 6.3L2.7 5.3Z",
    p.wash(3, 6, "#384862", "#1c2537", "#060912"), 0);
  p.line("M1.4 3.9Q2.3 2.9 3.3 2.7M4.7 2.8L6.3 2.3M10.4 3.2L11.4 4.2", "#596e85", .3);
  p.line("M1.7 4.5L3.9 3.5M5 3.3L6.4 3M9.6 3.3L10 3.9M9.2 4.9L10.8 6.7", "#37455c", .36);
  p.shape("M.7 5.2Q1.4 3.4 5.5 2Q3.5 3.3 .7 5.2M3.6 5Q7 2.6 9.6 3L7.2 3.8 7.8 3.3Z", "#070911aa", 0);
  p.shape("M2.9 6.3L5.3 4.4 4.8 5 7 4Q5 5.7 2.9 6.3M8 2Q11 2.3 11.9 5L10.3 3.3Z", "#42516b8c", 0);
  p.line("M3.7 1.8L6.1 1.4M4.2 4.1L6.8 2.7M7.3 4.3L8.7 3.5M9.1 2Q10.7 2.8 11.8 6M10.5 8.2L10.8 9.3", "#11101c", .29);
  p.shape("M6.8 7.4Q8.4 5.9 10.4 7.7Q9.1 6.7 6.8 7.4M8.4 4.6Q10.8 5.1 11 6.7Z", "#394357b5", 0);
  p.shape("M.9 5.7Q1.9 3.8 4.3 3.2L2.7 4.2 3.3 4Z M4.3 4.2Q5.8 3 7.4 3.1L6.4 3.4 5.5 4.1 5.6 3.8Z", "#8196ab48", 0);
  p.line("M7.2 5Q9.1 4 11.8 8M6.9 6.4Q9.3 5.6 10.9 9.1", "#080d16", .55);
  ctx.restore();
}

// 20、22、27 依次为闪光、抛出时的白弧和受击点。只有白弧中的灰点随制服换色。
const effects = wardrobe((p, id) => {
  if (id === 20) {
    p.shape("M0 3.5L2.6 2.6 .8 1.2 2.3 1.3 2.2 0Q6.6 .1 8.7 3.5Q6.4 7 2.2 7L2.4 5.7 .8 6 2.6 4.4Z",
      p.wash(0, 7, "#ffa104", "#ffec19", "#fff872", "#ffe400", "#fa8700"), 0);
    p.shape("M0 3.5L3.7 3 1.1 1.1 5.3 2.7 8.7 3.5 5.3 4.2 1.1 5.9 3.7 4Z", "#f0ffff", 0);
  } else if (id === 22) {
    p.line("M1.4 9.4Q4.7 3.7 13 .6", p.dye[2], .91);
    p.line("M1.45 9.3Q4.8 3.65 10.7 1.49", "#f7ffff", .81);
    p.line("M.5 11.5L.6 11.25M16 .5H17.5", p.dye[2], .86);
  } else {
    p.shape("M5 2.2L8 2 9 3.3 12 4.2 11.6 6.6 8.7 6.9 7.3 8H5.4L7.6 5.5 5 5 7.4 4Z",
      p.wash(2, 8, "#dc152a", "#ff0423", "#e70419"), 0);
    p.line("M3.3 3.3L3.7 3.7M2.4 5.5H3.7M3.2 7.7L3.6 7.4", "#ff0022", .87);
  }
});

function details(ctx: CanvasRenderingContext2D, id: number, palette: number) {
  if (id === 8) {
    const p = new Tailor(ctx, palette);
    p.line("M.4 18.5L.62 18.7M2.4 21.3L2.6 21.6", p.dye[2], .8);
    p.line("M1.3 19.4L1.7 19.9", "#dbffff", .84);
  } else if (id === 10 || id === 13) {
    // 前摆、上举和松手后的轨迹是同一件道具。
    if (id === 10) {
      ctx.save();
      ctx.clip(new Path2D("M34 12.4L40 12.7V20H32Z"));
      ctx.clearRect(32, 12, 8, 8);
      ctx.restore();
    }
    if (id === 10) held(ctx, 35.65, 15.25, false, true, 1.07);
    else held(ctx, 12.45, 3.3, true, true, 1.08);
  }
}

function parts(uniform: HTMLImageElement, action: HTMLImageElement, coat: HTMLImageElement,
  helmet: boolean, commander: boolean): CellArt {
  const cache = new Map<number, HTMLCanvasElement>();
  return (id, w, h, palette) => {
    if (!commander && (id === 20 || id === 22 || id === 27)) return effects(id, w, h, id === 22 ? palette : 0);
    const key = id + palette * 4096;
    const previous = cache.get(key);
    if (previous) return previous;
    const tile = document.createElement("canvas");
    tile.width = w * 4;
    tile.height = h * 4;
    const ctx = tile.getContext("2d")!;
    ctx.scale(4, 4);
    ctx.imageSmoothingQuality = "high";
    if (commander) {
      ctx.drawImage(coat, ...officer[id], 0, 0, w, h);
    } else if (helmet && (id === 0 || id === 23)) {
      // 上层覆盖头盔与眉眼，下层保留下颌。投掷动作中手臂会穿过这两层之间。
      if (id === 0) {
        ctx.beginPath();
        ctx.rect(0, 11, w, 4);
        ctx.clip();
      }
      ctx.drawImage(uniform, ...common[23], 0, 0, 13, 15);
    } else if (helmet && (id === 8 || id === 21)) {
      // 低头时，原包的头盔相对身体右移 8、上移 1。
      ctx.drawImage(action, ...poses[21], id === 8 ? 0 : -8, id === 8 ? -1 : 0, 30, 32);
    } else if (id === 0 || id === 8) {
      scoutHead(ctx, id === 0 ? uniform : action, id === 8, w, h);
    } else if (id === 15 || id === 16) {
      // 压低前臂露出下颌，保留后方伸出的肩带和两步中原有的靴子落点。
      const source = poses[id];
      const first = id === 15;
      ctx.drawImage(action, ...source, 0, 0, w, h);
      ctx.save();
      ctx.clip(new Path2D(first ? "M0 0H12.3L11.2 6L9.4 8.5H0Z" : "M0 0H16L18 7L10 8.5H0Z"));
      ctx.clearRect(0, 0, w, h);
      ctx.restore();
      ctx.clip(new Path2D(first ? "M0 0H12L12.5 6.5L15.5 10.5L10 13H0Z" : "M0 0H15L15.6 5.3L20.6 8.3L16 12H0Z"));
      ctx.drawImage(action, ...source, 0, first ? 3.25 : 2.25, w, h);
      ctx.globalCompositeOperation = "source-atop";
      const p = new Tailor(ctx, 0);
      p.shape(first ? "M.2 9.1Q2 8 5.7 9V13H.2Z" : "M.2 7.8Q2 6.8 5.6 7.1V12H.2Z",
        p.wash(first ? 8 : 7, first ? 12 : 11, "#b23c1233", "#9c140798", "#480b07cc"), 0);
    } else if (id === 25) {
      // 受击时左脚稍收，右脚仍留在原锚点。
      const [sx, sy, sw, sh] = poses[id];
      const seam = Math.round(sh * 24 / h);
      const leg = Math.round(sw * 12 / w);
      ctx.drawImage(action, sx, sy, sw, seam, 0, 1.5, w, 22.5);
      ctx.drawImage(action, sx, sy + seam, leg, sh - seam, 0, 24, 12, 7.5);
      ctx.drawImage(action, sx + leg, sy + seam, sw - leg, sh - seam, 12, 24, w - 12, h - 24);
    } else if (id === 11) {
      // 抛出前两格的膝盖在同一位置，小腿从膝盖下缘接起。
      ctx.drawImage(uniform, 936, 918, 145, 112, 0, 0, 11, h);
      ctx.drawImage(uniform, 1093, 918, 220, 112, 9.5, 0, 18.5, h);
      // 两处膝盖分别延伸到小腿，布褶在前膝向左折回，在后膝往右下倾斜。
      const p = new Tailor(ctx, palette);
      p.shape("M.85 0H8.5Q7.2 1.1 2.3 2.1ZM10.5 0H20.7L21.7 2.4Q17.2.5 13.4 1.4Z",
        p.wash(0, 2.4, "#6e6960", "#aaa698", "#3e3b3b"), 0);
      p.line("M1.4 1.97L5.1 1.19M13.1 .1L17.9 1.72", "#dfddc6", .31);
    } else if (id === 19) {
      // 蹲姿下露出的一只靴与屈膝的裤脚。
      ctx.drawImage(uniform, 936, 965, 145, 65, 0, 0, 10, h);
      ctx.beginPath();
      ctx.roundRect(10, -.25, 10, h + .25, [0, 0, 1.6, 1.6]);
      ctx.clip();
      ctx.drawImage(action, 978, 269, 73, 31, 10, 0, 10, h);
    } else if (common[id]) {
      const top = id === 1 ? 0 : -.25;
      ctx.drawImage(uniform, ...common[id], 0, top, w, h - top);
    } else if (id === 6 || id === 7 || id === 17 || id === 18) {
      // 原图第 7、17 片后坐时手臂右移一格，腰带和膝盖保持不动。
      // 站姿的整片偏移已由动作表给出，蹲姿的右移则在小图内部。
      const standing = id === 6 || id === 7;
      const [sx, sy, sw, sh] = poses[standing ? 6 : 18];
      // 站姿在原片内压低前臂，露出眉眼，腰带高度不变。
      const top = standing ? 2.5 : 0;
      const split = standing ? 13 : 11;
      if (!standing) {
        // 蹲姿只移动上半身，裤脚接到下一片靴面，膝弯也留在同一处。
        ctx.clip(new Path2D("M0 0H33V13H11Q8.5 12 10.2 10H0Z"));
      }
      const upper = Math.round(sh * split / h);
      const offset = id === 17 ? 1 : 0;
      ctx.drawImage(action, sx, sy, sw, upper, offset, top, w - offset, split - top);
      ctx.drawImage(action, sx, sy + upper, sw, sh - upper, id === 7 ? -1 : 0, split, w - offset, h - split);
    } else {
      const bottom = id === 10 || id === 12 ? .25 : 0;
      ctx.drawImage(action, ...poses[id], 0, 0, w, h + bottom);
    }
    if (!commander && [10, 11, 12, 17, 18, 19].includes(id)) {
      // 原作将两条小腿单列为一片，沿膝弯加一层折痕，收住上下两块布料的明暗差。
      const shade = id === 11 || id === 19 ? ctx.createLinearGradient(0, 0, 0, 2.2) : ctx.createLinearGradient(0, h, 0, h - 1.2);
      shade.addColorStop(0, "#160e12cf");
      shade.addColorStop(1, "#160e1200");
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
    }
    if (!commander) {
      tint(ctx, id, palette, helmet);
      details(ctx, id, palette);
    }
    cache.set(key, tile);
    return tile;
  };
}

export async function loadFoes(): Promise<typeof drawActor> {
  const images = await Promise.all([
    load("game1-hd/a-foe-common.webp"), load("game1-hd/a-foe-poses.webp"), load("game1-hd/a-foe-officer.webp"),
  ]);
  const scout = parts(...images, false, false);
  // 与站姿前臂同步下移，蹲姿仍按原位置绘制。
  const flash = document.createElement("canvas");
  flash.width = 9 * 4;
  flash.height = 7 * 4;
  flash.getContext("2d")!.drawImage(effects(20, 9, 7, 0), 0, 11, 36, 17);
  const standing: CellArt = (id, w, h, palette) => id === 20 ? flash : scout(id, w, h, palette);
  const bomber = parts(...images, true, false);
  const commander = parts(...images, false, true);
  return (ctx, actor, x, y) => {
    const { typeId, frameIndex, currentFrame, spriteDef: def } = actor;
    if (actor.orientation !== 0) return false;
    const art = typeId === ActorType.ReconScoutEnemy ? (frameIndex & SEQUENCE_MASK) === 3 ? standing : scout
      : typeId === ActorType.MeleeBomberEnemy ? bomber
      : typeId === ActorType.ScrollChaserHeavy ? commander : undefined;
    if (!art) return false;
    const group = def["sequencePoseIndices"][frameIndex & SEQUENCE_MASK]?.[currentFrame];
    if (group === undefined) return false;
    const atlas = def["atlas"];
    return drawUnit(ctx, x, y, !!(frameIndex & MIRROR_FLAG), !!(frameIndex & FLIP_VERTICAL_BIT),
      def["poseModuleFrames"][group], def.poseModuleOffsetX[group], def.poseModuleOffsetY[group],
      atlas.widths, atlas.heights, art === commander ? 0 : actor.drawParam, art);
  };
}
