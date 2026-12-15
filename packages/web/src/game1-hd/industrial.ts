// 一代 image.bin 的后两张地形图。编号按原图集从左到右，每格 16×16，
// 在 64×64 的局部坐标系内作画。跨格的构件共用同一条路径，交给格边裁剪。
type Paint = string | CanvasGradient;
type Context = CanvasRenderingContext2D;

function brushes(ctx: Context, materials: HTMLImageElement, seed: number) {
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
  // 厚涂稿的四块原料依次是红砖、水泥、钢板、黄铜。每个构件按自身宽高
  // 截取同尺度的笔触，切角处沿上一条轮廓裁去余料，不让材质漫入暗洞。
  function surface(kind: "brick" | "cement" | "steel" | "brass", alpha: number,
    x = 0, y = 0, w = 64, h = 64, clip = false) {
    const half = materials.width / 2;
    const u = kind === "cement" || kind === "brass" ? half : 0;
    const v = kind === "steel" || kind === "brass" ? half : 0;
    const a = Math.abs(seed * 193 + x * 23 + y * 35);
    const b = Math.abs(seed * 107 + x * 17 + y * 61);
    const sx = u + 10 + a % (half - w * 3 - 20);
    const sy = v + 10 + b % (half - h * 3 - 20);
    ctx.save();
    if (clip) ctx.clip();
    ctx.globalAlpha = alpha;
    ctx.drawImage(materials, sx, sy, w * 3, h * 3, x, y, w, h);
    ctx.restore();
  }
  // 每个图块只生成一次。凿痕、磨损和氧化斑固定在砖石或金属表面，卷动时不闪动。
  function wear(key: number, x: number, y: number, w: number, h: number, count: number, length: number) {
    let s = key * 277 + 13 + seed * 13687;
    function next() {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    }
    for (let i = 0; i < count; i++) {
      const u = Math.floor(x + w * next()), v = Math.floor(y + h * next());
      const l = 1 + Math.floor(length * next());
      rect(next() < 0.5 ? "#fff3b12c" : "#14090939", u, v, l, 1);
    }
  }
  return { rect, line, face, disc, pin, wear, down, across, surface, seed };
}

type Brushes = ReturnType<typeof brushes>;
const shadow = "#0c070b";
const sky = "#311042";

