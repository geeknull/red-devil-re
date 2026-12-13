// 二代 actorPng.bin[6] 的对话头像。沿用 t.bin 第 14–17 格的原坐标、朝向与配色。
type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;

function brush(c: Ctx) {
  function fill(color: Paint, path: string) {
    c.fillStyle = color;
    c.fill(new Path2D(path));
  }
  function line(color: Paint, width: number, path: string) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(new Path2D(path));
  }
  function shade(x: number, y: number, dx: number, dy: number, ...colors: string[]) {
    const g = c.createLinearGradient(x, y, x + dx, y + dy);
    colors.forEach((p, i) => g.addColorStop(i / (colors.length - 1), p));
    return g;
  }
  return { fill, line, shade };
}

function red(c: Ctx) {
  const { fill, line, shade } = brush(c);
  // 绿制服与红袖章。领口中间露出深色内衫。
  fill("#030907", "M0 18L3 16 6 16 15 22 18 27V31H0Z");
  fill(shade(0, 19, 1, 12, "#17825e", "#08584d", "#002e2a"), "M0 18L4 17 11 27 13 31H0ZM15 26L17 27V30L16 29Z");
  fill("#00836b", "M0 23L6 25 7 29 2 28 0 26Z");
  fill("#be111c", "M0 23L4 23 5 24 5 27Q1 27 0 25Z");
  fill("#ff3641", "M0 23H4L4.5 24 2.6 24.6 2 26 0 25Z");
  fill("#ff9758", "M1 23.3H3.2L1.3 24.6Z");
  line("#94b70e", 1.1, "M0 21.6L4 21.6 6.1 23.9M7 24.7L10.9 28.4");
  fill("#001e1a", "M3 17.5Q8.5 20 11 26L5 22Z");
  fill("#08745f", "M2 17L5 16 10 22 10.7 25 6 22Z");
  line("#8fbd19", .7, "M2.4 17.4L4.5 17.2 7.8 20.6");

  fill("#130704", "M4 6Q17 3 19.3 12L19.2 15 20.2 16.1 19.8 17 18.7 17.3 18 22.8 16.6 24 11 23.7 7 20 5 16 3 14.6 3 11Z");
  fill(shade(5, 13, 13, 4, "#502003", "#c45812", "#ffe3ab", "#c46620", "#803407"),
    "M5 10L13 8 18.1 11 18.4 15.1 19.4 16.1 17.9 16.8 17.2 22.4 16.5 23 11.3 23 6.4 18.8Z");
  fill("#ffb971", "M8 9L11 10 9.5 13.6 11 14 15 17 13.3 19.5 15.5 21.6 15 23 11.7 22.9 7 18.7Z");
  fill("#cf6a29", "M6.7 13.9Q4 10 3.7 12.5Q3.9 15 6.8 15.8Z");
  line("#77300a", .65, "M4.4 13Q5.6 12.3 6.3 15");
  fill("#46200b", "M6.5 9L10 8 8 9 6.7 13.4 5.4 11.6 4 11.8Z");
  fill("#602209", "M11 10L17.4 11.6 17.7 14.8 16.3 14 15.3 15 12.3 13.8Z");
  fill("#ffecd1", "M9.7 15L12.4 14.4 14.7 15.4 16 16.5 13.3 17.6 10.5 17Z");
  fill("#fff", "M11 15L13.1 15.4 12.4 16.7 11.2 16.4Z");
  fill("#fff8e2", "M11.7 12.6L15 13.6 14.4 14.1 12.6 13.9Z");
  fill("#291306", "M13.1 13L14.6 13.4 14.3 14.2 13.2 14ZM10.2 11.1Q13 10.8 15 13.4L10.4 12.2Z");
  line("#491900", .64, "M17.8 16.9L16.6 17 15.6 16.4M12.4 19.3Q15 18.6 17.5 19M14.2 20.9L16.6 21");
  line("#ffe3b3", .62, "M14.1 19.9L16 19.9M15.6 14.4L16.6 16");

  // 贝雷帽沿眉弓向右倾斜，额角单独留出金色帽徽。
  fill("#130303", "M2 10V6.7Q2.4 4.8 6.7 1.6Q10.4 -1.6 14 1.8L18.2 5 21 9.4 20.2 13.2 18 11.7Q11.6 7 2 10Z");
  fill(shade(9, 1, -2, 8, "#ff3c4e", "#d61124", "#a60006", "#4a0002"),
    "M2.8 9.1V6.5Q3.6 4.7 7 2Q10.7 -.3 13.9 2.2Q19.4 5.5 20.5 10.5L20 12Q12.8 6.2 2.8 9.1Z");
  fill(shade(11, 1, 5, 7, "#fe4356", "#f62839", "#fa071a"), "M7 3Q10.5 -.3 14.9 3.1L19 7Q16.2 5.6 13.5 7.1L10 4.4Z");
  line("#ff7874", .5, "M7.5 2.4Q10.1 .4 13.3 2.1");
  line("#8a0710", .48, "M5 6.3Q10 5 14 8M10.6 1.2L12.1 2.8");
  fill("#d64700", "M16 8.7L17.4 7.2 18.9 8.6 18.4 11.2Z");
  fill("#ffe900", "M16.2 8.6L17.5 7.8 18.2 8.8 18 10.6Z");
  line("#fff46b", .46, "M16.5 8.5L17.5 8");
}

