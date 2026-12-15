// 山谷图集对应 image.bin[4]。下列坐标均为 64×64 的高清格内坐标。
// 灰岩、草皮、叶簇、梯子和树分别起稿，远山与裸岩只借用已有美术里的局部材质。
type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const shade = "#041311";

// 从两块没有草木或平台的岩面取纹理。偏移半个周期交叠边缘，使纹路能跨越图块。
export function wallTexture(grain: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#021211";
  ctx.fillRect(0, 0, 320, 192);
  for (const [x, y, w, h, opacity] of [[674, 577, 269, 132, 0.48], [1052, 64, 156, 172, 0.34]]) {
    const sample = document.createElement("canvas");
    sample.width = 192;
    sample.height = 128;
    const c = sample.getContext("2d")!;
    c.drawImage(grain, x, y, w, h, 0, 0, 192, 128);
    c.globalCompositeOperation = "destination-in";
    for (const mask of [c.createLinearGradient(0, 0, 192, 0), c.createLinearGradient(0, 0, 0, 128)]) {
      mask.addColorStop(0, "transparent");
      mask.addColorStop(0.18, "black");
      mask.addColorStop(0.82, "black");
      mask.addColorStop(1, "transparent");
      c.fillStyle = mask;
      c.fillRect(0, 0, 192, 128);
    }
    ctx.globalAlpha = opacity;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      ctx.drawImage(sample, i * 160 + (j & 1) * 80, j * 96);
    }
  }
  return canvas;
}

export class Brush {
  seed = 1;
  constructor(readonly c: Ctx, readonly grain: HTMLImageElement, readonly peaks: HTMLImageElement) {}

  // 只用于岩石碎边和叶脉。与图块绑定，镜头滚动、切换画质都不改变笔触。
  random(n: number) {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return (this.seed / 4294967296) * n;
  }

  wash(y: number, end: number, ...colors: string[]) {
    const g = this.c.createLinearGradient(0, y, 0, end);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  fill(paint: Paint, path: string) {
    this.c.fillStyle = paint;
    this.c.fill(new Path2D(path));
  }

  stroke(paint: Paint, width: number, path: string) {
    this.c.strokeStyle = paint;
    this.c.lineWidth = width;
    this.c.stroke(new Path2D(path));
  }

  rect(paint: Paint, x = 0, y = 0, w = 64, h = 64) {
    this.c.fillStyle = paint;
    this.c.fillRect(x, y, w, h);
  }

  // 沿着原图的节理分块。迎光面和背光面分开铺色，在石面内叠一小块无草木的岩纹。
  stone(x: number, y: number, w: number, h: number, tilt: number, light: number) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.transform(w / 64, -tilt * w / 64, 0, h / 64, 0, 0);
    const body = new Path2D("M-3 14L4 7 14 6 18 2 34 4 43 0 58 3 65 12 59 39 49 47 49 52 23 60 6 65 1 52Z");
    c.fillStyle = "#020b0d";
    c.strokeStyle = "#030d11";
    c.lineWidth = 3;
    c.stroke(body);
    c.fill(body);
    c.clip(body);
    this.rect(this.wash(0, 62, "#41535a", "#1c3038", "#101f23", "#071316"), -5, -4, 74, 72);
    this.fill("#344850", "M1 10L22 4 19 16 12 19 9 40 1 54Z");
    this.fill("#11232a", "M26 6L44 7 34 16 26 40 16 48 19 18Z");
    this.fill("#070e18", "M56 6L49 24 38 29 33 43 13 57 36 47 55 41 66 14Z");
    this.fill("#283b42", "M64 21L55 33 42 39 38 50 19 61 52 55Z");
    this.fill(this.wash(0, 14, "#899592", "#526463", "#2b3f40"), "M-4 1H69L56 10 39 9 28 15 16 12 2 19Z");
    this.stroke("#9caba2", 1.6, "M0 15L6 8 15 7 19 3 33 5M43 2L54 4");
    this.stroke("#bec7bc88", 1.1, "M3 20L15 13 20 14M7 41L11 24M27 17L40 10 46 10");
    this.stroke("#07181e", 1.4, "M18 1L17 7 23 12 18 22 17 32M48 8L42 15 41 21 30 33");
    c.globalCompositeOperation = "overlay";
    c.globalAlpha = 0.68;
    c.drawImage(this.grain, 571 + this.random(23), 161 + this.random(18), 82, 88, -5, -4, 74, 72);
    c.globalCompositeOperation = "screen";
    c.globalAlpha = 0.43;
    c.drawImage(this.grain, 1053 + this.random(26), 113 + this.random(21), 96, 90, -5, -4, 74, 72);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    for (let n = 0; n < 57; n++) {
      const u = this.random(64), v = this.random(57);
      this.rect(n % 3 ? "#030e164c" : "#b3c8c840", u, v, 0.6 + this.random(3), 0.6 + this.random(1.2));
    }
    c.globalAlpha = 1 - light;
    this.rect(shade, -5, -4, 74, 72);
    c.restore();
  }

