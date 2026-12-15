import { refine4x } from "../hd/refine.ts";

type Context = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
function box(c: Context, color: Paint, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function ramp(c: Context, x: number, y: number, w: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}

function mark(c: Context, path: string, color: Paint, thickness = 0) {
  const p = new Path2D(path);
  if (thickness) {
    c.lineWidth = thickness;
    c.strokeStyle = color;
    c.stroke(p);
  } else {
    c.fillStyle = color;
    c.fill(p);
  }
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
  const head = c.createRadialGradient(x - .34, y - .58, 0, x, y, 1.35);
  head.addColorStop(0, "#f7fcff");
  head.addColorStop(.25, "#90a6b7");
  head.addColorStop(.69, "#344558");
  head.addColorStop(1, "#0c1924");
  c.beginPath();
  c.arc(x, y, 1.14, 0, 2 * Math.PI);
  c.fillStyle = head;
  c.fill();
  c.lineWidth = .42;
  c.strokeStyle = "#081221";
  c.stroke();
  mark(c, "M" + (x - .51) + " " + (y + .3) + "l1 -.7", "#1d2d40", .33);
}

// 甲板的两套原始明暗坡道分别占 48 和 24 行。钢面向前缘逐渐接光，
// 压花纹路沿视线缩短，最前一排仍落在原包的白色防滑带上。
function deck(c: Context, id: number, x: number, y: number) {
  const short = id === 25 || id === 35;
  const start = id === 60 ? 40 : short ? (id - 25) * .8 : (id - 10) * .8;
  const height = short ? 19.2 : 48;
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
      const left = x + col + 1, top = y + row + .88;
      const bright = start + row >= height - 4;
      c.save();
      c.translate(left, top);
      c.scale(1, .58 + .4 * (start + row) / height);
      c.rotate((col + row) % 4 ? .63 : -.63);
      const tread = "M-.94 0Q0-.82.94 0Q0 .83-.94 0Z";
      c.translate(.09, .34);
      mark(c, tread, "#12253c68");
      c.translate(-.09, -.34);
      mark(c, tread, ramp(c, 0, -.42, 0, .78, "#f7fcff49", bright ? "#ffffff" : "#f7fcff88", "#48576956"));
      c.restore();
    }
  }
}

function rung(c: Context, x: number, y: number, bottom: boolean) {
  const h = bottom ? 5 : 8;
  for (const side of [0, 13.4]) {
    box(c, "#111d2e", x + side, y, 2.6, h);
    bevel(c, x + side + .45, y, 1.6, h - (bottom ? .4 : 0), true);
  }
  if (bottom) return;
  box(c, "#131424", x + 2, y, 12, 8);
  box(c, ramp(c, 0, y, 0, 5, "#283145", "#414759", "#4a5467"), x + 2.5, y + .45, 11, 4.41);
  bevel(c, x + 1.8, y + 5, 12.4, 3);
  for (let i = 4; i < 12; i++) box(c, "#1c314c88", x + i, y + 6, .25, 1.25);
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
  // 暗边收住救生圈的八个接缝，亮线只落在左上缘。
  c.beginPath();
  c.lineWidth = .43;
  c.strokeStyle = "#fdfbdfd0";
  c.arc(0, 0, 8.55, Math.PI * .95, Math.PI * 1.81);
  c.stroke();
  c.restore();
}

