import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game2/src/constants.ts";
import { drawUnit, type CellArt, type Tailor, wardrobe } from "../hd/uniform.ts";
import { load } from "../hd/view.ts";
import { held } from "../game1-hd/hand.ts";
import type { drawActor } from "./actors.ts";

type Crop = [sheet: "extras" | "arms" | "faces" | "pants", x: number, y: number, w: number, h: number];

// 五类士兵共用 actorPng.bin[0]。保留原图号，图集按角色部位存储。
const sources: Record<number, Crop> = {
  0: ["arms", 65, 29, 258, 290],
  1: ["pants", 44, 64, 294, 209],
  2: ["pants", 456, 83, 262, 177],
  3: ["pants", 805, 41, 295, 266],
  4: ["pants", 1238, 30, 192, 286],
  5: ["pants", 85, 370, 208, 293],
  8: ["pants", 426, 426, 296, 183],
  10: ["arms", 801, 100, 309, 186],
  12: ["arms", 1222, 34, 232, 287],
  13: ["arms", 87, 380, 218, 275],
  17: ["pants", 801, 467, 297, 98],
  21: ["arms", 421, 444, 299, 183],
  23: ["arms", 803, 415, 305, 204],
  29: ["pants", 1191, 372, 295, 287],
  32: ["pants", 88, 730, 211, 270],
  33: ["faces", 29, 58, 361, 275],
  34: ["extras", 921, 115, 332, 220],
  37: ["extras", 137, 426, 151, 323],
  42: ["extras", 77, 900, 297, 179],
  58: ["arms", 442, 32, 263, 287],
  61: ["arms", 1188, 393, 290, 258],
  64: ["faces", 483, 80, 370, 268],
  68: ["faces", 482, 835, 346, 263],
  69: ["arms", 45, 742, 295, 247],
  70: ["arms", 1277, 721, 119, 280],
  73: ["extras", 470, 892, 330, 150],
  74: ["faces", 927, 805, 343, 305],
  76: ["arms", 432, 723, 271, 275],
  79: ["faces", 962, 51, 297, 297],
  80: ["faces", 82, 433, 286, 299],
  81: ["extras", 520, 452, 259, 307],
  83: ["pants", 426, 774, 293, 176],
  84: ["arms", 833, 731, 236, 265],
  87: ["extras", 921, 865, 319, 209],
  88: ["faces", 532, 429, 247, 308],
  89: ["faces", 972, 440, 262, 302],
  90: ["extras", 974, 437, 248, 318],
  92: ["extras", 57, 121, 334, 178],
  93: ["extras", 491, 90, 335, 220],
  106: ["pants", 805, 741, 296, 239],
  108: ["pants", 1180, 761, 306, 200],
};

// 画稿的衣料为蓝灰色，原包另一套衣料为橄榄绿。用材质亮度调色，保留原有皱褶，
// 只在布料和皮革上换色，白色头巾、护膝、红袖标和肤色保持独立。
function color(p: Tailor, id: number) {
  const c = p.ctx, w = c.canvas.width, h = c.canvas.height;
  const pixels = c.getImageData(0, 0, w, h);
  const d = pixels.data;
  const blue = p.palette === 4;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const x = (i >> 2) % w / w, y = Math.floor((i >> 2) / w) / h;
    const light = (r + 2 * g + b) / 4;
    if (id === 88 || id === 89 || id === 90) continue;
    if (id === 33 || id === 37 || id === 64) {
      if (!blue && b > r + 12 && y < .78) {
        d[i] = light * 1.57;
        d[i + 1] = light * .92;
        d[i + 2] = light * .28;
      }
      continue;
    }
    const helmet = id >= 79 && id <= 81;
    if (helmet && !blue && y < .4 && r > b + 22) {
      d[i] = light;
      d[i + 1] = light * 1.21;
      d[i + 2] = light * .48;
      continue;
    }
    if (b >= r + 3 && g >= r && b >= g) {
      const k = Math.min(1, (b - r) / 8, Math.max(0, (light - 9) / 17));
      const highlight = Math.max(0, (light - 161) / 95);
      const shadow = 1 - highlight;
      const tint = blue ? [.67, .99, 1.28] : [1.05, 1.12, .33];
      for (let channel = 0; channel < 3; channel++) {
        const tone = light * (highlight + shadow * tint[channel]);
        d[i + channel] += (tone - d[i + channel]) * k;
      }
    } else if (!blue && r > g + 9 && g > b && (sources[id]?.[0] === "pants" ||
        id === 92 || id === 93 || id === 34 && y > .59 && x < .2 || id === 73 ||
        id === 0 || id === 58 || id === 69 || id === 10 && x > .85 || id === 13 && y > .77 ||
        (id === 23 || id === 61) && y > .7 && x < .4)) {
      d[i] = light * .52;
      d[i + 1] = light * .57;
      d[i + 2] = light * .53;
    }
  }
  c.putImageData(pixels, 0, 0);
}