// 暮色砖墙。原图上下两排砖错开半块，缺口的折角由各块单独指定。
function ruins(id: number, b: Brushes) {
  const { rect, line, face, disc, pin, wear, down, across, surface } = b;
  rect(shadow);
  surface("cement", .042);
  function block(x: number, y: number, w: number, h: number, burnt = false) {
    const edge = x + w, base = y + h;
    const color = burnt ? ["#76503b", "#522d1f", "#301818"] :
      (id + x + y) % 3 === 0 ? ["#88624a", "#695041", "#48362e"] : ["#856850", "#59493c", "#42322b"];
    const nick = x + w * (.24 + Math.abs(x + y + b.seed) % 13 * .038);
    face(down(y, h, ...color), x, y + 3, x + 3, y, nick - 3, y, nick, y + 1.7, nick + 2, y,
      edge - 4, y, edge, y + 3, edge - 1, base - 4, edge - 4, base, nick + 3, base - 1,
      x + 3, base, x, base - 3);
    surface(burnt ? "brick" : "cement", burnt ? .42 : .85, x, y, w, h, true);
    line(burnt ? "#865336" : "#ba8256", 1.6, x + 1, y + 4, x + 4, y + 1, nick - 3, y + 1, nick, y + 2.8);
    line(burnt ? "#985931" : "#ffc07ea3", 1.2, nick + 3, y + 1, edge - 4, y + 1, edge - 2, y + 3);
    line("#321511b3", 2, x + 3, base - 1, nick, base - 2, edge - 4, base - 1, edge - 1, base - 4, edge - 1, y + 4);
    line("#ffc57c36", 1, x + 1, y + 4, x + 1, base - 5);
    const ridge = Math.floor(w * (0.3 + ((id * 5 + x + y) % 8) / 31));
    face("#bd866126", x + 3, y + 3, x + ridge, y + 3, x + ridge + 5, y + 6, x + 10, y + 8, x + 1, y + h * 0.45);
    face("#33190e44", x + 1, base - 6, x + w * 0.24, base - 8, x + w * 0.41, base - 5, edge - 2, base - 10, edge - 3, base - 2, x + 3, base - 2);
    rect(down(y, h, burnt ? "#1b080257" : "#211d100f", burnt ? "#1003029b" : "#23111788"), x, y, w, h);
    wear(id * 19 + x + y, x + 2, y + 1, w - 6, h - 4, Math.ceil(w * h / 95), 2);
    if (w > 24 && (y + b.seed + x) % 5 === 0) {
      const u = x + 6 + ((b.seed * 17 + y) % (w - 19));
      face("#2c181692", u, y, u + 5, y + 4, u + 8, y);
      line("#edb47974", 1, u + 5, y + 4, u + 8, y);
      line("#20101799", 1, u + 5, y + 4, u + 2, y + 9, u + 5, y + 11);
    }
  }
  function ladder() {
    for (const x of [4, 48]) {
      rect(across(x, 11, "#9d592e", "#e7bd7c", "#b5763f", "#704632", "#39231b"), x, 0, 11, 64);
      surface("cement", .38, x, 0, 11, 64);
      line("#42291998", 1, x + 6, 4, x + 5, 14, x + 7, 20, x + 6, 33);
      line("#f6c47bb3", 1, x + 2, 40, x + 3, 54, x + 2, 60);
      rect("#3d2319", x, 42, 11, 4);
    }
    if (id === 11 || id === 37) {
      rect(down(0, 14, "#9a866a", "#ffe5b1", "#bd9162"), 0, 0, 64, 14);
      surface("cement", .34, 0, 0, 64, 14);
      rect("#4a3322", 15, 13, 33, 3);
    }
    rect("#2d1c15", 0, 28, 61, 16);
    rect(down(29, 12, "#ffedbd", "#e3af65", "#c68e4c", "#724427"), 0, 29, 60, 12);
    surface("brass", .34, 0, 29, 60, 12);
    rect("#fff2c7", 2, 30, 56, 1);
    for (const x of [10, 53]) pin(x, 35, "#ffe6aa", 2.3);
    wear(id, 14, 32, 34, 6, 10, 4);
  }
  if ([11, 12, 37].includes(id)) return ladder();
  if ([3, 4, 5].includes(id)) {
    const x = id === 3 ? 4 : 0, w = id === 4 ? 64 : 60;
    rect(down(0, 56, "#baa686", "#938468", "#76634e", "#584b3c"), x, 0, w, 54);
    surface("cement", .88, x, 0, w, 54);
    rect(down(17, 35, "#1e130984", "#ddbc783a", "#7c602c15", "#22161180"), x, 17, w, 35);
    rect("#3a2319", x, 52, w, 5);
    rect("#594335", x, 14, w, 5);
    rect(down(0, 14, "#927b5c", "#fce4b1", "#d9bb8b"), x, 0, w, 14);
    surface("cement", .38, x, 0, w, 14);
    rect("#ffefcb", x, 6, w, 2);
    if (id === 3) rect("#ebd1a4", 4, 8, 4, 41);
    if (id === 5) rect("#423028", 56, 8, 4, 46);
    wear(id, x + 2, 2, w - 6, 49, 43, 2);
    face("#35231632", x + 3, 46, x + 23, 41, x + 28, 44, x + w - 4, 39, x + w - 4, 50, x + 3, 51);
    if (b.seed % 5 < 2) {
      const nick = 8 + b.seed % 37;
      face("#4f352461", nick, 14, nick + 3, 21, nick + 8, 24, nick + 14, 14);
      line("#ffe69a63", 1, nick + 3, 21, nick + 8, 25, nick + 13, 19);
    }
    return;
  }
  if (id === 48 || id === 34 || id === 49) {
    rect(sky);
    if (id === 34) {
      disc(down(1, 62, "#4b1d4f", "#713050", "#612442"), 32, 32, 31);
      surface("cement", .19, 0, 0, 64, 64, true);
      face("#3110427f", 1, 24, 16, 6, 30, 1, 26, 6, 29, 13, 17, 23, 15, 29, 4, 34);
    }
    if (id === 49) {
      rect(down(0, 64, sky, "#421841", "#5e1b36", "#862327"));
      line("#20102a57", 2, 0, 11, 64, 11);
      line("#cd3c2c53", 2, 0, 51, 64, 51);
    }
    return;
  }
  if (id === 2 || id === 10 || id === 24) {
    rect(down(0, 64, "#862327", "#ae2119", "#c52c1e", "#ad2817", "#64202a"));
    surface("brick", .26, 0, 6, 64, 48);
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
      surface("brass", .42, 11, 14, 40, 40, true);
      disc("#321b14", 31, 33, 15.5);
      face(down(31, 15, "#ffeeb0", "#edaa53", "#9e542b"), 15, 31, 47, 31, 43, 41, 36, 45, 25, 45, 18, 40);
      surface("brass", .28, 15, 31, 32, 14, true);
      line("#f9dfaaca", 1.5, 20, 36, 23, 39, 29, 40);
      rect("#27151a", 11, 29, 40, 4);
      line("#f0b15d", 1.5, 16, 24, 20, 19, 26, 16);
    }
    return;
  }
  if (id === 23 || id === 50) {
    rect(down(3, 18, "#ffe4b9", "#a3724e", "#764633"), 0, 3, 64, 17);
    surface("cement", .34, 0, 3, 64, 17);
    rect("#ecc295", 0, 5, 64, 2);
    if (id === 23) {
      rect("#dfb480", 9, 4, 33, 13);
      for (let x = 12; x <= 36; x += 6) line("#824b39", 2, x, 6, x + 4, 11, x, 15);
    } else {
      // 围栏下沿连续的空心砖，每块的两侧都要露出空隙。
      for (const x of [10, 39]) {
        rect(down(22, 21, "#c99460", "#895939", "#4b2418"), x, 24, 24, 18);
        surface("cement", .41, x, 24, 24, 18);
        line("#fac88795", 1.6, x + 1, 37, x + 1, 25, x + 20, 25);
        line("#381b13", 2, x + 21, 28, x + 21, 38);
      }
    }
    if (id === 23) {
      block(-12, 24, 39, 17, true);
      block(31, 24, 40, 17, true);
    }
    rect(down(44, 4, "#e5b97e", "#805232"), 0, 44, 64, 5);
    wear(id, 0, 4, 62, 14, 43, 2);
    return;
  }
  if (id === 32 || id === 33 || id === 39 || id === 45) {
    rect(down(0, 60, "#98795e", "#cbb08b", "#8c7158"), 0, 2, 64, 58);
    surface("cement", .8, 0, 2, 64, 58);
    rect(down(3, 57, "#ddad687b", "#e5a96b49", "#160e1080"), 0, 2, 64, 58);
    rect("#edc88e", 0, 4, 64, 2);
    wear(id, 0, 7, 62, 52, 55, 2);
    if (id === 32) {
      for (const x of [23, 44]) {
        line("#efd3a2", 3, x - 1, 28, x - 4, 35, x + 2, 43, x + 1, 49, x + 13, 60);
        line("#462a1d", 3, x, 28, x - 3, 35, x + 3, 43, x + 2, 49, x + 14, 60);
      }
    }
    if (id === 39) {
      face(shadow, 63, 10, 56, 13, 47, 24, 43, 23, 38, 28, 22, 31, 7, 44, 18, 60, 44, 60, 55, 39);
      line("#efd3a286", 1.6, 11, 43, 23, 32, 39, 29, 43, 24, 48, 25, 57, 14);
      line("#462918", 2, 39, 29, 35, 18, 26, 15);
      block(22, 33, 27, 8);
      block(13, 44, 30, 14, true);
    }
    if (id === 45) {
      face(shadow, 64, 6, 46, 8, 36, 26, 21, 29, 23, 50, 34, 60, 64, 60);
      block(44, 12, 23, 14, true);
      block(27, 32, 33, 24, true);
      line("#221411", 2, 42, 19, 20, 9, 13, 14);
    }
    return;
  }
  if (id <= 1 || id === 8 || id === 9 || id === 16 || id === 17) {
    // 第四、五关共用的路面。上层枕条和下层砖缝各自错位，保持两行之间的亮沿连续。
    if (id < 2) {
      face(down(4, 23, "#492016", "#825034", "#c8975e", "#482519", "#230e0d"),
        3, 4, 58, 4, 65, 15, 65, 26, 12, 26, 12, 16);
      surface("brick", .25, 3, 4, 61, 22, true);
      line("#c08b54", 2, 12, 12, 57, 12, 60, 15);
      line("#f8d69691", 2, 19, 13, 29, 13, 32, 14, 44, 14);
      rect(down(32, 28, "#5b2c1f", "#55231a", "#70503b", "#8d6448", "#e2b984"), 0, 32, 64, 28);
      surface("cement", .39, 0, 32, 64, 27);
      rect("#58201d", 0, 36, 64, 3);
      rect("#d89957", 0, 56, 64, 3);
      line("#f2dcc1", 2, 13, 58, 32, 58, 34, 57, 46, 57);
      if (id === 0) {
        face("#361211", 24, 32, 32, 32, 56, 60, 46, 60);
        line("#210f0e", 2.5, 27, 32, 49, 59);
        line("#eab07780", 1.4, 22, 34, 42, 56);
      }
      wear(id, 0, 38, 63, 19, 24, 4);
    } else if (id < 10) {
      rect(down(4, 20, "#6b201d", "#a67e60", "#72472e", "#cd915a"), 0, 4, 64, 20);
      surface("cement", .48, 0, 4, 64, 20);
      rect("#c59676", 0, 21, 64, 2);
      line("#eec39d", 1.2, 34, 9, 47, 9, 50, 11, 63, 11);
      rect(down(28, 31, "#ba8262", "#754330", "#522214", "#3f1d14", "#291612"), 0, 28, 64, 31);
      surface("brick", .19, 0, 28, 64, 27);
      rect("#b57f608c", 0, 28, 64, 2);
      if (id === 8) {
        face("#361410", 13, 4, 25, 4, 40, 24, 31, 24);
        line("#1a0a09", 3, 17, 4, 32, 23);
        line("#d2996c91", 1.1, 26, 5, 40, 21);
      } else {
        face("#380d14", 0, 28, 6, 28, 20, 49, 55, 53, 8, 53);
        line("#220e11", 3, 0, 29, 11, 47);
        line("#af60448c", 1.4, 7, 29, 16, 41);
      }
      wear(id, 1, 5, 63, 43, 32, 3);
    } else {
      const x = id === 16 ? -11 : 12;
      face(down(0, 34, "#75503f", "#542920", "#321817"), x, 0, x + 58, 0, x + 72, 23, x + 19, 28);
      surface("brick", .24, 0, 0, 64, 28, true);
    }
    return;
  }
  if ([14, 15, 19, 20].includes(id)) {
    const edge = id === 14 ? [0, 26, 12, 16, 18, 16, 25, 8, 38, 4, 57, 4, 64, 8] :
      id === 15 ? [0, 8, 19, 14, 25, 11, 39, 6, 64, 3] :
      id === 19 ? [0, 0, 23, 6, 44, 5, 56, 0, 64, 2] :
      [0, 2, 10, 14, 15, 22, 16, 38, 30, 42, 37, 40, 54, 50, 64, 59];
    face(sky, 0, 0, ...edge, 64, 0);
    line("#342017", 7, ...edge.map((v, i) => i % 2 ? v + 3 : v));
    line("#311514", 5, ...edge);
    line("#67412c", 2, ...edge);
    line("#ba7649", 1, ...edge.slice(2, 8));
    for (let i = 2; i < edge.length - 2; i += 4) {
      const x = edge[i], y = edge[i + 1];
      face("#321a17", x - 4, y, x + 2, y - 2, x + 5, y, x + 3, y + 6, x - 3, y + 3);
      line("#855237", 1.4, x - 4, y, x + 2, y - 2, x + 5, y);
    }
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
  if (id === 6) {
    block(0, 39, 34, 22);
    block(39, 30, 29, 30);
    face("#43251d", 43, 22, 61, 4, 66, 6, 66, 22);
    return;
  }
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
  const { rect, line, disc, pin, down, wear, face, surface } = b;
  ctx.translate(id === 39 || id === 18 ? -64 : 0, id === 17 || id === 18 ? -64 : 0);
  rect("#191915", 0, 0, 128, 128);
  rect(down(4, 120, "#aa4431", "#691e1c", "#411621", "#321414"), 5, 5, 118, 118);
  rect(down(8, 114, "#781c15", "#5d1716", "#49131c", "#361923"), 9, 9, 110, 110);
  surface("brick", .44, 6, 6, 116, 116);
  rect(down(6, 116, "#51050fd1", "#4000167c", "#100815b8"), 6, 6, 116, 116);
  rect("#b43d22", 9, 6, 111, 2);
  face("#170d1661", 5, 20, 12, 25, 8, 33, 11, 35, 5, 44);
  face("#170d164f", 122, 58, 114, 63, 120, 63, 116, 70, 122, 76);
  for (const x of [14, 114]) for (const y of [14, 114]) pin(x, y, "#c07a47", 2.75);
  wear(33, 9, 10, 106, 108, 240, 3);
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
  ctx.save();
  ctx.clip(head);
  surface("cement", .37, 37, 19, 56, 65);
  face("#eee2b452", 38, 26, 59, 18, 53, 28, 43, 46, 32, 47);
  face("#0e1717a6", 90, 35, 81, 45, 85, 62, 76, 66, 73, 75, 89, 82);
  line("#442a27b8", 1.2, 68, 20, 60, 30, 65, 32, 61, 38);
  ctx.restore();
  line("#d7ceb2", 2, 44, 37, 48, 30, 56, 25, 67, 24);
  face("#241e1c", 44, 46, 60, 49, 59, 57, 51, 60, 45, 57);
  face("#241e1c", 84, 46, 68, 49, 69, 57, 77, 60, 83, 57);
  face("#393026", 64, 55, 59, 65, 69, 65);
  for (let x = 56; x <= 72; x += 4) line("#383632", 1.5, x, 71, x, 80);
  rect("#494035", 53, 74, 22, 1);
}