// 平台连续段、舷侧铆钉和折弯铜管。平台两端和斜切处保留原瓦片的外缘。
function deckEdge(c: Context, id: number, x: number, y: number) {
  if (id === 64 || id === 65 || id === 67 || id === 174) {
    const light = id !== 174;
    c.save();
    c.translate(x, y);
    if (id === 64 || id === 67) {
      if (id === 67) { c.translate(8, 0); c.scale(-1, 1); }
      c.clip(new Path2D("M1 0H8V8H7L1 4Z"));
    }
    box(c, ramp(c, 0, 0, 0, 8, "#10111f", "#646778", "#969aac", light ? "#e0ecf9" : "#bdc4d6"), 0, 0, 8, 8);
    box(c, "#a9b6cb", 0, 1, 8, .31);
    if (light) box(c, "#fffeff", 0, 6.2, 8, 1.8);
    c.restore();
  }
  if (id === 75 || id === 76 || id === 74 || id === 84 || id === 77 || id === 87) {
    c.save();
    c.translate(x, y);
    if (id === 74 || id === 84 || id === 77 || id === 87) {
      if (id === 77 || id === 87) { c.translate(8, 0); c.scale(-1, 1); }
      const end = "M.7 -3.5L8 .2V8L.7 4.1Z";
      mark(c, end, ramp(c, 0, -4, 0, 11, "#5d7186", "#bac9df", "#66799a", "#30445e"));
      mark(c, end, "#0c1424", .82);
      mark(c, "M1.1 -2.73L6.9 .39", "#d8e2ed", .4);
      stud(c, 4.3, 2.12);
    } else {
      box(c, ramp(c, 0, 0, 0, 8, "#334153", "#697a90", "#52627b", "#262e40", "#050e1b"), 0, 0, 8, 8);
      box(c, "#dee7ef", 0, .21, 8, .5);
      stud(c, 3.65, 3.69);
    }
    c.restore();
  }
  if (id === 202 || id === 226 || id === 227 || id === 246 || id === 247 || id === 218) {
    stud(c, x + 3.4, y + 3.5);
  }
  if (id === 96 || id === 21 || (id === 90 && y < 24)) {
    const left = id !== 90;
    const tint = left
      ? ramp(c, x, 0, 8, 0, "#464d63", "#6c7186", "#7e889e", "#bcc9dc")
      : ramp(c, x, 0, 8, 0, "#485064", "#373d53", "#353b50");
    box(c, tint, x, y, 8, 8);
    if (left) box(c, "#f5fbff", x + 7, y, 1, 8);
  }
  if (id === 217) {
    // 闭合舱门上的斜把手，不能按旁边的 216 号片补成一颗铆钉。
    c.save();
    c.translate(x, y);
    mark(c, "M1.2 2.1L4.8 5.4", "#04101d", 2.8);
    mark(c, "M1.2 2.1L4.8 5.4", "#bcc0cf", 1.13);
    stud(c, 1.61, 2.13);
    stud(c, 5.1, 5.71);
    c.restore();
  }
  if (id === 46) {
    c.save();
    c.translate(x, y);
    const elbow = "M5.55 0V4.75Q5.55 6.33 3.7 6.33H0";
    mark(c, elbow, "#1b1824", 5.2);
    mark(c, elbow, "#733311", 4.1);
    mark(c, elbow, "#dc7826", 2.28);
    mark(c, "M4.83 0V4.3Q4.83 5.77 3.4 5.77H0", "#ffcc74", .56);
    c.restore();
  }
  if (id === 27) {
    // 锚链沿 27、28、29 三片弯到甲板边缘。各环之间仍能透出浅色防滑面。
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(x + 4 + 5.07 * i, y + 5.85 - .44 * i * i);
      c.rotate(-.05 - i * .16);
      c.beginPath();
      c.ellipse(0, 0, 3.59, i % 2 ? 1.08 : 1.83, 0, 0, Math.PI * 2);
      c.lineWidth = 2.5;
      c.strokeStyle = "#0c1525";
      c.stroke();
      c.lineWidth = 1.32;
      c.strokeStyle = ramp(c, 0, -2.4, 0, 4.86, "#9eb8d3", "#124564", "#092438", "#6585aa", "#13223d");
      c.stroke();
      mark(c, "M-2.8 -.8Q-1.2 -1.7 .4 -1.39", "#acc7da", .39);
      c.restore();
    }
  }
}

