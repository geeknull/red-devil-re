// 山谷图集对应 image.bin[4]。下列坐标均为 64×64 的高清格内坐标。
// 灰岩、草皮、叶簇、梯子和树分别起稿，远山与裸岩只借用已有美术里的局部材质。
type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const shade = "#041311";

export abstract class Brush {
  seed = 1;
  constructor(readonly c: Ctx) {}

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

  abstract stone(x: number, y: number, w: number, h: number, tilt: number, light: number): void;
  abstract foliage(id: number): void;
  abstract turf(id: number): void;
  abstract brokenEdge(id: number): void;
  abstract distance(id: number): void;
  abstract tree(id: number): void;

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
      case 62:
        this.stone(6, 15, 28, 66, 0.5, 0.74);
        this.stone(1, 13, 62, 21, 0.2, 0.82);
        this.moss(12, 9, 45, 1);
    }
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

  tile(id: number, variant: number) {
    this.seed = 391 + id * 113 + variant * 1637;

    if ([0, 1, 2, 3, 6].includes(id)) this.turf(id);
    else if ([9, 10, 11, 12, 15].includes(id)) this.brokenEdge(id);
    else if ([13, 14, 23].includes(id)) this.ladder(id);
    else if (id >= 29 && id <= 32) this.foliage(id);
    else if ([7, 8, 16, 17].includes(id)) {
      this.distance(id);
      this.seed = 72;
      this.tree(id);
    } else if ([25, 26, 35, 40, 41, 42, 43, 44, 51, 52, 53].includes(id)) {
      this.distance(id);
      this.cliff(id);
    } else if ([45, 46, 47, 48, 49, 54, 55, 57, 58, 59].includes(id)) this.distance(id);
    else this.strata(id);
  }
}