const greenWall = "#202208";
function tube(ctx: Context, id: number, b: Brushes) {
  const { rect, across, line, face, down, wear, surface } = b;
  const brass = ["#453114", "#856719", "#ebbd37", "#f8ed72", "#e8d85b", "#dbbd37", "#b49227",
    "#93731c", "#715219", "#573610", "#452917", "#876221"];
  // 同一根管的弯头分四格，圆弧末端与直管的横向明暗逐点衔接。
  if ([26, 28, 19, 27, 34, 36].includes(id)) {
    ctx.translate(id === 28 || id === 19 || id === 36 ? -64 : 0, id === 26 || id === 28 ? 0 : -64);
    rect("#181810", 28, 16, 87, 65);
    rect(down(17, 63, "#94712e", "#656033", "#342b19"), 29, 17, 84, 61);
    surface("brass", .26, 29, 17, 84, 61);
    rect("#201d18", 34, 21, 76, 56);
    for (const x of [38, 105]) b.pin(x, 25, "#bea454");
    b.disc("#110d09", 64, 58, 33);
    b.disc("#685326", 64, 58, 30);
    b.disc(across(38, 24, "#120e07", "#281d0f", "#9c762a"), 64, 58, 26);
    surface("brass", .22, 37, 32, 54, 52, true);
    line("#cba14b91", 1.4, 36, 56, 37, 49, 42, 40, 46, 36, 52, 33);
    line("#1f1609", 2, 44, 71, 52, 78, 58, 79);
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
    ctx.save();
    ctx.clip(new Path2D("M64 32A56 56 0 0 1 120 88V128H72V88A8 8 0 0 0 64 80Z"));
    surface("brass", .42, 64, 32, 56, 96);
    surface("steel", .14, 64, 32, 56, 96);
    face("#34230b66", 70, 33, 84, 38, 94, 45, 83, 43, 79, 39, 74, 40);
    line("#f9d87395", 1.6, 78, 47, 86, 50, 88, 54, 92, 56);
    line("#51370a9a", 1.1, 103, 60, 107, 67, 107, 71, 110, 74);
    ctx.restore();
    line("#ffeb7991", 2, 66, 42, 76, 43, 88, 50, 96, 57);
    line("#644311b5", 1.5, 83, 50, 89, 57, 87, 58, 90, 60);
    line("#fff69d91", 1, 87, 89, 87, 108);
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
  surface("brass", .39, 8, 0, 48, 64);
  surface("steel", .14, 8, 0, 48, 64);
  const scratch = b.seed % 37;
  line("#fff69d91", 1.4, 23, scratch + 2, 23, scratch + 17, 22, scratch + 23);
  line("#5437166b", 1, 29, scratch + 14, 33, scratch + 12, 36, scratch + 7);
  line("#ebce68ab", 1, 29, scratch + 15, 33, scratch + 13, 36, scratch + 8);
  line("#fad76a54", 1.2, 52, 27, 52, 62);
  wear(id, 10, 0, 42, 64, 46, 2);
  if (id === 7 || id === 14) {
    if (id === 14) { ctx.translate(64, 0); ctx.scale(-1, 1); }
    face("#332515", 8, 15, 13, 22, 17, 19, 16, 27, 23, 29, 16, 33, 13, 46, 8, 48);
    line("#ffe683", 2, 9, 49, 14, 46, 17, 34, 23, 30);
    line("#493014", 1, 11, 23, 17, 29, 28, 25);
  }
}

function factory(ctx: Context, id: number, b: Brushes) {
  const { rect, face, wear, across, down, line, pin, surface } = b;
  rect(greenWall);
  if ([17, 18, 21, 39].includes(id)) return warning(ctx, id, b);
  if (id === 6 || id === 7 || id === 14) return tube(ctx, id, b);
  if (id === 15) rect(down(0, 64, "#1e2818", "#253416", "#192118"));
  surface("steel", .25);
  if ([0, 1, 3, 4, 24, 27, 32].includes(id)) {
    // 踏板上半格。右侧和左侧的斜切口与下半格分别对齐，梯子保留原来的接头。
    const l = id === 4 ? 5 : 0;
    const r = id === 3 ? 42 : id === 24 || id === 32 ? 22 : 64;
    face(down(3, 26, "#41492b", "#576332", "#858459", "#c9d785"), l, 4, r, 4, r + 3, 29, l ? l + 2 : 0, 29);
    surface("steel", .49, l, 4, r - l + 3, 25, true);
    rect("#dbe694", l, 24, r - l, 3);
    rect("#302319", l ? l + 3 : 0, 29, r - l, 7);
    face(down(36, 28, "#887431", "#acab54", "#b6b25d", "#a6af59"),
      l ? l + 3 : 0, 36, r + 4, 36, r + 8, 64, l ? l + 9 : 0, 64);
    surface("brass", .35, l, 36, r - l + 8, 28, true);
    surface("cement", .43, l, 36, r - l + 8, 28, true);
    if (b.seed % 5 < 2 && r - l > 30) {
      const mark = l + b.seed % (r - l - 18);
      line("#443b1b83", 1.3, mark + 4, 50, mark + 9, 52, mark + 14, 51);
      line("#ead9899e", 1.3, mark + 4, 52, mark + 9, 54, mark + 14, 53);
    }
    line("#e5dd83", 1, l + 4, 39, r + 4, 39);
    for (let x = l + 4; x < r - 1; x += 8) line("#433e24a6", 1, x, 17, x + 2, 21);
    wear(id, l + 3, 6, r - l - 5, 19, 27, 3);
    wear(id, l + 8, 40, r - l - 9, 23, 33, 3);
    if (id === 1) {
      face("#751c16", 2, 20, 21, 22, 28, 17, 30, 19, 38, 14, 40, 20, 60, 17, 49, 26, 42, 25, 37, 38, 30, 28, 22, 34, 20, 25);
      surface("brick", .4, 2, 14, 58, 24, true);
      line("#510b15", 1.5, 40, 25, 35, 33, 37, 35, 35, 41);
      b.disc("#81301b", 15, 16, 2);
      b.disc("#6e1c13", 51, 29, 3);
    }
  }
  if ([5, 8, 10, 11, 12, 16, 22, 38].includes(id)) {
    const l = id === 12 || id === 38 ? 9 : 0, r = id === 11 || id === 22 ? 50 : 64;
    face(down(0, 30, "#a6af59", "#c0b362", "#93a350"), l, 0, r, 0, r + 7, 29, l ? l + 8 : 0, 29);
    surface("brass", .32, l, 0, r - l + 7, 29, true);
    surface("cement", .43, l, 0, r - l + 7, 29, true);
    const start = l === 0 ? 0 : l + 6;
    rect("#343416", start, 29, r - l, 10);
    rect("#d8e599", start, 27, r - l, 4);
    rect(down(37, 20, "#22201a", "#313522", "#1c2017"), start, 37, r - l, 19);
    surface("steel", .4, start, 37, r - l, 19);
    rect("#656d36", start, 56, r - l, 2);
    for (let x = l + 7; x < r - 2; x += 12) line("#484329", 3, x, 40, x - 7, 52);
    wear(id, l + 8, 1, r - l - 9, 25, 29, 3);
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
      surface("steel", .23, x, top, 8, 64);
    }
    rect("#101811", 4, 48, 56, 13);
    rect(down(49, 10, "#ecf7a0", "#c4d365", "#708437", "#45532c"), 4, 49, 56, 10);
    surface("brass", .23, 4, 49, 56, 10);
    for (const x of [8, 56]) pin(x, 54, "#f0eca9", 1.7);
    return;
  }
  if (id === 25 || id === 24 || id === 32) {
    const l = id === 25 ? 0 : id === 24 ? 9 : 28;
    face(across(l, 24, "#47502c", "#adb36a", "#737741", "#ada94c"), l - 7, 0, 39, 0, 39, 64, l + (id === 24 ? 12 : 1), 64);
    surface("steel", .37, l - 7, 0, 48 - l, 64, true);
    rect("#272012", 39, 0, 18, 64);
    rect("#b78e1e", 38, 0, 3, 64);
    rect("#524322", 51, 0, 3, 64);
    return;
  }
  if ([26, 27, 28, 34, 19, 36].includes(id)) return tube(ctx, id, b);
  if (id === 9 || id === 44 || id === 40 || id === 42) {
    const open = id === 9 || id === 44;
    rect(open ? "#111608" : "#242b15");
    surface("steel", open ? .12 : .56);
    if (id === 9 || id === 42) {
      line("#090d0a", 7, 4, 0, 22, 29, 22, 33, 4, 64);
      line("#645d24", 2, 7, 0, 25, 29, 25, 33, 7, 64);
    }
    if (id === 44 || id === 42) {
      line("#090d0a", 7, 40, 0, 57, 29, 57, 33, 40, 64);
      line("#645d24", 2, 37, 0, 54, 29, 54, 33, 37, 64);
    }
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
    surface("steel", .6);
    for (const x of [5, 37]) {
      rect("#141a12", x - 2, 0, 10, 64);
      rect("#65632b", x, 0, 3, 64);
    }
    if (id === 45) {
      rect("#131814", 12, 1, 39, 61);
      rect(down(5, 48, "#816b2b", "#574922", "#43361d"), 15, 4, 32, 53);
      surface("brass", .36, 15, 4, 32, 53);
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
      surface("brass", .28, 0, y, 64, 10);
      if ((id === 31 && y === 16) || (id !== 31 && y === 47)) {
        const x = y === 16 ? 32 : 17;
        rect(across(x, 9, "#51401b", "#c6a447", "#695524", "#31230e"), x, y - 4, 9, 17);
      }
    }
    return;
  }
  if (id === 43 || id === 37) {
    rect(down(1, 60, "#17241a", "#222b1a", "#323e25"));
    surface("steel", .62);
    rect(down(0, 64, "#05070d94", "#12180c44", "#070d0a74"));
    if (id === 43) {
      rect(down(5, 12, "#8d7942", "#554620", "#282516"), 0, 4, 64, 12);
      surface("steel", .44, 0, 4, 64, 12);
      rect("#181517", 0, 39, 64, 9);
      rect("#68753c", 0, 44, 64, 3);
    } else {
      for (let x = 7; x < 62; x += 13) line("#30351e", 4, x, 10, x - 4, 40);
      rect("#495023", 0, 58, 64, 3);
    }
    wear(id, 0, 14, 63, 40, 19, 2);
    return;
  }
  if ([13, 30, 33, 35, 41, 46, 47].includes(id)) {
    rect(down(1, 63, "#313a2a", "#292e1d", "#22231a"));
    surface("steel", .95);
    rect(down(0, 64, "#0c140a18", "#020f0e35", "#0a121275"));
    line("#3d4628", 2, 3, 58, 3, 2, 61, 2);
    line("#101c17", 2, 62, 3, 62, 62, 3, 62);
    const inverse = id === 41 || id === 47;
    const l = inverse ? 14 : 3, r = inverse ? 58 : 48;
    if (id === 13 || id === 30) {
      rect("#151d12", 4, 4, 56, 56);
      rect(down(8, 50, "#4d4d22", "#2a331b"), 7, 8, 51, 49);
      surface("steel", .68, 7, 8, 51, 49);
      line("#97752a", 3, 6, 59, 6, 6, 59, 6);
      if (id === 30) {
        rect("#162015", 6, 13, 29, 38);
        line("#725d29", 3, 6, 51, 6, 24, 17, 24);
        rect("#3c331a", 21, 26, 7, 20);
      } else {
        for (const x of [12, 44]) rect("#76632a", x, 43, 9, 16);
      }
    } else if (id !== 35) {
      line("#121412a8", 5, l, inverse ? 55 : 7, r, inverse ? 10 : 56);
      line("#62644393", 1.4, l, inverse ? 52 : 4, r, inverse ? 7 : 53);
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
    wear(id, 3, 5, 57, 54, 29, 2);
  }
}

export function industrial(ctx: CanvasRenderingContext2D, atlas: number, materials: HTMLImageElement): void {
  const cols = ctx.canvas.width / 64;
  const count = atlas === 5 ? 56 : 48;
  ctx.imageSmoothingQuality = "high";
  for (let i = 0; i < cols * ctx.canvas.height / 64; i++) {
    const id = i % count;
    // 原包第 4、5 关没有引用这三格。
    if (atlas === 5 && [13, 40, 51].includes(id)) continue;
    // 同一块警示牌或弯管的几片须从同一处下笔，避免拼缝两侧的锈迹错位。
    const seed = atlas === 6 && [17, 18, 21, 39].includes(id) ? 21
      : atlas === 6 && [26, 28, 19, 27, 34, 36].includes(id) ? 26 : i;
    const b = brushes(ctx, materials, seed);
    ctx.save();
    ctx.translate((i % cols) * 64, Math.floor(i / cols) * 64);
    ctx.beginPath();
    ctx.rect(0, 0, 64, 64);
    ctx.clip();
    if (atlas === 5) ruins(id, b);
    if (atlas === 6) factory(ctx, id, b);
    ctx.restore();
  }
}
