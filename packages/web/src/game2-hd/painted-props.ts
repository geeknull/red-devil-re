import { FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game2/src/constants.ts";
import { drawUnit, wardrobe, type CellArt, type Tailor } from "../hd/uniform.ts";
import { load } from "../hd/view.ts";
import { airborne } from "../game1-hd/hand.ts";
import type { drawActor } from "./actors.ts";
import { bulkhead, sky } from "./bulkhead.ts";
import { machinery, consoleArt } from "./machines.ts";
import { fleet } from "./fleet.ts";
import { drawLabel } from "./story.ts";

// 两代共用同一套补给画稿，二代箱盖是单独的前景，露出的木箱仍按 14×12 画。
function provision(sheet: HTMLImageElement): CellArt {
  return wardrobe((p, id) => {
    const c = p.ctx;
    c.imageSmoothingQuality = "high";
    switch (id) {
      case 103: c.drawImage(sheet, 68, 169, 287, 179, 0, 0, 14, 12); break;
      case 56: c.drawImage(sheet, 54, 44, 309, 231, 0, 0, 17, 13); break;
      case 117: c.drawImage(sheet, 475, 58, 292, 143, 0, 0, 16, 8); break;
      case 102: c.drawImage(sheet, 55, 461, 301, 260, 0, 0, 15, 14); break;
      default: throw new Error("未绘制的补给图块 " + id);
    }
    if (p.palette) {
      // 第二套配色将金黄改作蓝色、灰色改作棕色，保留木纹、白边和红十字。
      const image = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
      const data = image.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if (r > b * 1.6 && g > r * .37 && r > 35) {
          data[i] = r * .53;
          data[i + 1] = g * .83 + r * .15;
          data[i + 2] = r;
        } else if (r < 170 && b >= r * .85) {
          data[i] = b * 1.36;
          data[i + 1] = g * .83;
          data[i + 2] = b * .42;
        }
      }
      c.putImageData(image, 0, 0);
    }
  });
}

function fire(sheet: HTMLImageElement): CellArt {
  const regions = [[37, 828, 331, 293], [434, 836, 341, 272], [889, 807, 304, 334]];
  return wardrobe((p, id) => {
    const c = p.ctx;
    c.imageSmoothingQuality = "high";
    if (id < 3) {
      const [x, y, w, h] = regions[id];
      c.drawImage(sheet, x, y, w, h, 0, 0, c.canvas.width / 4, c.canvas.height / 4);
      return;
    }
    // 第四帧只剩分散的余烬和烟，形状与前三帧不同。
    for (const [x, y, r] of [[8, 15, 6], [18, 10, 9], [24, 19, 7], [14, 23, 9], [21, 30, 5]]) {
      for (let i = 0; i < 27; i++) {
        const t = i * 2.4, size = r * (.13 + (i % 4) * .069);
        const radius = r * (.56 + i % 7 * .08);
        const u = x + Math.cos(t) * radius, v = y + Math.sin(t) * radius;
        const g = c.createRadialGradient(u, v, 0, u, v, size);
        g.addColorStop(0, i % 2 ? "#c5c4bea7" : "#635555c5");
        g.addColorStop(.64, "#80797385");
        g.addColorStop(1, "#8e878400");
        p.box(u - size, v - size, 2 * size, 2 * size, g);
      }
      const size = y === 10 || y === 15 ? 5 : r * 1.2;
      c.drawImage(sheet, 434, 836, 341, 272, x - size / 2, y - size / 2, size, size);
    }
  });
}

const indicator = wardrobe((p, id) => {
  const w = p.ctx.canvas.width / 4, h = p.ctx.canvas.height / 4;
  const colors = id === 115 ? ["#fff", p.palette ? "#fffedb" : "#fffeda", p.palette ? "#ecaa17" : "#ecaa16"] :
    id === 116 ? [p.palette ? "#99bcfc" : "#ffd241", "#fb5b1d", "#b40c10"] :
      ["#ff803e", "#e6270b", p.palette ? "#062b75" : "#910b03"];
  p.shape(`M.5 ${h - .5}L${w/2} .55 ${w - .5} ${h - .5} ${w/2} ${h * .64}Z`, p.wash(0, h, ...colors), .98);
  p.line(`M3 ${h - 3}L${w/2} 1.3`, "#fff5c998", .5);
});