  // 一片叶子分出折面、叶缘与中央叶脉。旋转中心设在叶柄，留出簇间的暗部。
  leaf(x: number, y: number, angle: number, length: number, light: number) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(length / 15, length / 15);
    const colors = [
      ["#092624", "#15412e", "#2a5a32"], ["#0c3822", "#2b642a", "#589232"],
      ["#20511e", "#599323", "#94be36"], ["#44751a", "#8eb72a", "#d6e557"],
    ][light];
    this.fill("#04180fc9", "M-1 1Q8 -8 16 3Q9 6 4 5Z");
    this.fill(colors[0], "M0 0Q9 -8 15 2Q4 5 0 0");
    this.fill(colors[1], "M0 0Q8 -8 15 2Q7 -2 0 0");
    this.stroke(colors[2], 0.92, "M2 -1Q7 -6 13 0M1 0L9 0");
    c.restore();
  }

  // 沿一条弯曲的茎，叶片向两侧交错展开。
  sprig(x: number, y: number, dx: number, dy: number, length: number, light: number) {
    const bend = this.random(10) - 5;
    const path = `M${x} ${y}q${dx * 0.65 + bend} ${dy * 0.24} ${dx} ${dy}`;
    this.stroke("#091c16", 3, path);
    this.stroke(light > 1 ? "#688437" : "#345227", 1.25, path);
    for (let j = 1; j <= 9; j++) {
      const t = j / 9, i = j % 2 ? 1 : -1;
      const u = x + t * dx + (0.30 * dx + 2 * bend) * t * (1 - t);
      const v = y + t * dy * (0.48 + 0.52 * t);
      this.leaf(u, v, Math.atan2(dy, dx) + i * (1.15 - t * 0.65 + this.random(0.3)),
        length * (1.21 - t * 0.64 + this.random(0.17)), Math.max(0, light - (j % 3 === 0 ? 1 : 0)));
    }
  }

  moss(x: number, y: number, w: number, light: number) {
    for (let i = 0; i < w * 1.4; i++) {
      const u = x + this.random(w), v = y + this.random(5);
      this.rect(i % 3 ? "#2a4a22" : "#172e19", u - 1, v - 2, 2 + this.random(4), 2 + this.random(3));
      this.rect(["#386132", "#5c822d", "#91ac36", "#c8d451"][Math.floor(this.random(light + 1))], u, v - 3, 1 + this.random(3), 1.4);
    }
  }

  foliage(id: number) {
    if (id === 29) {
      this.sprig(-5, 39, 21, -9, 10, 1);
      this.sprig(13, 67, 14, -9, 9, 2);
      this.sprig(69, 33, -24, 7, 12, 2);
      this.sprig(62, 37, -9, 18, 9, 1);
    } else if (id === 30) {
      this.sprig(58, 8, -18, 6, 10, 1);
      this.sprig(39, 17, -30, 10, 14, 3);
      this.sprig(19, 37, 16, 21, 13, 2);
      this.sprig(17, 43, -12, 16, 10, 2);
    } else if (id === 31) {
      this.sprig(15, 1, 10, 50, 13, 2);
      this.sprig(17, 10, 25, 12, 11, 1);
      this.sprig(29, 18, 8, 34, 11, 1);
      this.sprig(24, 34, -17, 13, 11, 1);
    } else {
      this.sprig(1, 18, 23, -5, 9, 1);
      this.sprig(4, 18, 15, 23, 10, 1);
      this.sprig(16, 24, 32, 13, 11, 2);
      this.sprig(30, 34, 7, 12, 9, 1);
    }
  }

  // 同一片山石的顶面与断口上、下相接。站立线恰在两行图块之间。
  turf(id: number) {
    const c = this.c;
    c.save();
    if (id === 3) c.clip(new Path2D("M-2 0H39L42 11 53 22 54 43 63 54 62 65H-2Z"));
    if (id === 6) c.clip(new Path2D("M21 0H66V66H1L3 41 13 34 19 14Z"));
    this.stone(4 + this.random(13), 16, 42, 23, 0.08, 0.36);
    this.stone(-8, 27, 39, 25, 0.17, 0.39);
    this.stone(33, 24, 43, 24, 0.03, 0.38);
    for (let i = 0; i < 16; i++) {
      const x = this.random(65), y = 18 + this.random(20);
      this.leaf(x, y, -this.random(3.14), 4 + this.random(8), i % 3 ? 0 : 1);
    }
    this.rect(this.wash(30, 64, "#14232000", "#223733", "#465252", "#606864"), 0, 30, 64, 34);
    for (let i = 0; i < 49; i++) {
      const x = this.random(72) - 8, y = this.random(24) + 39, w = 3 + this.random(12);
      this.rect("#12252587", x, y, w, 1 + this.random(2));
      this.rect(i % 3 ? "#919d9166" : "#769b424d", x + 1, y - 1, w * 0.86, 1);
    }
    this.moss(-3, 36, 70, 1);
    this.moss([25, 18, 2, 11, 2, 2, 4][id], 51 + this.random(6), 23, 2);
    this.moss(51, 63, 16, 1);
    c.restore();
  }

  brokenEdge(id: number) {
    const crack = 22 + this.random(20);
    if (id !== 15) this.stone(-6, 1, crack + 8, (id === 10 ? 49 : 30) + this.random(16), -0.08, 0.85);
    if (id !== 12) this.stone(id === 15 ? 6 : crack, 1, id === 15 ? 62 : 68 - crack, (id === 9 ? 50 : 31) + this.random(19), 0.05, 0.79);
    if (id === 11) this.stone(12, 13, 31, 27, -0.03, 0.52);
    if (id === 12 || id === 15) this.stone(id === 12 ? 29 : 3, 7, 29, 63, -0.2, 0.75);
    const bottom = [21, 17, 12, 19, 0, 0, 18][id - 9] + this.random(7) - 4;
    const edge = `M-1 -2H65V9L58 11 53 9 49 ${bottom} 35 ${bottom + 2} 29 ${bottom - 1} 15 14 9 9 -1 11Z`;
    this.fill(this.wash(0, bottom, "#788678", "#78817f", "#526067", "#27363f"), edge);
    this.stroke("#b9c5af99", 1.5, `M1 9L9 8 16 12 29 ${bottom-3}M34 ${bottom}L48 ${bottom-2} 52 9`);
    this.stroke("#111f26", 1.5, `M${crack + 4} 1l-3 6 4 5 -4 11`);
    for (let i = 0; i < 30; i++) {
      this.rect(i % 3 ? "#b6c5b44d" : "#303c4277", this.random(64), this.random(9), 1 + this.random(4), 1.4);
    }
    this.moss(-3, 2, 23, 2);
    this.moss(47, 2, 22, 2);
    if (id === 10 || id === 12) this.sprig(24, 1, -2, 20, 8, 1);
  }

  ladder(id: number) {
    if (id === 13) this.brokenEdge(9);
    if (id === 23) this.foliage(29);
    for (const x of [5, 59]) {
      const path = `M${x} -3q-1 17 1 32t-1 38`;
      this.stroke("#071509", 6.5, path);
      this.stroke("#395421", 4.5, path);
      this.stroke("#819432", 2.1, path);
      for (let n = 0; n < 64; n += 6) {
        this.stroke("#afbd4a", 1.1, `M${x-1} ${n}l3 3`);
        if (this.random(1) > 0.45) this.leaf(x, n, x < 32 ? 0.9 : 2.3, 6 + this.random(7), 1);
      }
    }
    const y = id === 13 ? 48 : id === 14 ? 32 : 16;
    for (const top of id === 13 ? [4, y] : [y]) {
      const d = `M3 ${top}Q31 ${top + 5} 61 ${top}`;
      this.stroke("#121c0e", 8.5, d);
      this.stroke("#4e541a", 6.5, d);
      this.stroke("#a3a638", 4.5, d);
      this.stroke("#d2cd59", 1.8, `M5 ${top - 1}Q33 ${top + 3} 59 ${top - 1}`);
      for (const x of [4, 57]) {
        for (let i = 0; i < 3; i++) {
          this.stroke(i === 1 ? "#c4b84a" : "#77792f", 1.7, `M${x + i * 2} ${top - 4}l-2 9`);
        }
      }
      this.sprig(44, top + 1, -3, 12, 6, 1);
    }
  }

  // 暗部保留空隙。34 同时用于深色背景和山洞内部，不额外加石门或装饰。
  strata(id: number) {
    switch (id) {
      case 4: case 5: case 19: case 24: {
        // 这些是连续岩壁上的斜向纹层。保留整面岩石的底纹，只加局部明暗和细缝。
        const c = this.c;
        c.save();
        c.translate(32, 32);
        c.rotate((id === 5 ? 1 : -1) * (0.49 + this.random(0.36)));
        for (let j = -1; j <= 1; j++) {
          const y = j * 16 + this.random(7) - 4;
          const left = -13 - this.random(17), right = 13 + this.random(17);
          const crack = `M${left} ${y + 3}l9 -4 5 1 L3 ${y - 4} 9 ${y - 2} ${right} ${y - 6}`;
          this.fill(this.wash(y - 4, y + 10, "#60817a5c", "#10271a20", "#020f1200"),
            crack + `l-12 9 -14 4 -15 2Z`);
          this.stroke("#01090e80", 1.9, crack);
          this.stroke(id === 19 ? "#7a948595" : "#5c827755", 1.2, `M-11 ${y + 1}l14 -4 6 2`);
        }
        c.restore();
        break;
      }
      case 18: this.stone(3, 20, 39, 59, 0.61, 0.9); break;
      case 20: case 21:
        for (let i = 0; i < 3; i++) {
          this.stone(id === 20 ? 6 + i * 7 : -7, 13 + i * 15, 63, 19, id === 20 ? 0.12 : 0.45, i === 1 ? 0.83 : 0.61);
        }
        this.moss(id === 20 ? 1 : 32, id === 20 ? 31 : 51, 14, 1);
        break;
      case 22: this.stone(4, -7, 46, 54, -0.13, 0.55); break;
      case 27:
        this.stone(5, 34, 39, 20, 0.8, 0.41);
        this.stone(21, 32, 35, 24, 0.68, 0.66);
        break;
      case 28:
        this.stone(2, 17, 38, 31, 0.39, 0.39);
        this.stone(10, 16, 21, 41, -0.39, 0.69);
        break;
      case 33:
        this.stone(7, 20, 46, 31, 0.28, 0.35);
        this.stone(35, 8, 20, 43, 0.08, 0.63);
        break;
      case 36: case 37:
        this.stone(id === 36 ? 13 : 0, -10, 46, 57, id === 36 ? -0.53 : 0.38, 0.59);
        this.stone(id === 36 ? 33 : 1, 12, 30, 62, id === 36 ? -0.65 : 0.74, 0.77);
        break;
      case 38: case 61:
        this.stone(id === 38 ? 3 : 22, 1, 24, 78, 0.7, 0.76);
        this.stone(id === 38 ? 12 : 32, 14, 18, 52, 0.77, 0.44);
        break;
      case 62:
        this.stone(6, 15, 28, 66, 0.5, 0.74);
        this.stone(1, 13, 62, 21, 0.2, 0.82);
        this.moss(12, 9, 45, 1);
    }
  }

  // 46 可以连续重复，也可能直接接 48 或 49。四段共用同一条雾线，按原来的峰谷裁出雪脊。
  ridge(id: number) {
    const c = this.c;
    const crest = [
      "M0 53L8 47 15 49 31 40 35 32 41 33 50 26 55 29 64 25",
      `M0 25L8 29 13 27 21 24 26 24 34 ${15 + this.random(10)} 43 27 52 31 59 24 64 25`,
      "M0 25L7 17 15 14 17 10 25 6 36 14 40 13 50 16 59 12 64 10",
      "M0 10L9 5 17 3 26 5 32 12 36 11 49 19 53 17 64 25",
      "M0 25L11 33 15 32 24 39 30 28 35 33 37 38 49 46 64 53",
    ][id - 45];
    c.save();
    c.clip(new Path2D(crest + "V64H0Z"));
    this.rect(this.wash(0, 64, "#748bcb", "#9eb1e0", "#c0d1f6"));
    const start = id === 45 ? 0 : id - 46;
    c.globalCompositeOperation = "overlay";
    c.drawImage(this.peaks, 44, 409, 492, 131, -start * 64, -6, 256, 79);
    c.globalCompositeOperation = "source-over";
    this.stroke("#effaffab", 2, crest);
    const mist = c.createLinearGradient(0, 0, 64, 0);
    mist.addColorStop(0, id === 45 ? "#c0d1f6" : "#a9bce8");
    mist.addColorStop(0.24, "#a9bce800");
    mist.addColorStop(0.77, "#a9bce800");
    mist.addColorStop(1, id === 49 ? "#c0d1f6" : "#a9bce8");
    this.rect(mist);
    this.rect(this.wash(12, 60, "#c0d1f600", "#c0d1f651", "#c0d1f6"));
    c.restore();
  }

  distance(id: number) {
    const c = this.c;
    if (id === 54 || id === 55 || id === 57 || id === 58 || id === 40 || id === 44) {
      this.rect("#74bafb");
      if (id === 55 || id === 57) {
        const x = id === 55 ? 0 : -64;
        c.save();
        c.translate(x, 0);
        this.fill(this.wash(2, 35, "#f9fcff", "#d8ecfc", "#9acaff"),
          "M5 16L13 14Q14 8 23 8Q29 0 38 5Q48 1 54 12Q62 8 65 19Q70 20 75 17Q80 10 86 14L107 13 89 18Q88 21 78 21L70 27 58 30 43 30 35 23 17 23Z");
        this.stroke("#e8f7ff9e", 2, "M13 14Q23 8 26 10Q34 1 41 8M27 23L38 23 48 30M79 18L100 14");
        c.restore();
      }
      return;
    }
    if (id === 59 || id === 41 || id === 53) {
      this.rect(this.wash(0, 64, "#74bafb", "#bbd9fa", "#ebfbff"));
      return;
    }
    if ([25, 26, 35, 17, 51, 52].includes(id)) {
      this.rect(this.wash(0, 64, "#c0d1f6", "#bec9eb", "#b6c5e4"));
      return;
    }
    this.rect(this.wash(0, 64, "#ebfbff", "#d4e6fc", "#c0d1f6"));
    if (id >= 45 && id <= 49) this.ridge(id);
    if (id === 16 || id === 43) this.ridge(45);
  }

  // 对照原图逐段勾出近山与天空的分界，凹口和突出的岩尖留在原位。
  cliff(id: number) {
    const outlines: Record<number, string> = {
      25: "M0 64L12 56 20 55 29 45 37 44 45 33 54 33 58 25 64 26V64",
      26: "M0 26L9 24 15 31 23 32 28 42 39 42 46 51 58 54 64 64H0",
      35: "M0 64L14 55 23 47 36 47 39 41 48 42 54 53 64 64",
      40: "M0 64L12 54 16 43 24 41 27 28 34 27 37 16 48 15 56 6 64 2V64",
      41: "M34 64L38 57 28 47 27 40 32 32 26 24 27 11 37 4 40 0H64V64",
      42: "M28 64L14 53 21 40 32 35 40 19 54 16 64 0V64",
      43: "M0 0H29L38 6 40 13 47 14 49 24 42 30 44 34 36 41 24 45 17 56 15 64H0",
      44: "M0 3L15 6 22 13 38 20 47 32 46 40 54 49 55 57 64 64H0",
      51: "M0 64L8 55 6 50 16 44 20 31 35 22 30 17 27 0H64V64",
      52: "M0 0H15L28 16 38 22 45 37 52 45 52 55 64 64H0",
      53: "M0 0H64L52 11 55 18 38 23 35 33 48 40 31 51 19 54 13 64H0",
    };
    const c = this.c;
    c.save();
    c.clip(new Path2D(outlines[id]));
    this.rect(this.wash(0, 64, "#203039", "#162830", shade));
    const left = [25, 35, 40, 41, 42, 51].includes(id);
    if (!left) { c.translate(64, 0); c.scale(-1, 1); }
    this.stone(-6, 39, 54, 45, 0.42, 0.88);
    this.stone(31, 19, 44, 51, 0.39, 0.62);
    this.stone(4, 55, 47, 43, 0.49, 0.47);
    this.stone(41, 50, 32, 45, 0.19, 0.22);
    if (left) this.moss(34, 42, 13, 0);
    if (id === 25 || id === 26 || id === 35) this.rect(this.wash(48, 64, "#14282400", "#0b2021"), 0, 48, 64, 16);
    c.restore();
  }

  tree(id: number, sideBranch: boolean) {
    const c = this.c;
    c.save();
    // 树干在 17，同一棵树的冠部跨越 7 和 8。用一套连续坐标画完再按格裁切。
    c.translate(id === 7 ? 0 : id === 16 ? -128 : -64, id === 17 ? -64 : 0);
    if (sideBranch) {
      this.stroke("#263e2a", 6, "M93 64L113 53 139 50 166 42");
      this.stroke("#97703e", 2, "M93 63L113 52 139 49");
      this.crown(144, 49, 21, 10);
      this.crown(169, 41, 12, 9);
    }
    if (id !== 16) {
      this.seed = 380;
      this.fill("#21332a", "M74 128L81 113 82 91 62 70 43 59 32 43 55 56 70 63 85 74 83 36 89 48 91 66 115 41 121 41 101 68 93 89 100 121 119 128Z");
      this.fill("#735334", "M80 128L85 113 84 89 61 66 43 54 72 68 88 81 87 56 91 76 112 53 91 88 95 118Z");
      this.stroke("#be9653", 2.4, "M78 125L85 108 83 88 66 72M87 89L89 79M56 63L69 68");
      this.stroke("#423826", 1.4, "M83 120Q94 95 81 79M91 114L91 89 97 75");
      this.stroke("#263e2a", 3, "M61 63L49 52 40 29M88 67L103 49 111 33M70 71L54 54");
      // 每簇叶片沿外轮廓受光，深绿的内层透出树枝。
      this.crown(93, 38, 24, 15);
      this.crown(70, 34, 20, 13);
      this.crown(26, 26, 19, 14);
      this.crown(41, 16, 18, 12);
      this.crown(97, 25, 20, 12);
      this.crown(48, 48, 12, 5);
      this.stroke("#271e14", 1.3, "M88 109Q89 87 72 74M93 100L91 83 100 69M96 112L91 105 91 93");
      this.stroke("#987045", 0.9, "M92 114L89 95 81 78M80 77L73 75M89 81L106 62");
      this.stone(65, 121, 55, 41, 0.11, 0.56);
      this.moss(95, 118, 25, 1);
    }
    c.restore();
  }

  crown(x: number, y: number, rx: number, ry: number) {
    for (let i = 0; i < 110; i++) {
      const t = 1 - 2 * i / 110;
      const u = (this.random(2) - 1) * rx * Math.sqrt(1 - t * t);
      const v = ry * t + this.random(5);
      const light = Math.max(0, Math.min(3, Math.floor(1.8 - t * 1.8 + this.random(1.4) - 0.5)));
      this.leaf(x + u, y + v, (u > 0 ? 0 : Math.PI) + this.random(1.7) - 0.85, 5 + this.random(7), light);
    }
  }

  tile(id: number, variant: number) {
    this.seed = 391 + id * 113 + variant * 1637;

    if ([0, 1, 2, 3, 6].includes(id)) this.turf(id);
    else if ([9, 10, 11, 12, 15].includes(id)) this.brokenEdge(id);
    else if ([13, 14, 23].includes(id)) this.ladder(id);
    else if (id >= 29 && id <= 32) this.foliage(id);
    else if ([7, 8, 16, 17].includes(id)) {
      this.distance(id);
      this.seed = 72;
      this.tree(id, id === 16 || (id === 8 && variant === 1));
    } else if ([25, 26, 35, 40, 41, 42, 43, 44, 51, 52, 53].includes(id)) {
      this.distance(id);
      this.cliff(id);
    } else if ([45, 46, 47, 48, 49, 54, 55, 57, 58, 59].includes(id)) this.distance(id);
    else this.strata(id);
  }
}

export function mountain(ctx: Ctx, grain: HTMLImageElement, peaks: HTMLImageElement) {
  const brush = new Brush(ctx, grain, peaks);
  for (let index = 0; index < 63 * 3; index++) {
    ctx.save();
    ctx.translate(index % 9 * 64, Math.floor(index / 9) * 64);
    ctx.beginPath();
    ctx.rect(0, 0, 64, 64);
    ctx.clip();
    brush.tile(index % 63, Math.floor(index / 63));
    ctx.restore();
  }
}