// 原作的手指和道具分处几块小图。按图层分别收指，换动作时不能留下上一帧的手。
function fingers(p: Tailor, x: number, y: number, scale = 1, turn = 0) {
  const c = p.ctx;
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(scale, scale);
  for (const [dx, dy] of [[0, 0], [1.02, -.35], [2, -.34], [2.93, .05]]) {
    c.save();
    c.translate(dx, dy);
    p.shape("M0 .9Q-.05-.16 .68 0Q1.25.14 1.18 1.2L1.23 1.98Q.85 2.78 .2 2.35Z",
      p.wash(0, 2.6, "#c57548", "#ffce8f", "#d68244", "#652916"), .25);
    p.line("M.37 .7L.59 .43", "#ffdfaa", .2);
    c.restore();
  }
  c.restore();
}

function detail(p: Tailor, id: number) {
  const c = p.ctx;
  const blue = p.palette === 4;
  const leather = blue ? "#984520" : "#303129";
  switch (id) {
    case 31:
      p.shape("M0 6L2.8 4.4H9V7.5H5L1.3 11.7H0Z",
        p.wash(4.4, 11, "#a7a4a0", "#44352c", leather, "#17151a"), .56);
      p.line("M.7 6.45L3 4.9H9M1.1 9.5L3.9 6.9H8", "#e6c89e", .35);
      p.line("M0 6.9L3 5.55H9M1 10.5L3.6 7.8M5.3 6V7", "#1c1719", .52);
      p.belt(0, 12.5, 9);
      return;
    case 53: case 54: {
      const up = id === 53;
      c.save();
      c.scale(-1, 1);
      held(c, up ? -4.35 : -4, up ? 4.25 : 4, up, true, up ? 1.12 : 1.04);
      c.restore();
      color(p, id);
      return;
    }
    case 63:
      // 横向和上下的短闪光用同一张小图旋转，保留上下两点独立火星。
      c.translate(0, .35);
      p.shape("M0 5.5L7.1 4.65 9.1 3 12 3 14 4.6 19 5.5 14 6.25 11.8 7.95 9 7.95 7.3 6.1Z",
        p.wash(3, 8, "#ff4c26", "#ffe89d", "#fffaad", "#ff5123"), 0);
      p.line("M9.4 3L11.9 3 14 4.65 18.7 5.5 14 6.25 11.8 7.8", "#ff3731", .62);
      p.shape("M1 5.55L10.9 4.2 14.7 5.5 10.7 6.8Z", "#fffeed", 0);
      for (const sign of [1, -1]) {
        c.save();
        c.translate(5.45, 5.5);
        c.scale(1, sign);
        p.line("M0-5.1L.3-3", "#ff2932", .77);
        p.line("M.1-4.3L.24-2.7", "#ffffe4", .63);
        c.restore();
      }
      return;
    case 72:
      p.shape("M.4 .4H12.6L12.3 7.6H.8Z", p.wash(0, 8, "#241912", leather, "#130e0d"), .52);
      for (let i = 0; i < 6; i++) {
        c.save();
        c.translate(1.45 + 2 * i, .9);
        const copper = c.createLinearGradient(-.85, 0, .85, 0);
        ["#37180e", "#ffc782", "#d9652c", "#993713", "#411707"].forEach((t, i) => copper.addColorStop(i / 4, t));
        p.shape("M-.8 0Q0-.68 .8 0V5.8Q0 6.6-.8 5.8Z", copper, .32);
        p.line("M-.45 .14H.4M-.5 5.4H0", "#ffc781", .28);
        c.restore();
      }
      p.box(.6, 4.05, 11.8, 1.36, p.wash(4, 5, "#5a3426", "#100d0a", "#26160e"));
      return;
    case 78:
      p.shape("M0 .8L3 .6 3.6 4 2.7 6.4 .2 8.2Z", p.wash(1, 7, "#5a3125", leather, "#210f0c"), .49);
      fingers(p, .25, 3, .86, .12);
      return;
    case 82:
      p.box(.22, .65, 2.66, 25, "#14100c");
      p.box(.6, 1, 1.88, 24, p.wash(1, 26, leather, "#33221f", leather, "#43291b"));
      for (const [a, b] of [[4, 9], [17, 25]]) {
        p.box(.57, a, 1.97, b - a, p.wash(a, b, "#78868b", "#e0d9d0", "#585556"));
        p.line("M2.12 " + a + "V" + b, "#262127", .46);
      }
      fingers(p, .1, 8.2, .72, .21);
      return;
    default: throw new Error("未绘制的二代士兵小图 " + id);
  }
}