function glints(p: Tailor, id: number) {
  const c = p.ctx, w = c.canvas.width / 4, h = c.canvas.height / 4;
  c.translate(w / 2, h / 2);
  const bright = p.palette ? "#96b9fe" : "#ffbc27";
  if (id === 65 || id === 91) {
    p.shape(id === 65 ? "M0 -2L.55 -.5 2 0 .5 .6 0 2 -.55 .55 -2 0 -.55 -.55Z" :
      "M-1.65 -1.8Q.3 -1.2 1.8 1.8Q-1.3 .7 -1.65 -1.8Z", p.wash(-2, 2, p.palette ? "#a3c4ff" : "#ffc131", "#fff", bright), 0);
    return;
  }
  if (id === 101) {
    // 原图是四对分离的亮斑，中间留空，斜向四道更长。
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      const reach = i % 2 ? 5.9 : 8.5;
      p.shape(`M-.65 -2L-.37 ${1 - reach} .35 ${-reach} .56 -3Z`,
        p.wash(-reach, -2, "#fffceb", "#ffffff", bright), 0);
      p.line("M.18 -1.4L.32 -1", "#fff6b0", .64);
    }
    return;
  }
  for (let i = 0; i < 10; i++) {
    c.rotate(Math.PI / 5);
    const reach = i % 2 ? h * .35 : h * .5;
    p.shape(`M-1.75 0L0 ${-reach} 1.75 0Z`,
      p.wash(-reach, 0, bright, "#fffab9", "#fff"), 0);
  }
}

const bits = wardrobe((p, id) => {
  const c = p.ctx, w = c.canvas.width / 4, h = c.canvas.height / 4;
  if (id === 50 || id === 85) {
    if (id === 85) {
      c.translate(4, 4);
      c.rotate(Math.PI / 4);
      c.translate(-4.5, -3.5);
    }
    p.shape("M0 3.5L6 .7 9 3.4 6.4 6.2Z", p.wash(0, 7, "#ff1725", p.palette ? "#96b9fe" : "#ff9c15", "#ff092b"), 0);
    p.shape("M3.1 3.4L6 2.5 6.6 1 7.3 2.7 9 3.45 7 4.5 6.4 5.8 5.4 4.5Z", "#ffffcf", 0);
  } else if (id === 86) {
    c.translate(5.25, 5.25);
    c.scale(.91, .91);
    airborne(c, .36);
    if (p.palette) {
      c.globalCompositeOperation = "source-atop";
      p.box(-7, -7, 14, 14, "#dc4e089c");
    }
  } else if (id >= 94 && id <= 99) {
    c.scale(w / 6, h / 8);
    const shapes = ["M1 0Q9 6 4 8Q0 7 1 0", "M1 .4L3 4 6 5 5 8 1 7Z",
      "M1 .25Q4 1 3.7 2.8L.4 2.3ZM.6 3.6Q4 4 5.9 7.6Q.6 7.5 .6 3.6Z", "M0 7L2.6 .25 6 6 3 5Z",
      "M1 .5L5 1.3 6 6 3.3 8 0 4Z", "M1 6L5 0Q6 7 1 7Z"];
    p.shape(shapes[id - 94], p.wash(0, 8, "#ff432d", "#ff082b", "#bb021c"), 0);
  } else if (id === 104 || id === 105) {
    c.translate(w / 2, h / 2);
    if (id === 104) c.rotate(Math.PI / 4);
    p.shape("M-4.9 0Q-4 -3.4 -.5 -3.5Q3 -3.5 5 0Q3 3.5 -.2 3.4Q-4 3.2 -4.9 0Z",
      p.wash(-3, 3, "#74929b", "#ebf8ee", p.palette ? "#97b8b2" : "#9ba9aa", p.palette ? "#7c2405" : "#40505b"));
    p.line("M0 -2.8V2.9", "#e70e21", 1.35);
    p.line("M-2.5 -1.6L1 -1.9", "#fff", .5);
  } else if ([65, 91, 100, 101].includes(id)) glints(p, id);
  else throw new Error("未绘制的效果图块 " + id);
});

const labels = wardrobe((p, id) => {
  if (!drawLabel(p.ctx, id)) throw new Error("未绘制的标记 " + id);
});

export async function loadProps(): Promise<typeof drawActor> {
  const sheet = await load("game1-hd/a-supply.webp");
  const art: Record<number, CellArt> = {
    7: provision(sheet), 8: indicator, 9: fleet, 10: bits, 11: machinery, 12: fire(sheet),
    13: bulkhead, 14: sky, 15: sky, 16: machinery, 17: bulkhead, 18: fleet, 19: fleet,
    20: fleet, 21: consoleArt, 22: labels,
  };
  return (ctx, { spriteDef: def, typeId, actionCode, frameIndex, palette }, x, y) => {
    const paint = art[typeId];
    if (!paint) return false;
    const group = def["actionFrameGroups"][actionCode & SEQUENCE_MASK]?.[frameIndex];
    if (group === undefined) return false;
    const atlas = def["tileSheet"];
    return drawUnit(ctx, x, y, !!(actionCode & MIRROR_FLAG), !!(actionCode & FLIP_VERTICAL_BIT),
      def["groupTileIndices"][group], def.groupTileOffsetX[group], def.groupTileOffsetY[group],
      atlas["cellWidth"], atlas.cellHeight, palette, paint);
  };
}
