import { refine4x } from "../hd/refine.ts";

type Context = CanvasRenderingContext2D;
function box(c: Context, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function bevel(c: Context, x: number, y: number, w: number, h: number, vertical = false) {
  const profile = c.createLinearGradient(x, y, x + (vertical ? w : 0), y + (vertical ? 0 : h));
  profile.addColorStop(0, "#132639");
  profile.addColorStop(.16, "#83adc6");
  profile.addColorStop(.31, "#e5f3fa");
  profile.addColorStop(.5, "#698599");
  profile.addColorStop(.77, "#395064");
  profile.addColorStop(1, "#0a1824");
  c.fillStyle = profile;
  c.fillRect(x, y, w, h);
}

function stud(c: Context, x: number, y: number) {
  box(c, "#0c1b2a", x - 1.25, y - 1, 2.5, 2.25);
  box(c, "#253a4d", x - 1, y - 1.25, 2, 2.25);
  box(c, "#92abc2", x - 1, y - 1, 1.75, 1.5);
  box(c, "#e1ebf6", x - .75, y - 1, 1.25, .5);
  box(c, "#5d778e", x - .75, y, 1.75, .75);
  box(c, "#293d57", x - .5, y - .5, 1, .5);
}

// 甲板的两套原始明暗坡道分别占 48 和 24 行。钢面向前缘逐渐接光，
// 压花纹路沿视线缩短，最前一排仍落在原包的白色防滑带上。
function deck(c: Context, id: number, x: number, y: number) {
  const short = id === 25 || id === 35;
  const start = id === 60 ? 40 : short ? (id - 25) * .8 : (id - 10) * .8;
  const height = short ? 24 : 48;
  const g = c.createLinearGradient(x, y - start, x, y - start + height);
  g.addColorStop(0, "#172335");
  g.addColorStop(.04, "#39445a");
  g.addColorStop(.72, "#8b9bb3");
  g.addColorStop(.94, "#bfccde");
  g.addColorStop(1, "#e9f0fa");
  c.fillStyle = g;
  c.fillRect(x, y, 8, 8);
  for (let row = 0; row < 8; row += 2) {
    for (let col = 0; col < 8; col += 2) {
      const left = x + col + .25;
      const top = y + row + .5;
      const slope = (col + row) % 4 ? 1 : -1;
      for (let i = 0; i < 4; i++) {
        const line = top + (slope === 1 ? i : 3 - i) * .25;
        const shade = start + row >= height - 4 ? "#f8ffff" : "#f1f8ff34";
        box(c, "#212e4331", left + i * .25, line + .5, .75, .25);
        box(c, shade, left + i * .25, line, .75, .25);
      }
    }
  }
}

function rung(c: Context, x: number, y: number, outdoor: boolean, bottom: boolean) {
  if (outdoor) {
    box(c, "#111d2e", x, y, 16, bottom ? 5 : 8);
    box(c, "#425267", x + 1.5, y + 1, 13, bottom ? 4 : 7);
    bevel(c, x + .5, y, 1.5, bottom ? 5 : 8, true);
    bevel(c, x + 14, y, 1.5, bottom ? 5 : 8, true);
    if (!bottom) {
      bevel(c, x + 1.5, y + 5.25, 13, 2.5);
      for (let i = 4; i < 12; i++) box(c, "#1c314c88", x + i, y + 6, .25, 1.25);
    }
  } else {
    box(c, "#031620", x + 1, y, 14, 6);
    box(c, "#0a2731", x + 3, y, 10, 3);
    bevel(c, x + 2, y, 2, 4, true);
    bevel(c, x + 12, y, 2, 4, true);
    bevel(c, x + 2, y + 2.5, 12, 2.5);
  }
}

function lifering(c: Context, x: number, y: number) {
  // 原包救生圈占 3×3 格，外沿的暗轮廓随圆弧收边。
  c.save();
  c.translate(x + 11, y + 14);
  c.lineWidth = 7;
  c.strokeStyle = "#171e2b";
  c.beginPath();
  c.arc(0, .5, 7, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 8; i++) {
    const start = (i - .5) * Math.PI / 4;
    const light = i % 2 === 1;
    const grad = c.createRadialGradient(0, 0, 4, 0, 0, 10);
    grad.addColorStop(0, light ? "#b57853" : "#9e251c");
    grad.addColorStop(.35, light ? "#ffedc2" : "#ed422d");
    grad.addColorStop(.65, light ? "#fffcdf" : "#ff6b49");
    grad.addColorStop(1, light ? "#b88669" : "#a22e28");
    c.lineWidth = 5.5;
    c.strokeStyle = grad;
    c.beginPath();
    c.arc(0, 0, 7, start - .02, start + Math.PI / 4 + .02);
    c.stroke();
  }
  c.restore();
}

function outside(c: Context, id: number, next: number, x: number, y: number) {
  if ([10, 20, 30, 40, 50, 60, 25, 35].includes(id)) deck(c, id, x, y);
  // 箱盖上方原本就是同一排甲板。另一组三格箱盖 196–198 的背后是海，必须留空。
  if (id >= 193 && id <= 195) {
    c.save();
    c.beginPath();
    c.rect(x, y, 8, 5);
    c.clip();
    deck(c, 30, x, y);
    c.restore();
  }
  if (id >= 5 && id <= 7 || id >= 15 && id <= 17) {
    const top = id < 10;
    const post = x + (id % 10 === 5 ? 0 : id % 10 === 7 ? 6 : 3);
    bevel(c, post, y + (top ? 1 : 0), 2, top ? 7 : 4, true);
    if (top) bevel(c, x, y + 1, 8, 2);
    else {
      bevel(c, x, y + 3, 8, 1.25);
      box(c, "#0f2436", x, y + 4.25, 8, 3.75);
      box(c, "#31425b", x, y + 5, 8, 1.75);
    }
  }
  if (id === 47 && next === 83) rung(c, x, y, true, false);
  if (id === 102 && next === 103) rung(c, x, y, true, true);
  if (id === 37 && next === 73) {
    box(c, "#102235", x + 1, y + 5, 14, 3);
    bevel(c, x + 1, y + 5.25, 14, 2.25);
    bevel(c, x + .5, y + 6, 1.5, 2, true);
    bevel(c, x + 14, y + 6, 1.5, 2, true);
  }
  if (id === 223 && next === 224) lifering(c, x, y);
  if (id === 180) {
    box(c, "#223346", x, y, 8, 8);
    box(c, "#9cb1c8", x, y, 8, .5);
    box(c, "#0e1723", x, y + 7, 8, 1);
    for (let line = 0; line < 24; line++) {
      const col = (line * .25 + 1.5) % 8;
      const color = line < 3 ? "#fff5b0" : line > 19 ? "#ad7226" : "#f2bf3e";
      box(c, color, x + col, y + .75 + .25 * line, Math.min(4, 8 - col), .25);
      if (col > 4) box(c, color, x, y + .75 + .25 * line, col - 4, .25);
    }
  }
  if (id === 210 && next === 211) {
    box(c, "#201e2a", x + 2, y + 2.75, 10, 3.25);
    box(c, "#ae211e", x + 2.75, y + 3, 8.5, 2.25);
    box(c, "#fb4a2a", x + 3, y + 3.5, 8, 1.25);
    box(c, "#ffbe83", x + 3.5, y + 3.5, 6, .5);
  }
  if (id === 204) {
    // 两根黄铜箍与箱体暗棱逐一对齐。
    box(c, "#f1a73d", x + 2, y, .75, 3);
    box(c, "#fede72", x + 2, y, .25, 2);
    bevel(c, x + 3, y + 5, 2, 11, true);
  }
  if (id === 236 && next === 237) {
    for (let i = 0; i < 4; i++) bevel(c, x + 3, y + i * 2, 10, 1.75);
  }
  if (id === 104 || id === 52 || id === 57) stud(c, x + 3.5, y + 3.5);
  if (id === 100 || id === 216) stud(c, x + 4.5, y + 4);
  if (id === 248 || id === 249) {
    box(c, "#602e21", x, y + 5, 8, 3);
    box(c, "#c26924", x, y + 5.25, 8, 2.25);
    box(c, "#f0a644", x, y + 5.5, 8, .75);
    box(c, "#ffda8d", x, y + 5.75, 8, .25);
  }
}

function inside(c: Context, id: number, next: number, x: number, y: number) {
  if (id === 78 && next === 79) rung(c, x, y, false, false);
  if (id === 167 && next === 168) {
    box(c, "#061622", x + .75, y, 14.5, 8);
    for (let row = 0; row < 3; row++) {
      box(c, "#0c3548", x + 2, y + 1 + 2.25 * row, 12, 1.5);
      box(c, "#26647a", x + 2, y + 1 + 2.25 * row, 12, .5);
    }
  }
  if (id === 116 && next === 169) {
    // 只有带下半格的通风板有红色标记。
    box(c, "#061622", x + 1, y, 14, 8);
    for (let i = 0; i < 20; i++) {
      const v = y + 1 + i * .2;
      for (const u of [x + 3 + i * .25, x + 12.5 - i * .25]) {
        box(c, "#791f22", u, v, .5, 2.75);
        box(c, "#ce3826", u, v, .5, 1.75);
        box(c, "#ff7244", u, v, .5, .5);
      }
    }
  }
  if (id === 50 || id === 53) stud(c, x + 4.5, y + 4.5);
  if (id === 80 || id === 83) stud(c, x + 4.5, y + 5.5);
  if (id === 76 || id === 98) stud(c, x + 3.5, y + 4);
  if (id === 34 && next === 35) {
    const paint = c.createLinearGradient(x, y + 2, x, y + 12);
    paint.addColorStop(0, "#466e98");
    paint.addColorStop(.2, "#447fa9");
    paint.addColorStop(.4, "#3975a2");
    paint.addColorStop(1, "#245688");
    c.fillStyle = paint;
    c.fillRect(x + 2.5, y + 2.5, 10.5, 8.5);
    box(c, "#80accd", x + 2.5, y + 2.5, 10.5, .5);
    for (const u of [3.75, 11.5]) for (const v of [4, 9.5]) stud(c, x + u, y + v);
  }
  if (id === 120) {
    for (const dx of [1, 4]) bevel(c, x + dx, y + 2, 2, 6, true);
  }
  if (id === 122) {
    for (const dx of [1, 4]) bevel(c, x + dx, y, 2, 5, true);
  }
  if (id === 123 || id === 138) {
    bevel(c, x + 2.5, y, 3, 5, true);
    for (let j = 0; j < 2; j++) bevel(c, x + 1.5, y + j * 2 + 1, 5, 1.5);
  }
  if (id === 93) {
    box(c, "#a99010", x, y + 1, 8, 2);
    box(c, "#fff198", x, y + 1.75, 8, .75);
    box(c, "#d1fdc2", x, y + 4, 8, 1);
  }
  if (id === 37 && next === 38) {
    box(c, "#061420", x + 2, y + 2, 12, 5);
    box(c, "#2b7043", x + 2.5, y + 2.75, 11, 3.5);
    box(c, "#8eff71", x + 3.5, y + 4, 9, 1);
  }
}

// 用原图的亮暗层次识别钢板斜面和接缝，随材质分别绘制磨砂、拉丝和边缘反光。
// 不使用屏幕坐标或游戏随机数。部件边界和外轮廓仍由原组合块给出。
function metal(c: Context, outdoor: boolean) {
  const native = c.getImageData(0, 0, 32, 32);
  const pixels = c.createImageData(128, 128);
  refine4x(new Uint32Array(native.data.buffer), 32, 32, new Uint32Array(pixels.data.buffer));
  const rgba = pixels.data;
  const values = new Uint8Array(128 * 128);
  for (let i = 0; i < values.length; i++) values[i] = rgba[i * 4 + 1];
  for (let y = 0; y < 128; y++) {
    const line = ((Math.imul(y, 16001) ^ (y << 5)) & 15) / 4;
    for (let x = 0; x < 128; x++) {
      const index = y * 128 + x, i = index * 4;
      if (!rgba[i + 3]) continue;
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
      if (r > g + 20 || g > b + 30) continue;
      const n = y > 0 ? values[index - 128] : g;
      const w = x > 0 ? values[index - 1] : g;
      const s = y < 127 ? values[index + 128] : g;
      const e = x < 127 ? values[index + 1] : g;
      const edge = Math.max(-32, Math.min(48, (s - n) * .54 + (e - w) * .38));
      const grain = (Math.imul(x >> 2, 1201) ^ Math.imul(y, 7207)) & 7;
      const steel = Math.max(0, Math.min(1, (g - 10) / 44));
      const gleam = (26 - Math.abs(((x + y * 2) & 127) - 60)) * .17;
      const ink = 1 - steel;
      const shine = edge + (line + grain + gleam - 3) * steel;
      if (!outdoor && r === 0 && g === 33 && b === 33) {
        // 舱内背板以低对比的冷色拉丝衬出可站立的银色平台。
        const tone = .42 * shine + (y % 16 < 2 ? -2 : 0);
        rgba[i] = 9 + tone;
        rgba[i + 1] = 34 + tone;
        rgba[i + 2] = 44 + tone;
      } else {
        rgba[i] = r * .89 + 7 * ink + shine;
        rgba[i + 1] = g * .99 + 13 * ink + shine;
        rgba[i + 2] = b * 1.05 + 23 * ink + shine;
      }
    }
  }
  c.putImageData(pixels, 0, 0);
}

export function metalBlock(sheet: CanvasImageSource, cells: number[], outdoor: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!;
  for (let i = 0; i < 16; i++) {
    const id = cells[i];
    if (id !== -1) c.drawImage(sheet, id % 10 * 8, Math.floor(id / 10) * 8, 8, 8, i % 4 * 8, (i >> 2) * 8, 8, 8);
  }
  metal(c, outdoor);
  c.scale(4, 4);
  const paint = outdoor ? outside : inside;
  for (let i = 0; i < 16; i++) {
    paint(c, cells[i], i % 4 < 3 ? cells[i + 1] : -1, i % 4 * 8, (i >> 2) * 8);
  }
  return canvas;
}