export async function loadTroops(): Promise<typeof drawActor> {
  const [arms, faces, pants, extras] = await Promise.all([
    load("game2-hd/a-foe-arms.webp"), load("game2-hd/a-foe-faces.webp"),
    load("game2-hd/a-foe-pants.webp"), load("game2-hd/a-foe-extras.webp"),
  ]);
  const sheets = { arms, faces, pants, extras };
  const officer = wardrobe(p => {
    p.ctx.imageSmoothingQuality = "high";
    p.ctx.drawImage(faces, 116, 770, 185, 387, 0, 0, 19, 42);
  });
  const troops = wardrobe((p, id) => {
    const c = p.ctx;
    const w = c.canvas.width / 4, h = c.canvas.height / 4;
    c.imageSmoothingQuality = "high";
    // 抬手的两侧袖口分属不同图号，仍按原图框各自缩放。
    const source = sources[id === 71 ? 70 : id];
    if (!source) return detail(p, id);
    if (id === 71) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    const [sheet, x, y, sw, sh] = source;
    if (id === 74) {
      // 74 包含胸前弯曲的手臂和身体远侧垂下的手。蒙面哨兵还会在背心上方
      // 另盖 87。底片用同一只手的同一个位置，避免手腕在背心下方露出两次。
      c.save();
      c.clip(new Path2D("M0 0H17V9H10L7.3 10 6.5 7 4 6.5 1.2 8H0Z"));
      c.drawImage(faces, x, y, sw, sh, 0, 0, 15, 15);
      c.restore();
      p.shape("M11.7 7L14.2 7.4 16.5 10 15 12 12 10Z",
        p.wash(7, 12, "#8a381d", "#ed9e61", "#733119"), .47);
      fingers(p, 13.1, 9, .89, .4);
      c.drawImage(extras, 921, 865, 319, 209, -1, 6, 12, 8);
      color(p, id);
      return;
    }
    if (id === 33 || id === 64 || id === 79 || id === 80) {
      // 只保留嘴角以内的轮廓。
      const [lip, edge] = id === 33 ? [.945, .75] : id === 64 ? [.85, .785] :
        id === 80 ? [.71, .81] : [.805, .78];
      c.beginPath();
      c.rect(0, 0, w, edge * h);
      c.rect(0, edge * h, lip * w, h - edge * h);
      c.clip();
    }
    const top = id === 10 ? 1.5 : id === 34 ? 1.35 : 0;
    c.drawImage(sheets[sheet], x, y, sw, sh, 0, top, w, h - top);
    color(p, id);
    if (id === 61) fingers(p, 18, 12, .89, -.37);
    if (id === 84) fingers(p, 12.1, 15.2, .84);
    if (id === 73) {
      p.line("M19.6 5L20.6 3.85M21.4 2.55L21.8 2", "#eee8dd", .76);
      fingers(p, 5.9, 5, .86, .28);
    }
  });
  // 原包将低头的头巾旋转后用于仰视，在同一裁片内给眼睛留出空间。
  const headUp = wardrobe(p => {
    p.ctx.drawImage(troops(64, 15, 12, p.palette), 0, -.7, 15, 10.4);
  });
  const raised: CellArt = (id, w, h, palette) => (id === 64 ? headUp : troops)(id, w, h, palette);
  return (ctx, actor, x, y) => {
    const { typeId, spriteDef, actionCode, frameIndex } = actor;
    if (typeId < ActorType.RiflemanGrunt || typeId > ActorType.NavalOfficerNpc) return false;
    const group = spriteDef["actionFrameGroups"][actionCode & SEQUENCE_MASK]?.[frameIndex];
    if (group === undefined) return false;
    const sheet = spriteDef["tileSheet"];
    const naval = typeId === ActorType.NavalOfficerNpc;
    const tiles = spriteDef["groupTileIndices"][group];
    const art = typeId === ActorType.RiflemanGrunt && tiles.includes(0x1000 | 64) ? raised : troops;
    return drawUnit(ctx, x, y, !!(actionCode & MIRROR_FLAG), !!(actionCode & FLIP_VERTICAL_BIT),
      tiles, spriteDef.groupTileOffsetX[group], spriteDef.groupTileOffsetY[group],
      sheet["cellWidth"], sheet.cellHeight, naval ? 0 : actor.palette + 3, naval ? officer : art);
  };
}