function officer(c: Ctx, cell: number) {
  const { fill, line, shade } = brush(c);
  const white = cell === 15, blue = cell === 17;
  const light = white ? "#ffffff" : blue ? "#077ffc" : "#c2bfd9";
  const mid = white ? "#b8b6cd" : blue ? "#0654ae" : "#605b72";
  const dark = white ? "#595370" : blue ? "#261177" : "#302c42";
  c.scale((white ? 24 : blue ? 23 : 22) / 24, 1);
  fill("#1b0903", "M0 32V28L4 27 7 23 5 20 3.8 15 4 10 3 9V4L6 .1H11L22 6 23 12 22 19 20 21 20 26 24 28V32Z");
  fill(shade(2, 12, 17, 10, "#431b05", "#853107", "#a84c0a", "#733407", "#340d04"),
    "M4.2 11H19L21 14 20 19 17.6 20 17 23 11.6 28 6 27 6.3 23.3 4.4 20.5Z");
  fill("#bb570d", "M18.3 16Q21 12.2 21.7 15.6Q22 18.8 18.6 19Z");
  line("#602108", .7, "M19 17.8Q19.7 15.6 20.8 16.1");
  fill(shade(5, 13, 8, 9, "#853900", "#f9a34d", "#ffbd76", "#d36a1a"),
    "M7 13L10 14 9.3 16.3 10.6 16.9 13.8 14.5 16.2 16.6 16 18 13.8 20.3 12.7 24 10.3 25.4 7 25 6 24 7.6 22.6 8 19Z");
  fill("#ffcc8a", "M8 14.8L9.8 18.5 8.1 19.3 7.5 18ZM11 17L14 16.6 12.7 18.4Z");
  fill("#fff2d0", "M11.5 15.6L14.2 14.6 13.5 15.8Z");
  line("#290a00", .8, "M9.9 15.3L14 13.5 16 14M12 15L12.4 16M5 14L7 15");
  line("#4f1c05", .66, "M7 19.8L8.6 20.4 9.8 19.7M6.3 22.9L11.8 22.6M8 24L10 24");
  if (white || blue) {
    fill("#251413", "M4.2 13L8.8 14.2 10 14 16.6 12.8 17 14 15.4 16.7 12 17.1 9.3 15.5 8 15.9 6 16.2 4.3 15.4Z");
    line("#724133", .6, "M11 14.8L15.5 13.9M5 13.8L7 14.5");
    fill("#321206", "M7.8 19L11.7 19.7 14 21.2 12 22.2 8 21.3 5 21.8 5.4 20.1Z");
    fill("#191118", "M6 24L8 24.4 9 25.1 13.6 23.8 11.2 27.6 7.7 27.6Z");
  } else {
    line("#ffdeb3", 1, "M10.7 19.2L13.6 19M7.5 21L9 21");
    fill("#39130b", "M6 21.1L10.4 21.3 11.5 22.2 6 22Z");
  }
  // 蓝衣与白衣的军官衔着灰色雪茄，中间的灰制服军官露出面颊。
  if (white || blue) {
    fill("#140b14", "M4 20.6L12 21 12 23H4Z");
    fill(shade(4, 21, 0, 1.6, "#e9e7ef", "#8d8495", "#4a4457"), "M4.7 21L11.4 21.4 11 22.5 4.6 22.7Z");
    line("#d8c0c0", .55, "M5 21L5 22.5");
  }
  fill(shade(0, 26, 1, 7, mid, dark, mid), "M0 28L4 27 5 25 11 29 18 24 20 24 19 27 24 28V32H0Z");
  fill(shade(5, 25, 0, 7, light, mid, dark), "M5 25L10.8 29V32L5 29ZM12 28.6L19 23.8 17.7 28 13 32H12Z");
  line(light, .7, "M5.4 25.8L9.7 29.1M13 28L18.4 24.5");
  fill(shade(1, 27, 0, 3, "#ffdf20", "#fe8402", "#a53d00"), "M0 28L3.8 27.5 4.3 29 0 30ZM20 27.7L24 27V29L20 29.4Z");
  line("#2b0c12", .6, "M5 27L5 30M19 27L19 29M11.5 29V32");

  // 三种大檐帽的帽冠、滚边和前檐都以眉线为锚点。
  fill("#160707", "M0 11L2.4 8 3 4 5 1Q6.6 -.6 10 0L21.2 5Q24.4 6.8 23.7 11.3L21 14 15 12 3 12Z");
  fill(shade(5, .6, 2, 10, light, mid, dark), "M3.3 8.3Q3.4 .5 9 .6Q11 .3 16.7 4L22 6Q23.7 7.6 22.8 9.6L16 8.5Z");
  fill(light, "M4 6L5.3 2 7 .9 12 2.6 9 3 14 6Z");
  fill(dark, "M3.4 6.7H13.4L21.8 9 21 11.6 15 9.5H3Z");
  fill(shade(0, 7.1, 0, 2.1, "#ffe355", "#ffa400", "#b23c03"), "M3.2 7.1H12.7L19 8.4 20 9.5 13 8.8H3.3Z");
  fill("#643009", "M5.6 6.6L5.2 4.4 7 1.8 9.7 4.2 9.6 6.8Z");
  fill(shade(6, 3, 2, 3, "#ffff45", "#ffc000", "#ee6200"), "M5.5 5.3L7.1 2.3 8 4.1 9.5 4.6 8.5 6.6H6Z");
  fill(shade(4, 8.8, 1, 2.5, "#e6e4f9", "#a09aad", "#51485a"), "M3 9H14L11.8 10.8 5 11.4 1 10.9Z");
  line("#fff", .6, "M2.3 10.2L5.5 9.8 8.7 9.8");
}