function outside(c: Context, id: number, next: number, x: number, y: number) {
  deckEdge(c, id, x, y);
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
    if (top) {
      bevel(c, x, y + 1, 8, 2);
      bevel(c, x, y + 6, 8, 1.58);
    } else {
      bevel(c, x, y + 4, 8, 1.25);
      box(c, "#0f2436", x, y + 5.25, 8, 2.75);
      box(c, "#31425b", x, y + 5.5, 8, 1.25);
    }
  }
  if (id === 47 && next === 83) rung(c, x, y, false);
  if (id === 102 && next === 103) rung(c, x, y, true);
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
  if (id === 189 || id === 199) {
    box(c, ramp(c, x + 3, y, 5, 0, "#181522", "#663316", "#ebb75e", "#a9551b", "#371a19", "#121219"), x + 3, y, 5, 8);
    if (id === 189) bevel(c, x + 3, y + 3, 5, 2);
  }
  if (id === 210 && next === 211) {
    box(c, "#201e2a", x + 2, y + 2.75, 10, 3.25);
    box(c, "#ae211e", x + 2.75, y + 3, 8.5, 2.25);
    box(c, "#fb4a2a", x + 3, y + 3.5, 8, 1.25);
    box(c, "#ffbe83", x + 3.5, y + 3.5, 6, .5);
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

// 按组成块内的图号定位跨格附件。箱子有海面和甲板两种底色，不能填平箱盖上方。
function fittings(c: Context, id: number, next: number, below: number, x: number, y: number) {
  c.save();
  c.translate(x, y);
  const dark = "#0b1420";
  if (id === 193 || id === 196) {
    const lid = "M.5 9L2.6 5.3H29.5L31.7 8.8 30.7 12.9H2Z";
    mark(c, lid, ramp(c, 0, 5, 0, 8, "#5d7185", "#f8fbff", "#becad9", "#76869b", "#39465c"));
    mark(c, lid, dark, .96);
    box(c, ramp(c, 0, 13, 0, 11, "#202737", "#718396", "#354252", "#1b293a", "#5e7386", "#182130"), 1, 13, 30, 11);
    bevel(c, 1, 13.5, 30, 1.8);
    bevel(c, 1, 20, 30, 1.8);
    for (const a of [10, 18]) {
      c.save();
      c.translate(a, 0);
      const band = "M-1.9 5.6H2L3.8 9.3V24H.7V9.7Z";
      mark(c, band, ramp(c, 0, 5, 0, 18, "#90531f", "#ffd068", "#78421e", "#9bafbc", "#45546c", "#233445"));
      mark(c, band, dark, .77);
      mark(c, "M-1 6.5H1.3L2.5 8", "#fff4a1", .55);
      mark(c, "M1.4 14.2V23", "#c1c8d4", .29);
      c.restore();
    }
  } else if (id === 191 && below === 154) {
    const iron = ramp(c, 0, 0, 7.5, 0, "#1f2737", "#a2a5af", "#535e77", "#27384a", "#152238");
    box(c, ramp(c, 0, 0, 8, 0, "#351407", "#ffb53b", "#ba4c19", "#712611", "#130f0e"), 1.2, 3.3, 5.8, 12);
    bevel(c, 1.6, 0, 4, 1.5);
    for (const top of [4.4, 10.7]) {
      box(c, dark, .25, top - .6, 7.5, 4.25);
      box(c, iron, .72, top, 6.6, 3.12);
      box(c, "#b7bcc8", 1.2, top, 3.8, .3);
    }
  } else if (id === 222 || id === 232) {
    // 舱门上半段有圆顶，下一块只续门框。179 号片的门内必须保持空黑。
    const arched = id === 222;
    const rim = arched ? "M3 24V6L8.5 1H24L29 6V24" : "M3 0V16M29 0V16";
    const depth = arched ? 24 : 16;
    const body = ramp(c, 0, 0, 32, 0, "#354257", "#dce4ed", "#8493a5", "#495566", "#2a3744", "#9caec1", "#26364c");
    mark(c, rim, dark, 5.6);
    mark(c, rim, body, 4.4);
    mark(c, rim, "#203143", 1.35);
    mark(c, rim, "#c0cddb", .49);
    const top = arched ? 11 : 3;
    box(c, dark, 0, top - 1, 7, 2.9);
    bevel(c, .5, top - .7, 6, 2.2);
    if (arched && next === 45) {
      const lip = "M6.1 7.3L9.25 4.3H23L25.9 7.3V8H6.1Z";
      mark(c, lip, ramp(c, 0, 4, 0, 4, "#69788c", "#9eabba", "#5b7187"));
    }
    mark(c, "M30.85 6V" + depth, "#ffffff55", .4);
  } else if (id === 127) {
    mark(c, "M.3 5.5Q.3 1.3 3.9 .7Q7.5 1.3 7.7 5.5Z",
      ramp(c, 1, 2, 6, 4, "#eff7ff", "#6b7a89", "#17253d"));
    mark(c, "M.3 5.5Q.3 1.3 3.9 .7Q7.5 1.3 7.7 5.5Z", dark, .71);
    box(c, "#ae611b", 1.86, 5.85, 4.4, 1.2);
    box(c, "#ffd89a", 2.2, 5.85, 3.1, .5);
  } else if (id === 226 && next === 227 && below === 236) {
    box(c, ramp(c, 0, 0, 15, 22, "#747d8e", "#515566", "#363e4c"), 1, 1, 14, 22);
    for (const side of [4, 12]) for (const top of [4, 20]) stud(c, side, top);
    for (let i = 0; i < 4; i++) {
      box(c, dark, 3, 8 + 2 * i, 10, 1.7);
      bevel(c, 3, 7.8 + 2 * i, 10, 1.24);
    }
  } else if (id === 176 && next === 177) {
    box(c, dark, .5, .6, 15, 15.4);
    bevel(c, 1, 1, 14, 1.5);
    box(c, "#23405a", 1, 2.5, 14, 13.5);
    box(c, "#ae261a", 3, 3.5, 10, 2.5);
    box(c, "#ff9450", 4, 4, 6.5, .69);
    for (let i = 0; i < 3; i++) {
      bevel(c, 3, 7.5 + i * 3, 4, 2.2);
      for (const u of [8.5, 12]) bevel(c, u, 7.5 + i * 3, 2.1, 2.2);
    }
  } else if (id === 230 && next === 231) {
    box(c, dark, .5, 0, 14, 8);
    box(c, ramp(c, 0, 0, 0, 8, "#3d2b23", "#df7027", "#49260f", "#d58527", "#3d3536"), 1.2, .58, 10.1, 5.2);
    bevel(c, 11.4, .2, 1.1, 7.8, true);
  } else if (id === 8 && next === 9) {
    mark(c, "M3 3H13L11.6 12H4.6Z", ramp(c, 3, 0, 10, 0, "#0d1825", "#90b7d0", "#21334a", "#12202b"));
    for (let i = 0; i < 4; i++) {
      box(c, "#0d1825", 2.5, i * 2 + 4.5, 10, 2.4);
      bevel(c, 3, i * 2 + 4.7, 9, 1.7);
    }
    mark(c, "M.65 1L3 .12H13L15.5 1.3 14 3H2Z", ramp(c, 0, 0, 0, 3, "#f2ffff", "#bad2e6", "#475b76"));
  }
  c.restore();
}

// 舱内是一套独立图号。墙帽、梯口、警示牌及灯罩以各自组合的左上角定位。
function cabinItems(c: Context, id: number, next: number, x: number, y: number, corner: number) {
  c.save();
  c.translate(x, y);
  const ink = "#021421";
  if (id === 57 && next === 58) {
    // 圆形梯口，平台和两根伸入暗处的梯杆在同一块上。
    c.beginPath();
    c.ellipse(16, 6.9, 15.5, 5.55, 0, 0, 2 * Math.PI);
    c.fillStyle = ramp(c, 0, 2, 0, 9, "#052454", "#073566", "#082956", "#012134");
    c.fill();
    c.lineWidth = 1.7;
    c.strokeStyle = ramp(c, 0, 1, 0, 10.5, "#accff8", "#345586", "#4388b5", "#11385d");
    c.stroke();
    mark(c, "M3 7Q6 3.7 15 3.5M23 4Q28 5 29.7 6.5", "#3c84ac", .61);
    for (const left of [11, 18]) {
      box(c, ink, left - .5, 9.35, 2.6, 6.65);
      bevel(c, left, 10, 1.7, 6, true);
    }
  } else if (id === 91 && next === 92) {
    // 组合 91–95 由相邻的两个块共同组成。横边没有光晕，以免盖住站在下方的人物。
    // 另有三处灯被带螺栓的钢板挡住右下角，161、162 号片要露在灯前。
    if (corner === 161) c.clip(new Path2D("M0 0H24V8H8V16H0Z"));
    const panel = "M.7 6.4L7.6 2.8H24V16.2H4.2L.7 13.6Z";
    mark(c, panel, ramp(c, 0, 4, 0, 12, "#427f87", "#0c566d", "#0d3b52", "#032237"));
    mark(c, "M.7 6.4V15.9H24", ink, .95);
    box(c, "#103437", 6, 0, 18, 5);
    box(c, ramp(c, 0, .7, 0, 3.8, "#45611f", "#e8e75a", "#fff790", "#888d2b"), 7.5, .8, 16.5, 3.24);
    mark(c, "M8 5.4H24", "#e1fcbb", .63);
  } else if (id === 94 && next === 95) {
    mark(c, "M0 4H7L13 7V12L9 16.2H0Z", ramp(c, 0, 4, 0, 12, "#427f87", "#0c566d", "#0d3b52", "#032237"));
    box(c, "#103437", 0, 0, 5.6, 5);
    box(c, ramp(c, 0, .7, 0, 3.8, "#45611f", "#e8e75a", "#fff790", "#888d2b"), 0, .8, 4.3, 3.24);
    mark(c, "M0 5.4H4.3", "#e1fcbb", .63);
    mark(c, "M0 15.9H9V4", ink, .95);
    mark(c, "M9.64 5.3V15", "#38677e", .54);
  } else if (id === 37 && next === 38) {
    box(c, ink, .72, .5, 14.5, 15.5);
    box(c, ramp(c, 0, 1, 0, 14, "#1b5c7a", "#1b4256", "#092138"), 1.2, 1, 13.6, 14);
    box(c, "#062325", 2.1, 2.2, 11.8, 4.8);
    box(c, ramp(c, 0, 2.75, 0, 3.5, "#2c5920", "#71c52b", "#406618"), 2.9, 2.82, 10.2, 3.44);
    mark(c, "M4.7 5.31H11.1", "#a2ef55", .71);
    box(c, "#081721", 3, 8, 4, 5.5);
    bevel(c, 3.6, 8.8, 2.8, 2.3);
    for (const u of [8.7, 11.5]) for (const v of [8.2, 11.4]) {
      box(c, ink, u, v, 2, 2.3);
      box(c, "#1a627b", u + .4, v + .4, 1.3, 1.1);
    }
  } else if (id === 78 && next === 79) {
    const rungPath = "M2.2 .1V3.4Q2.2 4.9 3.7 4.9H12.3Q13.8 4.9 13.8 3.4V.1";
    mark(c, rungPath, ink, 3.37);
    mark(c, rungPath, ramp(c, 0, 1, 0, 4.9, "#285275", "#24558d", "#9ecaff", "#29557f"), 1.42);
    mark(c, "M3.3 4.28H12.5", "#d0e5fa", .38);
  } else if (id === 116 && next === 169) {
    box(c, ink, 1, 0, 14, 8);
    const stripe = "M2.5 1.2H5.8L8 3.5 10.2 1.2H13.5L8 7.3Z";
    mark(c, stripe, ramp(c, 0, 1, 0, 6, "#bc3119", "#ab2318", "#771513"));
    mark(c, "M3 1.55H5.4L8 4 10.6 1.55H13", "#ff6030", .46);
  } else if (id === 167 && next === 168) {
    box(c, ink, .8, 0, 14.4, 8);
    for (let row = 0; row < 3; row++) {
      box(c, ramp(c, 0, row * 2.25 + 1, 0, 1.7, "#397089", "#054157", "#081b25"), 2, row * 2.25 + 1, 12, 1.7);
    }
  } else if (id === 26 || id === 27) {
    box(c, ink, 0, 1, 8, 7);
    box(c, "#255668", 0, 1.4, 8, .57);
    for (const left of [1.7, 6.3]) {
      box(c, ramp(c, left, 0, 1.3, 0, "#692b14", "#dc662d", "#6b2009"), left, 3, 1.36, 3.84);
    }
  } else if (id === 81 && next === 82) {
    box(c, ink, 0, 7, 16, 3);
    box(c, ramp(c, 0, 7, 0, 2, "#32637c", "#09416a", "#03263a"), 0, 7.7, 16, 1.9);
    for (const top of [5.3, 12.4]) stud(c, 4.4, top);
  } else if (id === 75 && (next === 126 || next === 76)) {
    box(c, ramp(c, 0, 0, 16, 0, "#155476", "#5f8fc1", "#93bce3", "#2c6394", "#195684"), 0, 0, 16, 8);
    mark(c, "M3.4 0V8M13.4 0V8", "#d2f5ff43", .44);
    stud(c, 10.7, 3.6);
  }
  c.restore();
}

// 内舱墙梁的三层踏面和灯条沿原来的接缝连接，斜角和梯口交错处保留原有缺口。
function cabinTrim(c: Context, id: number, next: number, x: number, y: number) {
  if (id >= 14 && id <= 17) {
    const inset = id === 14 ? 5.1 : id === 16 ? 4.9 : 0;
    const end = id === 15 ? 5.3 : 8;
    if (id === 17) {
      box(c, ramp(c, 0, y, 0, 8, "#7ba3ca", "#89b5e5", "#bbe2fd", "#e5ffff"), x, y, 8, 8);
      box(c, "#f3fbff", x, y + 5.85, 8, 2.15);
      for (let col = 0; col < 8; col += 2) {
        mark(c, "M" + (x + col) + " " + (y + 5.4) + "l1.1 -.8", "#4682c380", .47);
      }
    } else {
      box(c, "#eafaff", x + inset, y + 6.1, end - inset, 1.9);
    }
  }
  if (id === 20 && next === 21) {
    box(c, ramp(c, 0, y, 0, 8, "#193557", "#1d528a", "#174077", "#0c2f5d"), x, y, 32, 8);
    box(c, "#6c98c7", x, y + .12, 32, .4);
    box(c, "#011029", x + 4, y + 3, 16, 5);
    for (const left of [5.1, 14.4]) {
      box(c, ramp(c, 0, y + 4.2, 0, 3.8, "#316aa6", "#15477d", "#08274a"), x + left, y + 4.2, 4.5, 3.8);
    }
    box(c, "#ab2b16", x + 10.8, y + 4.4, 2.4, 1.76);
    box(c, "#ff6d1e", x + 11, y + 4.46, 1.8, .51);
  }
  if (id === 31 && next === 32) {
    box(c, "#011220", x + 1, y + 3.7, 13.7, 11.6);
    box(c, "#313c51", x + 1.6, y + 4.4, 12.5, 9.6);
    for (const left of [2.7, 8.57]) {
      box(c, "#010b12", x + left, y + 5.35, 4.46, 7.9);
      box(c, ramp(c, 0, y + 8, 0, 4, "#11484e", "#1cb1a3", "#058f89"), x + left + 1.3, y + 8.13, 2.86, 4.48);
      box(c, "#75eee3", x + left + 1.46, y + 8.13, 2.44, .31);
    }
  }
  if (id === 118 || id === 119) {
    c.save();
    c.translate(x, y);
    const shape = id === 119 ? "M0 0L8 8H0Z" : "M0 0H8V8H0Z";
    mark(c, shape, ramp(c, 0, 0, 0, 8, "#0d4978", "#29659b", "#689fcd", "#c6def1"));
    c.restore();
  }
  if (id === 23 && (next === 8 || next === 24)) {
    const green = next === 8;
    box(c, "#021322", x + 8, y + .4, 16, 5.6);
    c.save();
    c.translate(x, y);
    mark(c, "M8.6 6.82V.82H23.4V6.82", green ? "#1ba92c" : "#097cbd", .97);
    c.restore();
    box(c, ramp(c, 0, y + 1.3, 0, 4, ...(green ? ["#005a2c", "#02d33c", "#008027"] : ["#095578", "#43d7ff", "#0093dd"])), x + 9.5, y + 1.7, 13, 3.4);
    box(c, green ? "#83e467" : "#adfaff", x + 10, y + 2.1, 12, .49);
  }
  if (id === 39 || id === 7) {
    box(c, ramp(c, x, 0, 8, 0, "#031925", "#143955", "#06243d", "#00121a"), x + .5, y, 7, 8);
    box(c, "#195571", x + 4, y, .5, 8);
    if (id === 39) box(c, "#0f577c", x + 2.2, y, .41, 8);
  }
  if (id === 49) {
    box(c, "#051832", x + .25, y + .1, 7, 7.9);
    box(c, ramp(c, x + 1, 0, 5, 0, "#126299", "#1fc4f3", "#0071b4"), x + 1, y + .72, 5.12, 6.6);
    box(c, "#a1f1ff", x + 1.3, y + 1.25, 4.16, .51);
  }
  if (id === 97 && next === 126) {
    const slot = "M1.2 4.8L5.9 9.2V13.5L1.2 9.37Z";
    c.save();
    c.translate(x, y);
    mark(c, slot, "#072236", 1.3);
    mark(c, slot, ramp(c, 0, 7, 6, 0, "#097447", "#3ee865", "#038029"));
    mark(c, "M1.7 6L4.96 9.2", "#73ff9e", .46);
    c.restore();
  }
}

function inside(c: Context, id: number, next: number, x: number, y: number) {
  cabinTrim(c, id, next, x, y);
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

// 仅从原有船舱画稿的空白钢板取漆面和划痕。调制明暗时保持原部件的不透明度，
// 尤其不能把栏杆空隙、箱盖顶或船首外的海水填实。边缘降低纹理以便相邻块衔接。
const samples = new WeakMap<HTMLImageElement, Uint8ClampedArray>();
function paintSample(cabin: HTMLImageElement) {
  const known = samples.get(cabin);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.drawImage(cabin, 474, 523, 300, 211, 0, 0, 128, 128);
  c.drawImage(cabin, 481, 526, 209, 169, 128, 0, 128, 128);
  const sample = c.getImageData(0, 0, 256, 128).data;
  samples.set(cabin, sample);
  return sample;
}

function finish(c: Context, cabin: HTMLImageElement, outdoor: boolean, cells: number[]) {
  const result = c.getImageData(0, 0, 128, 128);
  const pixels = result.data;
  const brush = paintSample(cabin);
  // 大块平涂用无划痕的区域。其余部件随组合图号取样，避免在墙上每隔 32 像素重复一处划痕。
  const hash = cells.reduce((h, id) => Math.imul(h, 31) + id | 0, 0);
  const offset = hash % 3 || cells.every(v => v === cells[0]) ? 128 : 0;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const p = (x + y * 128) * 4;
      if (!pixels[p + 3]) continue;
      const fade = Math.min(1, x / 8, y / 8, (127 - x) / 8, (127 - y) / 8);
      const sample = (((y + (hash >>> 8)) & 127) * 256 + ((x + hash) & 127) + offset) * 4;
      const texture = Math.max(-18, Math.min(32, (brush[sample + 1] - 42) * 1.36 + (brush[sample] - 13) * .44));
      const light = pixels[p + 1];
      const pigment = Math.min(1, light / 53, (255 - light) / 36);
      const grain = ((Math.imul(x, 697) + Math.imul(y, 1021) ^ x * y) & 7) - 3;
      const shade = (fade * texture + grain) * pigment;
      pixels[p] += shade * (outdoor ? .98 : .76);
      pixels[p + 1] += shade;
      pixels[p + 2] += shade * .95;
    }
  }
  c.putImageData(result, 0, 0);
}

export function metalBlock(sheet: CanvasImageSource, cells: number[], outdoor: boolean, cabin?: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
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
  for (let i = 0; i < 16; i++) {
    const id = cells[i], x = i % 4 * 8, y = (i >> 2) * 8;
    const next = i % 4 < 3 ? cells[i + 1] : -1;
    if (!outdoor) cabinItems(c, id, next, x, y, cells[i + 5]);
    else if (id !== 232 || !i) fittings(c, id, next, cells[i + 4], x, y);
  }
  if (cabin) finish(c, cabin, outdoor, cells);
  return canvas;
}
