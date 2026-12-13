// 一代 image.bin 的后两张地形图。编号按原图集从左到右，每格 16×16，
// 在 64×64 的局部坐标系内作画。跨格的构件共用同一条路径，交给格边裁剪。
type Paint = string | CanvasGradient;
type Context = CanvasRenderingContext2D;

function brushes(ctx: Context) {
  const rect = (p: Paint, x = 0, y = 0, w = 64, h = 64) => {
    ctx.fillStyle = p;
    ctx.fillRect(x, y, w, h);
  };
  function gradient(x: number, y: number, dx: number, dy: number, colors: string[]) {
    const g = ctx.createLinearGradient(x, y, x + dx, y + dy);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  }
  const down = (y: number, h: number, ...colors: string[]) => gradient(0, y, 0, h, colors);
  const across = (x: number, w: number, ...colors: string[]) => gradient(x, 0, w, 0, colors);
  function line(p: Paint, width: number, ...xy: number[]) {
    ctx.strokeStyle = p;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(xy[0], xy[1]);
    for (let j = 2; j < xy.length; j += 2) ctx.lineTo(xy[j], xy[j + 1]);
    ctx.stroke();
  }
  function face(p: Paint, ...xy: number[]) {
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(xy[0], xy[1]);
    for (let j = 2; j < xy.length; j += 2) ctx.lineTo(xy[j], xy[j + 1]);
    ctx.closePath();
    ctx.fill();
  }
  function disc(p: Paint, x: number, y: number, r: number) {
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function pin(x: number, y: number, light: string, radius = 2) {
    disc("#0c0b08cd", x, y + 0.65, radius + 0.7);
    disc(light, x, y, radius);
    disc("#171917ab", x + 0.5, y + 0.5, radius - 0.4);
  }
  // 每个图块只生成一次。凿痕、磨损和氧化斑固定在砖石或金属表面，卷动时不闪动。
  function wear(seed: number, x: number, y: number, w: number, h: number, count: number, length: number) {
    let s = seed * 277 + 13;
    function next() {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    }
    for (let i = 0; i < count; i++) {
      const u = Math.floor(x + w * next()), v = Math.floor(y + h * next());
      const l = 1 + Math.floor(length * next());
      rect(next() < 0.5 ? "#fff3b124" : "#14090942", u, v, l, 1);
    }
  }
  return { rect, line, face, disc, pin, wear, down, across };
}

type Brushes = ReturnType<typeof brushes>;
const shadow = "#160d13";
const sky = "#311042";

// 暮色砖墙。原图上下两排砖错开半块，缺口的折角由各块单独指定。
function ruins(id: number, b: Brushes) {
  const { rect, line, face, disc, pin, wear, down, across } = b;
  rect(shadow);
  function block(x: number, y: number, w: number, h: number, burnt = false) {
    const edge = x + w, base = y + h;
    const color = burnt ? ["#76503b", "#522d1f", "#301818"] :
      (id + x + y) % 3 === 0 ? ["#88624a", "#695041", "#48362e"] : ["#856850", "#59493c", "#42322b"];
    face(down(y, h, ...color), x, y + 3, x + 3, y, edge - 4, y, edge, y + 3,
      edge, base - 4, edge - 4, base, x + 2, base, x, base - 3);
    line(burnt ? "#865336" : "#ba8256", 2, x + 1, y + 4, x + 4, y + 1, edge - 3, y + 1);
    line("#321511b3", 2, x + 3, base - 1, edge - 4, base - 1, edge - 1, base - 4, edge - 1, y + 4);
    line("#ffc57c36", 1, x + 1, y + 4, x + 1, base - 5);
    const ridge = Math.floor(w * (0.3 + ((id * 5 + x + y) % 8) / 31));
    face("#bd866126", x + 3, y + 3, x + ridge, y + 3, x + ridge + 5, y + 6, x + 10, y + 8, x + 1, y + h * 0.45);
    face("#33190e44", x + 1, base - 6, x + w * 0.24, base - 8, x + w * 0.41, base - 5, edge - 2, base - 10, edge - 3, base - 2, x + 3, base - 2);
    wear(id * 19 + x + y, x + 2, y + 1, w - 6, h - 4, Math.ceil(w * h / 29), 4);
    if (w > 24 && (y + id + x) % 5 === 0) {
      const u = x + 6 + ((id * 17 + y) % (w - 19));
      face("#2c181692", u, y, u + 5, y + 4, u + 8, y);
      line("#edb47974", 1, u + 5, y + 4, u + 8, y);
      line("#20101799", 1, u + 5, y + 4, u + 2, y + 9, u + 5, y + 11);
    }
  }
  function ladder() {
    for (const x of [4, 48]) {
      rect(across(x, 11, "#9d592e", "#e7bd7c", "#b5763f", "#704632", "#39231b"), x, 0, 11, 64);
      rect("#3d2319", x, 42, 11, 4);
    }
    if (id === 11 || id === 37) {
      rect(down(0, 14, "#9a866a", "#ffe5b1", "#bd9162"), 0, 0, 64, 14);
      rect("#4a3322", 15, 13, 33, 3);
    }
    rect("#2d1c15", 0, 28, 61, 16);
    rect(down(29, 12, "#ffedbd", "#e3af65", "#c68e4c", "#724427"), 0, 29, 60, 12);
    rect("#fff2c7", 2, 30, 56, 1);
    for (const x of [10, 53]) pin(x, 35, "#ffe6aa", 2.3);
    wear(id, 14, 32, 34, 6, 10, 4);
  }
  if ([11, 12, 37].includes(id)) return ladder();
  if ([3, 4, 5].includes(id)) {
    const x = id === 3 ? 4 : 0, w = id === 4 ? 64 : 60;
    rect(down(0, 56, "#baa686", "#938468", "#76634e", "#584b3c"), x, 0, w, 54);
    rect("#3a2319", x, 52, w, 5);
    rect("#594335", x, 14, w, 5);
    rect(down(0, 14, "#927b5c", "#fce4b1", "#d9bb8b"), x, 0, w, 14);
    rect("#ffefcb", x, 6, w, 2);
    if (id === 3) rect("#ebd1a4", 4, 8, 4, 41);
    if (id === 5) rect("#423028", 56, 8, 4, 46);
    face("#4f352461", 24, 14, 27, 21, 32, 24, 38, 14);
    wear(id, x + 2, 2, w - 6, 49, 118, 2);
    face("#35231632", x + 3, 46, x + 23, 41, x + 28, 44, x + w - 4, 39, x + w - 4, 50, x + 3, 51);
    line("#ffe69a63", 1, x + 3, 20, x + 15, 20, x + 24, 22);
    return;
  }
  if (id === 48 || id === 34 || id === 49) {
    rect(sky);
    if (id === 34) {
      disc(down(1, 62, "#623055", "#713050", "#612442"), 32, 32, 31);
      disc("#4b1c413b", 24, 20, 9);
      disc("#8739614a", 40, 39, 7);
      disc("#52194033", 21, 35, 5);
    }
    if (id === 49) rect(down(0, 64, sky, "#421841", "#5e1b36", "#862327"));
    return;
  }
  if (id === 2 || id === 10 || id === 24) {
    rect(down(0, 64, "#862327", "#bf3024", "#d9431f", "#ad2817", "#64202a"));
    if (id === 24) return;
    for (const y of [34, 48]) {
      rect("#2b1115", 0, y, 64, 3);
      rect("#f78843", 0, y, 64, 1);
      for (const x of [9, 51]) {
        line("#30141a", 2, x - 2, y - 3, x + 2, y + 5);
        line("#30141a", 1, x + 3, y - 3, x - 2, y + 4);
      }
    }
    if (id === 2) {
      line("#1f1015", 11, 21, 65, 21, 34, 43, 6);
      line("#754333", 2, 17, 64, 17, 32, 39, 4);
      pin(21, 35, "#cda276");
    } else {
      rect(across(26, 11, "#3b2118", "#bb7742", "#301518"), 26, 44, 11, 20);
      disc("#230e16", 31, 33, 21);
      disc(down(13, 37, "#f7d397", "#875433", "#321c16"), 31, 33, 18.5);
      disc("#321b14", 31, 33, 15.5);
      face(down(31, 15, "#ffeeb0", "#edaa53", "#9e542b"), 15, 31, 47, 31, 43, 41, 36, 45, 25, 45, 18, 40);
      rect("#27151a", 11, 29, 40, 4);
      line("#f0b15d", 1.5, 16, 24, 20, 19, 26, 16);
    }
    return;
  }
  if (id === 23 || id === 50) {
    rect(down(3, 18, "#ffe4b9", "#a3724e", "#764633"), 0, 3, 64, 17);
    rect("#ecc295", 0, 5, 64, 2);
    if (id === 23) {
      rect("#dfb480", 9, 4, 33, 13);
      for (let x = 12; x <= 36; x += 6) line("#824b39", 2, x, 6, x + 4, 11, x, 15);
    }
    block(id === 23 ? -12 : 1, 24, 39, 17, true);
    block(id === 23 ? 31 : 44, 24, 40, 17, true);
    rect(down(44, 4, "#e5b97e", "#805232"), 0, 44, 64, 5);
    wear(id, 0, 4, 62, 14, 43, 2);
    return;
  }
  if (id === 32 || id === 33 || id === 39) {
    rect(down(0, 60, "#98795e", "#cbb08b", "#8c7158"), 0, 2, 64, 58);
    rect("#edc88e", 0, 4, 64, 2);
    wear(id, 0, 7, 62, 52, 200, 2);
    if (id === 32) {
      for (const x of [23, 44]) {
        line("#efd3a2", 3, x - 1, 28, x - 4, 35, x + 2, 43, x + 1, 49, x + 13, 60);
        line("#462a1d", 3, x, 28, x - 3, 35, x + 3, 43, x + 2, 49, x + 14, 60);
      }
    }
    if (id === 39) {
      face(shadow, 63, 10, 48, 30, 22, 31, 7, 44, 18, 60, 44, 60, 55, 39);
      block(22, 33, 27, 8);
      block(13, 44, 30, 14, true);
    }
    return;
  }
  if (id <= 1 || id === 8 || id === 9 || id === 16 || id === 17) {
    if (id < 2) {
      face(down(2, 27, "#714434", "#b58353", "#422018", "#271214"), 4, 4, 59, 4, 75, 28, 20, 28);
      rect("#d79552", 19, 12, 33, 2);
      pin(16, 10, "#d9965a", 1.5);
      pin(57, 10, "#d9965a", 1.5);
      line("#120d13", 2, 20, 27, 14, 19, 65, 19);
      rect("#b1794c", 20, 26, 44, 1);
      rect(down(32, 30, "#523123", "#864f3b", "#a6754e", "#ebbb73"), 0, 32, 64, 29);
      line("#562d2a", 3, 0, 39, 64, 39);
      for (let x = 0; x < 64; x += 16) line("#5f382db3", 2, x, 43, x + 11, 55);
      if (id === 0) line(shadow, 9, 25, 32, 53, 62);
      wear(id, 0, 33, 62, 26, 83, 4);
    } else if (id < 10) {
      rect(down(3, 20, "#5f2920", "#98603f", "#a56849"), 0, 4, 64, 20);
      face(down(28, 32, "#be8b68", "#703a2c", "#42221d"), 0, 28, 64, 28, 64, 59, 0, 59);
      for (let x = 0; x < 64; x += 16) {
        line("#311c1a", 2, x - 7, 34, x + 6, 52);
        line("#e6975e70", 1, x - 6, 34, x + 7, 52);
      }
      if (id === 8) line(shadow, 10, 16, 2, 35, 24);
      else line(shadow, 7, 4, 28, 26, 59);
      wear(id, 1, 5, 63, 52, 96, 3);
    } else {
      const x = id === 16 ? -11 : 12;
      face(down(0, 34, "#75503f", "#542920", "#321817"), x, 0, x + 58, 0, x + 72, 23, x + 19, 28);
    }
    return;
  }
  if ([14, 15, 19, 20].includes(id)) {
    const edge = id === 14 ? [0, 26, 12, 16, 18, 16, 25, 8, 38, 4, 57, 4, 64, 8] :
      id === 15 ? [0, 8, 19, 14, 25, 11, 39, 6, 64, 3] :
      id === 19 ? [0, 0, 23, 6, 44, 5, 56, 0, 64, 2] :
      [0, 2, 10, 14, 15, 22, 16, 38, 30, 42, 37, 40, 54, 50, 64, 59];
    face(sky, 0, 0, ...edge, 64, 0);
    line("#341919", 5, ...edge);
    line("#624235", 2, ...edge);
    line("#915539", 1, ...edge.slice(2, 8));
    return;
  }
  if (id === 21 || id === 22 || id === 7) {
    // 断梁隐在墙后，端头融入暗部，避免在黑色空隙里出现一根根悬空的亮条。
    function beam(x: number, y: number, end: number, bottom: number) {
      line(down(0, 64, shadow, "#28151b", "#45211c", shadow), 21, x, y, end, bottom);
      line(down(0, 64, shadow, "#4f2b24", "#572d20", shadow), 11, x, y, end, bottom);
      line(down(0, 64, shadow, "#6d4934", "#774736", shadow), 2, x - 4, y, end - 4, bottom);
      line("#1d0f14", 2, x + 4, y, end + 4, bottom);
    }
    if (id !== 22) beam(42, 0, -3, 64);
    if (id === 22) { beam(15, 0, 68, 56); beam(23, 34, -4, 64); }
    if (id === 7) { beam(1, 10, 35, 64); beam(25, 40, 72, 4); }
    if (id === 21) line("#886149", 2, 5, 48, 18, 31, 25, 27);
    return;
  }
  if (id === 31) return;
  if (id >= 52) {
    block(-3, id === 54 ? 4 : id === 52 ? 15 : 8, 31, id === 54 ? 24 : id === 52 ? 12 : 19, true);
    block(32, id === 52 ? 12 : 0, 37, id === 52 ? 15 : 27, true);
    if (id === 52 || id === 53) rect(down(0, 52, "#0c0a0d82", "#3417223d"), 0, 0, 64, 30);
    block(-1, 32, 61, 28, true);
    if (id === 55) {
      line("#ffc886", 2, 4, 34, 16, 34, 21, 36);
      line("#4a291f", 1, 21, 36, 28, 40, 34, 37);
    }
    return;
  }
  if (id === 43) {
    // 断口内上下两块斜砖，留出中间透黑的缺角。
    face(down(0, 20, "#996852", "#48241f"), 7, 0, 26, 0, 25, 12, 19, 16);
    face(down(0, 25, "#875140", "#351821"), 36, 0, 64, 0, 64, 26, 51, 21);
    face(down(21, 32, "#92634b", "#42241a"), 8, 41, 33, 19, 48, 29, 29, 56);
    line("#e6b274", 2, 9, 41, 32, 20, 41, 25);
    line("#2c1717", 2, 20, 33, 29, 35, 31, 42);
    return;
  }
  if (id === 41 || id === 42 || id === 44) {
    rect(across(26, 17, "#3b241a", "#715039", "#322119"), 26, 0, 17, 64);
    for (const y of [0, 32]) {
      block(-12, y + 3, 36, 24, true);
      if (id === 41) rect("#aa8563", 44, y, 20, 30);
      else block(44, y, 32, 28);
    }
    if (id === 44) {
      line("#331a18", 3, 8, 0, 16, 9, 14, 13, 22, 28);
      line("#331a18", 2, 14, 13, 5, 18);
    }
    return;
  }
  if (id !== 30 && id !== 38) block(-4, 0, id === 18 || id === 29 ? 31 : 36, 28);
  if (id !== 18 && id !== 29) block(id === 30 ? 42 : 36, id === 38 ? 10 : 0, id === 46 ? 23 : 36, id === 38 ? 18 : 28);
  if (id !== 27) {
    const l = id === 26 ? 16 : id === 30 ? 24 : 4;
    block(l, 32, (id === 25 || id === 18 ? 44 : id === 29 ? 51 : 64) - l, 28);
  }
}

// 工厂墙上的红色标牌由 21、39、17、18 四格组成，骷髅和交叉骨跨过中心拼缝。
function warning(ctx: Context, id: number, b: Brushes) {
  const { rect, line, disc, pin, down, wear, face } = b;
  ctx.translate(id === 39 || id === 18 ? -64 : 0, id === 17 || id === 18 ? -64 : 0);
  rect("#191915", 0, 0, 128, 128);
  rect(down(4, 120, "#aa4431", "#691e1c", "#411621", "#321414"), 5, 5, 118, 118);
  rect(down(8, 114, "#781c15", "#5d1716", "#49131c", "#361923"), 9, 9, 110, 110);
  rect("#b43d22", 9, 6, 111, 2);
  face("#170d1661", 5, 20, 12, 25, 8, 33, 11, 35, 5, 44);
  face("#170d164f", 122, 58, 114, 63, 120, 63, 116, 70, 122, 76);
  for (const x of [14, 114]) for (const y of [14, 114]) pin(x, y, "#c07a47", 2.75);
  wear(33, 9, 10, 106, 108, 450, 5);
  ctx.translate(6.4, 6.4);
  ctx.scale(0.9, 0.9);
  for (const i of [-1, 1]) {
    const l = 64 - i * 35, r = 64 + i * 35;
    line("#230f14", 12, l, 74, r, 102);
    line("#888877", 6, l, 73, r, 101);
    line("#c0b795", 2, l, 71, r, 99);
    for (const y of [-3, 3]) {
      disc("#99927c", l + i * y * 0.5, 73 - y, 4.5);
      disc("#99927c", r - i * y * 0.5, 101 + y, 4.5);
    }
  }
  const head = new Path2D("M40 47 Q35 21 63 20 Q91 19 88 47 L85 57 L88 62 L84 68 L77 69 L75 80 L53 80 L51 69 L43 68 L40 63 L43 57 Z");
  ctx.strokeStyle = "#291917";
  ctx.lineWidth = 6;
  ctx.stroke(head);
  ctx.fillStyle = down(20, 60, "#b5ac9e", "#808679", "#595d56", "#a79e87");
  ctx.fill(head);
  line("#d7ceb2", 2, 44, 37, 48, 30, 56, 25, 67, 24);
  face("#241e1c", 44, 46, 60, 49, 59, 57, 51, 60, 45, 57);
  face("#241e1c", 84, 46, 68, 49, 69, 57, 77, 60, 83, 57);
  face("#393026", 64, 55, 59, 65, 69, 65);
  for (let x = 56; x <= 72; x += 4) line("#383632", 1.5, x, 71, x, 80);
  rect("#494035", 53, 74, 22, 1);
}

const greenWall = "#20251b";
function tube(ctx: Context, id: number, b: Brushes) {
  const { rect, across, line, face, down, wear } = b;
  const brass = ["#513315", "#90701c", "#d5a428", "#f2d738", "#feea75", "#f5cb2e", "#c3971d",
    "#a67a19", "#906518", "#714819", "#4a321a", "#83591e"];
  // 同一根管的弯头分四格，圆弧末端与直管的横向明暗逐点衔接。
  if ([26, 28, 19, 27, 34, 36].includes(id)) {
    ctx.translate(id === 28 || id === 19 || id === 36 ? -64 : 0, id === 26 || id === 28 ? 0 : -64);
    rect("#181810", 28, 16, 87, 65);
    rect(down(17, 63, "#94712e", "#656033", "#342b19"), 29, 17, 84, 61);
    rect("#201d18", 34, 21, 76, 56);
    for (const x of [38, 105]) b.pin(x, 25, "#bea454");
    b.disc("#110d09", 64, 58, 33);
    b.disc("#685326", 64, 58, 30);
    b.disc("#1f1d0d", 64, 58, 26);
    const light = ctx.createRadialGradient(64, 89, 8, 64, 89, 56);
    brass.forEach((p, i) => light.addColorStop(i / (brass.length - 1), p));
    for (const width of [55, 48]) {
      ctx.strokeStyle = width === 55 ? "#24180c" : light;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(64, 89, 32, -Math.PI / 2, 0);
      ctx.stroke();
    }
    rect("#24180c", 69, 89, 54, 39);
    rect(across(72, 48, ...brass), 72, 88, 48, 40);
    for (const x of [61, 66]) line("#4e361ac0", 2, x, 33, x, 82);
    rect("#28180e", 68, 112, 56, 12);
    rect(across(68, 56, "#734c21", "#ffee76", "#bd921c", "#574021"), 68, 113, 56, 7);
    rect("#ffe687", 72, 113, 33, 1);
    wear(19, 76, 63, 32, 55, 46, 1);
    if (id === 36) face("#432919", 87, 63, 104, 63, 98, 68, 89, 71, 92, 67);
    return;
  }
  rect("#17120d", 4, 0, 55, 64);
  rect(across(8, 48, ...brass), 8, 0, 48, 64);
  wear(id, 10, 0, 42, 64, 90, 2);
  if (id === 7 || id === 14) {
    if (id === 14) { ctx.translate(64, 0); ctx.scale(-1, 1); }
    face("#332515", 8, 15, 13, 22, 17, 19, 16, 27, 23, 29, 16, 33, 13, 46, 8, 48);
    line("#ffe683", 2, 9, 49, 14, 46, 17, 34, 23, 30);
    line("#493014", 1, 11, 23, 17, 29, 28, 25);
  }
}

function factory(ctx: Context, id: number, b: Brushes) {
  const { rect, face, wear, across, down, line, pin } = b;
  rect(greenWall);
  if ([17, 18, 21, 39].includes(id)) return warning(ctx, id, b);
  if (id === 6 || id === 7 || id === 14) return tube(ctx, id, b);
  if (id === 15) rect(down(0, 64, "#1e2818", "#253416", "#192118"));
  if ([0, 1, 3, 4, 24, 27, 32].includes(id)) {
    // 踏板上半格。右侧和左侧的斜切口与下半格分别对齐，梯子保留原来的接头。
    const l = id === 4 ? 5 : 0;
    const r = id === 3 ? 42 : id === 24 || id === 32 ? 22 : 64;
    face(down(3, 26, "#41492b", "#576332", "#858459", "#c9d785"), l, 4, r, 4, r + 3, 29, l ? l + 2 : 0, 29);
    rect("#dbe694", l + 1, 24, r - l, 3);
    rect("#302319", l ? l + 3 : 0, 29, r - l, 7);
    face(down(36, 28, "#887431", "#acab54", "#b6b25d", "#a6af59"),
      l + 3, 36, r + 4, 36, r + 8, 64, l + 9, 64);
    if (!l) rect(down(36, 28, "#887431", "#acab54", "#b6b25d", "#a6af59"), 0, 36, 10, 28);
    line("#e5dd83", 1, l + 4, 39, r + 4, 39);
    for (let x = l + 4; x < r - 1; x += 8) line("#433e24a6", 1, x, 17, x + 2, 21);
    wear(id, l + 3, 6, r - l - 5, 19, 27, 3);
    wear(id, l + 8, 40, r - l - 9, 23, 66, 4);
    if (id === 1) {
      face("#751c16", 2, 20, 21, 22, 38, 14, 40, 20, 60, 17, 49, 26, 42, 25, 37, 38, 30, 28, 22, 34, 20, 25);
      b.disc("#81301b", 15, 16, 2);
      b.disc("#6e1c13", 51, 29, 3);
    }
  }
  if ([5, 8, 10, 11, 12, 16, 22, 38].includes(id)) {
    const l = id === 12 || id === 38 ? 9 : 0, r = id === 11 || id === 22 ? 50 : 64;
    face(down(0, 30, "#a6af59", "#c0b362", "#93a350"), l, 0, r, 0, r + 7, 29, l + 8, 29);
    if (!l) rect(down(0, 30, "#a6af59", "#c0b362", "#93a350"), 0, 0, 10, 29);
    const start = l === 0 ? 0 : l + 6;
    rect("#343416", start, 29, r - l, 10);
    rect("#d8e599", start, 27, r - l, 4);
    rect(down(37, 20, "#22201a", "#313522", "#1c2017"), start, 37, r - l, 19);
    rect("#656d36", start, 56, r - l, 2);
    for (let x = l + 7; x < r - 2; x += 12) line("#484329", 3, x, 40, x - 7, 52);
    wear(id, l + 8, 1, r - l - 9, 25, 83, 3);
    if (id === 5 || id === 10) {
      const w = id === 5 ? 55 : 19, h = id === 5 ? 19 : 8;
      rect("#443016", 32 - w / 2, 0, w, h);
      rect(across(8, 48, "#543d17", "#a7781c", "#d8ac26", "#7b551a", "#48331b"), 32 - w / 2 + 3, 0, w - 6, h - 5);
      rect("#fbdd74", 32 - w * 0.35, h, w * 0.65, 2);
      if (id === 5) {
        rect(down(9, 7, "#6e4e19", "#c69d40", "#37241b"), 6, 9, 52, 7);
        for (const x of [10, 51]) pin(x, 12, "#f3bf5a", 1.5);
      }
    }
  }
  if (id === 15 || id === 16 || id === 22 || id === 38) {
    const top = id === 15 ? 0 : 22;
    for (const x of [4, 52]) {
      rect("#141814", x - 2, top, 12, 64);
      rect(across(x, 8, "#6d7137", "#e8ed91", "#9da855", "#4e542e"), x, top, 8, 64);
    }
    rect("#101811", 4, 48, 56, 13);
    rect(down(49, 10, "#ecf7a0", "#c4d365", "#708437", "#45532c"), 4, 49, 56, 10);
    for (const x of [8, 56]) pin(x, 54, "#f0eca9", 1.7);
    return;
  }
  if (id === 25 || id === 24 || id === 32) {
    const l = id === 25 ? 0 : id === 24 ? 9 : 28;
    face(across(l, 24, "#47502c", "#adb36a", "#737741", "#ada94c"), l - 7, 0, 39, 0, 39, 64, l + (id === 24 ? 12 : 1), 64);
    rect("#272012", 39, 0, 18, 64);
    rect("#b78e1e", 38, 0, 3, 64);
    rect("#524322", 51, 0, 3, 64);
    return;
  }
  if ([26, 27, 28, 34, 19, 36].includes(id)) return tube(ctx, id, b);
  if (id === 9 || id === 44 || id === 40 || id === 42) {
    const open = id === 9 || id === 44;
    rect(open ? "#171b12" : "#242b1b");
    if (id === 9 || id === 42) line("#544b25", 3, 4, 0, 22, 29, 22, 33, 4, 64);
    if (id === 44 || id === 42) line("#554e29", 3, 40, 0, 57, 29, 57, 33, 40, 64);
    if (!open) {
      const x = id === 40 ? 42 : -22;
      for (const y of [7, 39]) {
        rect("#171a12", x, y, 40, 6);
        rect("#665826", x, y, 40, 2);
      }
      rect("#131812", id === 40 ? 29 : 24, 0, 2, 64);
    }
    return;
  }
  if (id === 2 || id === 45) {
    rect(across(0, 64, "#393022", "#232822", "#293119", "#1a221b"));
    for (const x of [5, 37]) {
      rect("#141a12", x - 2, 0, 10, 64);
      rect("#65632b", x, 0, 3, 64);
    }
    if (id === 45) {
      rect("#131814", 12, 1, 39, 61);
      rect(down(5, 48, "#816b2b", "#574922", "#43361d"), 15, 4, 32, 53);
      rect("#2d2018", 19, 9, 25, 45);
      for (const y of [16, 33]) {
        rect("#7d1f15", 23, y, 17, 8);
        rect("#b83a1e", 24, y + 1, 14, 1);
      }
      for (const y of [7, 55]) pin(17, y, "#988141", 1.3);
    }
    return;
  }
  if (id === 20 || id === 23 || id === 31) {
    for (const y of [16, 47]) {
      rect(down(y, 10, "#a5924a", "#78632a", "#402f1a", "#182019"), 0, y, 64, 10);
      if ((id === 31 && y === 16) || (id !== 31 && y === 47)) {
        const x = y === 16 ? 32 : 17;
        rect(across(x, 9, "#51401b", "#c6a447", "#695524", "#31230e"), x, y - 4, 9, 17);
      }
    }
    return;
  }
  if (id === 43 || id === 37) {
    rect(down(1, 60, "#17241a", "#222b1a", "#323e25"));
    if (id === 43) {
      rect(down(5, 12, "#8d7942", "#554620", "#282516"), 0, 4, 64, 12);
      rect("#181517", 0, 39, 64, 9);
      rect("#68753c", 0, 44, 64, 3);
    } else {
      for (let x = 7; x < 62; x += 13) line("#30351e", 4, x, 10, x - 4, 40);
      rect("#495023", 0, 58, 64, 3);
    }
    wear(id, 0, 14, 63, 40, 75, 2);
    return;
  }
  if ([13, 30, 33, 35, 41, 46, 47].includes(id)) {
    rect(down(1, 63, "#313a2a", "#292e1d", "#22231a"));
    line("#3d4628", 2, 3, 58, 3, 2, 61, 2);
    line("#101c17", 2, 62, 3, 62, 62, 3, 62);
    const inverse = id === 41 || id === 47;
    const l = inverse ? 14 : 3, r = inverse ? 58 : 48;
    if (id === 13 || id === 30) {
      rect("#151d12", 4, 4, 56, 56);
      rect(down(8, 50, "#4d4d22", "#2a331b"), 7, 8, 51, 49);
      line("#97752a", 3, 6, 59, 6, 6, 59, 6);
      if (id === 30) {
        rect("#162015", 6, 13, 29, 38);
        line("#725d29", 3, 6, 51, 6, 24, 17, 24);
        rect("#3c331a", 21, 26, 7, 20);
      } else {
        for (const x of [12, 44]) rect("#76632a", x, 43, 9, 16);
      }
    } else if (id !== 35) {
      line("#151913", 5, l, inverse ? 55 : 7, r, inverse ? 10 : 56);
      line("#485033", 2, l, inverse ? 52 : 4, r, inverse ? 7 : 53);
    }
    if (id === 46) line("#796131", 4, 10, 39, 10, 52, 59, 52);
    if (id === 47) {
      face("#43231c85", 3, 35, 11, 27, 17, 33, 22, 28, 29, 40, 22, 35, 15, 47, 9, 41);
      line("#582a1e", 1, 17, 37, 14, 53);
    }
    if (id === 33 || id === 41) {
      rect("#171a15", 4, 0, 5, 64);
      rect("#4e4a23", 4, 0, 2, 64);
    }
    pin(9, 9, "#737247", 1.8);
    pin(55, 55, "#5c6235", 1.8);
    wear(id, 3, 5, 57, 54, 80, 2);
  }
}

export function industrial(ctx: CanvasRenderingContext2D, atlas: number): void {
  const b = brushes(ctx);
  const cols = ctx.canvas.width / 64;
  for (let id = 0; id < cols * ctx.canvas.height / 64; id++) {
    // 原包第 4、5 关没有引用这三格。
    if (atlas === 5 && [13, 40, 51].includes(id)) continue;
    ctx.save();
    ctx.translate((id % cols) * 64, Math.floor(id / cols) * 64);
    ctx.beginPath();
    ctx.rect(0, 0, 64, 64);
    ctx.clip();
    if (atlas === 5) ruins(id, b);
    if (atlas === 6) factory(ctx, id, b);
    ctx.restore();
  }
}