export function portrait(c: Ctx, cell: number) {
  c.save();
  c.lineJoin = "round";
  if (cell === 14) red(c);
  else officer(c, cell);
  c.restore();
}

// 舰影是第 29 格上的底图。绿色进度点是独立的第 28 格，由游戏按关卡和闪烁时序叠加。
function beacon(c: Ctx, x: number, y: number, active: boolean) {
  const glow = c.createRadialGradient(x, y, .3, x, y, 5.3);
  glow.addColorStop(0, "#ffffff");
  glow.addColorStop(.22, active ? "#eaffb0" : "#ffdf26");
  glow.addColorStop(.55, active ? "#75fa00" : "#ff2100");
  glow.addColorStop(.77, active ? "#0e6600" : "#980000");
  glow.addColorStop(1, "#000");
  c.fillStyle = glow;
  c.beginPath();
  c.arc(x, y, 5.35, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = active ? "#39c408" : "#ff2800";
  c.lineWidth = .5;
  c.stroke();
}

export function briefing(c: Ctx, cell: number) {
  const { shade, fill, line } = brush(c);
  c.save();
  if (cell === 28) beacon(c, 5.5, 5.5, true);
  if (cell === 29) {
    const hull = "M.5 27.5H21L22.5 25.5H26L28.5 28.5H34.5V24.5L40.5 18.5H44.5V15.5L45.5 14.5V13.5H48.5V11.5H45.5V8.5H49V7H48.5V4.5H53.5V.5H55.5V6.5H54.5V17.5H66.5V24.5H68.5V12.5H72.5V18.5H81.5V19.5H84.5V22.5H88.5V25.5H93.5V28.5H105.5V32.5H129.5V42.5H11.5L9.5 37Z";
    fill("#000", hull);
    line("#64cc00", 1, hull);
    line("#8fe900", .33, "M12 42.2H129M35 24.5L41 18.6");
    for (const [x, y] of [[11, 24], [25, 34], [50, 23], [64, 35], [87, 35], [105, 27], [130, 25]]) {
      beacon(c, x + .5, y + .5, false);
    }
  }
  if (cell === 39 || cell === 40) {
    const arrow = cell === 39 ? "M1.5 5.5L6 1V3H13V10H7V8H11V6H6V9.3Z" :
      "M1 4H7V1L11.5 5.5 7 10V7H1Z";
    line("#050300", 1.5, arrow);
    fill(shade(0, 1, 0, 9, "#fff", "#ffff00", "#ff9900", "#ffe700"), arrow);
    line("#fffad4", .52, cell === 39 ? "M2 5.4L5.6 2M6 3.4H12" : "M1.7 4.4H7.2V2.2L10.5 5.4");
  }
  c.restore();
}
