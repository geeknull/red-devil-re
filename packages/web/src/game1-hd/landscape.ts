import { TileMap } from "../../../game1/src/TileMap.ts";
import { load } from "../hd/view.ts";
import { Brush } from "./mountain.ts";
import { recesses, worksTerrain } from "./terrain.ts";

type Art = {
  wall: HTMLImageElement;
  slate: HTMLImageElement;
  ledge: HTMLImageElement;
  tree: HTMLImageElement;
  herbs: HTMLCanvasElement;
  range: HTMLImageElement;
};

type Ridge = { left: number; row: number; peaks: number[]; right: number; strip?: HTMLCanvasElement };

// 每一片山口的雪线由原图集的山峰格定位。图号 43 是西侧崖边，42 是东侧崖边。
// 第二关右侧两棵树和第三关的三处山口高度不同，不能沿用首关的分界列。
function skyline(map: TileMap) {
  const edges = new Map<number, Ridge>();
  for (let row = 0; row < map.getPixelHeight() / 16; row++) {
    let ridge: Ridge = { left: 0, row, peaks: [], right: 0 };
    for (let x = 0; x < map.getPixelWidth() / 16; x++) {
      const id = map["resolveTileIndex"](x * 16, row * 16);
      if (id === 43) ridge = { left: x + 1, row, peaks: [], right: 0 };
      // 原峰顶在 47、48 两块交界。第三关小山口只有右半边 48。
      if (id === 48) ridge.peaks.push(x);
      if (id === 42 || id === 43 || (id >= 45 && id <= 49) || id === 7 || id === 8 || id === 16) {
        ridge.right = x + 1;
        edges.set(x, ridge);
      }
    }
  }
  return edges;
}

// 原稿两处峰尖在横坐标 546、1841。山口两边各多取一格天空，给 43、41 的崖尖留出余量。
// 第二关有四个峰，取两遍原画，重叠两格的雾带把中间的两段山麓连起来。
function projectRidge({ left, right, peaks }: Ridge, range: HTMLImageElement) {
  const strip = document.createElement("canvas");
  strip.width = (right - left + 2) * 64;
  strip.height = 192;
  const c = strip.getContext("2d")!;
  for (let i = 0; i < peaks.length; i += 2) {
    const layer = document.createElement("canvas");
    layer.width = strip.width;
    layer.height = strip.height;
    const g = layer.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    const column = (x: number) => (x - left + 1) * 64;
    const start = i ? column((peaks[i - 1] + peaks[i]) / 2 - 1) : 0;
    const end = peaks[i + 2] ? column((peaks[i + 1] + peaks[i + 2]) / 2 + 1) : strip.width;
    const first = column(peaks[i]);
    g.drawImage(range, 0, 0, 546, range.height, start, -82, first - start, 344);
    if (peaks[i + 1]) {
      const second = column(peaks[i + 1]);
      g.drawImage(range, 546, 0, 1295, range.height, first, -82, second - first, 344);
      g.drawImage(range, 1841, 0, range.width - 1841, range.height, second, -82, end - second, 344);
    } else {
      g.drawImage(range, 546, 0, 754, range.height, first, -82, end - first, 344);
    }
    if (i) {
      g.globalCompositeOperation = "destination-in";
      const fade = g.createLinearGradient(start, 0, start + 128, 0);
      fade.addColorStop(0, "transparent");
      fade.addColorStop(1, "black");
      g.fillStyle = fade;
      g.fillRect(0, 0, strip.width, strip.height);
    }
    c.drawImage(layer, 0, 0);
  }
  return strip;
}

// 前三关的山体由 image.bin[4] 的图号决定。局部纹理用世界坐标取样，
// 同一层的石脉和地面能穿过相邻格，镜头移动时不重新随机。
class Valley extends Brush {
  column = 0;
  row = 0;

  readonly horizon;

  constructor(c: CanvasRenderingContext2D, readonly map: TileMap, readonly art: Art) {
    super(c);
    this.horizon = skyline(map);
    c.imageSmoothingQuality = "high";
  }

  // 保留原来的各块岩石尺寸、倾角和叠放次序，在同一轮廓里换成有节理的岩面。
  stone(x: number, y: number, w: number, h: number, tilt: number, light: number) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.transform(w / 64, -tilt * w / 64, 0, h / 64, 0, 0);
    c.globalAlpha = Math.min(1, light + 0.2);
    if (h > w * 0.9) {
      c.drawImage(this.art.slate, 42, 16, 599, 852, -4, -1, 72, 78);
    } else {
      c.drawImage(this.art.slate, 733, 97, 1014, 760, -5, -6, 76, 76);
    }
    c.restore();
  }

  strata(id: number) {
    const c = this.c;
    // 纵向石缝和洞口边缘用连续的岩层。38、61 是向两侧错开的竖边，20、21 拼成同一块下垂的岩檐。
    if (id === 38 || id === 61) {
      if (id === 61) { c.translate(64, 0); c.scale(-1, 1); }
      const rim = "M12 0L14 18 17 23 13 39 14 52 12 64";
      c.clip(new Path2D(rim + "H47L44 44 35 40 40 24 47 0Z"));
      c.drawImage(this.art.slate, 178, 181 + (this.row % 3) * 181, 146, 181, 11, 0, 38, 64);
      const fade = c.createLinearGradient(13, 0, 41, 0);
      fade.addColorStop(0, "#c1c8c673");
      fade.addColorStop(0.38, "#0c262643");
      fade.addColorStop(1, "#071614b7");
      this.rect(fade);
      this.stroke("#a1ada28c", 2, rim);
      this.rect(this.wash(0, 64, "#102322aa", "#10232200", "#10232200", "#10232200", "#102322aa"));
    } else if (id === 36 || id === 37) {
      if (id === 37) { c.translate(64, 0); c.scale(-1, 1); }
      const rim = "M12 0L17 20 25 32 27 41 41 48 48 61 64 64";
      c.clip(new Path2D(rim + "V41L53 27 38 21 29 0Z"));
      c.drawImage(this.art.slate, 133, 152, 354, 360, 0, 0, 64, 64);
      this.stroke("#9fae9b88", 3, rim);
      this.rect(this.wash(0, 64, "#102322aa", "#10232200", "#10232200", "#102322aa"));
    } else if (id === 20 || id === 21) {
      if (id === 21) c.translate(-64, 0);
      const seam = "M5 7L24 10 37 9 48 13 72 9 78 11 101 6 118 0";
      c.clip(new Path2D("M0 -2H128L111 22 98 26 84 45 66 51 49 62 30 59 27 49 12 36Z"));
      c.globalAlpha = 0.56;
      c.drawImage(this.art.slate, 1125, 517, 475, 275, 0, 0, 128, 64);
      this.rect(this.wash(0, 64, "#05160fa6", "#15221844", "#061512ac"), 0, 0, 128, 64);
      this.stroke("#91ad9580", 1.6, seam);
      this.stroke("#b4c0ab83", 2, "M10 19L31 25 46 26 80 18 84 20 104 13M29 44L41 49 64 42");
      this.moss(8, 14, 16, 0);
    } else if (id === 27 || id === 28 || id === 33) {
      // 这三格只有岩面转折，用原壁上的笔触连接暗部，避免误看成独立的悬空石块。
      const crack = id === 28 ? "M0 13L14 11 23 18 31 19 44 32 61 42"
        : id === 27 ? "M4 47L16 37 21 37 34 22 41 19 49 10 60 6"
        : "M3 29L18 22 23 21 26 18 48 13 51 9 57 7";
      const mask = c.createRadialGradient(30, 30, 1, 30, 30, 30);
      mask.addColorStop(0, "#6176742b");
      mask.addColorStop(1, "#1b443a00");
      c.translate(0, this.random(6) - 3);
      this.fill(mask, crack + "L43 57 18 60 4 56Z");
      this.stroke("#030d1270", 1.9, crack);
      c.translate(0, 1.7);
      this.stroke(id === 33 ? "#a3b7a246" : "#5e8b6436", 1.3, crack);
      c.clip(new Path2D(crack + "L53 45 35 56 13 36Z"));
      c.globalAlpha = 0.29;
      c.drawImage(this.art.wall, this.random(900), this.random(900), 212, 237, 0, 0, 64, 64);
    } else if (id === 18 || id === 22) {
      c.clip(new Path2D(id === 18 ? "M0 42L16 24 22 23 28 14 53 5 46 27 35 42 29 64H9Z"
        : "M9 -1H54L42 23 43 48 28 60 8 51Z"));
      c.drawImage(this.art.slate, 140, 226, 320, 353, 0, 0, 64, 64);
    } else {
      super.strata(id);
    }
  }

  // 按原作上、下两格分别裁出可站立的顶面和断层。平台末端仍是 3、6 两种缺角。
  ledge(top: boolean) {
    const c = this.c;
    const u = (this.column + this.row - Number(!top)) % 16;
    if (u >= 8) { c.translate(64, 0); c.scale(-1, 1); }
    const x = (u < 8 ? u : 15 - u) * 270;
    if (top) {
      c.drawImage(this.art.ledge, x, 299, 270, 120, 0, 21, 64, 43);
      this.rect(this.wash(20, 64, "#04111000", "#0015088b", "#10150f51"), 0, 20, 64, 44);
      this.moss(0, 42, 18 + this.random(30), 1);
      this.moss(40 + this.random(8), 58, 16, 2);
    } else {
      c.drawImage(this.art.ledge, x, 419, 270, 299, 0, 0, 64, 64);
      this.rect(this.wash(0, 9, "#10150f51", "#10150f00"), 0, 0, 64, 9);
      this.moss(1, 2, 17 + this.random(16), 2);
    }
  }

  turf(id: number) {
    const c = this.c;
    c.save();
    if (id === 3) c.clip(new Path2D("M-2 0H39L42 11 53 22 54 43 63 54 62 65H-2Z"));
    if (id === 6) c.clip(new Path2D("M21 0H66V66H1L3 41 13 34 19 14Z"));
    this.ledge(true);
    c.restore();
  }

  brokenEdge(id: number) {
    const c = this.c;
    c.save();
    if (id === 12) c.clip(new Path2D("M0 0H64L59 41 55 63 37 49 26 66H0Z"));
    if (id === 15) c.clip(new Path2D("M0 0H64V65H18L9 51 7 22Z"));
    this.ledge(false);
    c.restore();
    if (id === 10 || id === 12) this.sprig(22, 3, -2, 19, 8, 1);
  }

  // 四种藤叶分别对应 29 至 32 的生长方向；藤梯也从同一张图取叶，横档由原图号决定。
  foliage(id: number) {
    const c = this.c;
    if (id === 29) {
      c.drawImage(this.art.herbs, 1240, 314, 530, 348, 0, 22, 64, 42);
      c.drawImage(this.art.herbs, 320, 164, 495, 540, 24, 21, 40, 41);
    } else if (id === 30) {
      c.drawImage(this.art.herbs, 819, 124, 399, 610, 5, 7, 43, 59);
      c.drawImage(this.art.herbs, 305, 164, 510, 540, 0, 0, 60, 64);
    } else if (id === 31) {
      c.drawImage(this.art.herbs, 68, 115, 190, 658, 12, -3, 17, 63);
      c.drawImage(this.art.herbs, 819, 124, 399, 610, 1, -4, 52, 70);
    } else {
      c.drawImage(this.art.herbs, 1240, 315, 530, 348, 0, 8, 58, 39);
      c.drawImage(this.art.herbs, 819, 124, 399, 610, 1, 8, 33, 51);
    }
  }

  ladder(id: number) {
    super.ladder(id);
    for (const x of [0, 48]) {
      this.c.drawImage(this.art.herbs, 68, 115, 190, 658, x, this.random(10), 16, 52);
    }
  }

  // 雪山和前景山脊使用同一天际线。山口之外只有云和天空，如第二关顶部的岩缝。
  distance(id: number) {
    const c = this.c;
    // 崖尖 40/41 会在最后一格雪山右侧再伸出两格，天空仍需延续至石壁。
    const ridge = this.horizon.get(this.column)
      ?? this.horizon.get(this.column - 1) ?? this.horizon.get(this.column - 2);
    const y = (this.row - (ridge?.row ?? 4)) * 64;
    const x = (this.column - (ridge?.left ?? 0)) * 64;
    if (y < -64) {
      this.rect(this.wash(-256 - y, -64 - y, "#419eed", "#61b5f7", "#7cc4fa"));
      if (id === 55 || id === 57) {
        c.save();
        if (id === 57) c.translate(-64, 0);
        this.fill(this.wash(0, 32, "#ffffff", "#e3f3ff", "#accff3"),
          "M5 16L13 14Q14 8 23 8Q29 0 38 5Q48 1 54 12Q62 8 65 19Q70 20 75 17Q80 10 86 14L107 13 89 18Q88 21 78 21L70 27 58 30 43 30 35 23 17 23Z");
        this.stroke("#fdfbff99", 2, "M12 14Q19 8 26 10Q34 1 41 8M28 24L38 24 48 30M79 18L100 14");
        c.restore();
      }
      return;
    }
    // 首关两个山口都正好容纳原稿的一对雪峰。其余山口按照各自的峰间距离铺开。
    if (ridge && ridge.peaks.length && !(ridge.peaks.length === 2 && ridge.peaks[1] - ridge.peaks[0] === 9)) {
      ridge.strip ??= projectRidge(ridge, this.art.range);
      c.drawImage(ridge.strip, -64 - x, -64 - y);
    } else {
      const left = -113 - x;
      c.drawImage(this.art.range, left, -146 - y, 1032, 344);
      if (left + 1032 < 64) {
        c.save();
        c.translate(left + 2064, 0);
        c.scale(-1, 1);
        c.drawImage(this.art.range, 0, -146 - y, 1032, 344);
        c.restore();
      }
    }
    this.rect(this.wash(-64 - y, 128 - y, "#7cc4fa", "#e5ebfc33", "#d3d4ef8b"));
  }

  // 一棵树跨越多格。先画完远山，再在 7 号格一次落笔，避免树枝接缝。
  readonly roots: [number, number][] = [];
  tree(id: number) {
    if (id === 7) this.roots.push([this.column * 64, this.row * 64]);
    // 第二关两处只有 17 号树干，上面没有 8 号树冠。单独取树干和根部，保留山峰。
    if (id !== 17 || this.map["resolveTileIndex"](this.column * 16, (this.row - 1) * 16) === 8) return;
    const c = this.c;
    c.save();
    c.clip(new Path2D("M5 8L10 11 8 3 13 5 17 11 22 15 21 3 26 6 29 1 32 10 37 15 42 7 49 3 45 11 54 7 53 65H2Z"));
    c.drawImage(this.art.tree, 250, 400, 294, 352, 3, 0, 50, 60);
    c.restore();
    this.fill("#13281c", "M2 64L13 58 25 54 32 56 43 53 55 57 64 64Z");
    this.moss(19, 58, 26, 1);
  }

  canopy(long: boolean) {
    const c = this.c;
    const sx = long ? 800 : 15, sw = long ? 950 : 750;
    const x = long ? 5 : -4, w = long ? 187 : 133;
    if (!long) c.transform(1, 0, 0.15, 1, 0, 0);
    c.save();
    c.filter = "hue-rotate(17deg) saturate(119%) brightness(128%)";
    c.drawImage(this.art.tree, sx, 108, sw, 363, x, 0, w, 72);
    c.restore();
    c.drawImage(this.art.tree, sx, 471, sw, 282, x, 72, w, 56);
    if (!long) c.transform(1, 0, -0.15, 1, 0, 0);
    c.clip(new Path2D("M57 128L70 125 73 119 93 117 107 120 119 120 131 128 121 134 104 142 87 139Z"));
    this.fill("#13281c", "M55 128L77 124 104 123 132 128 111 133Z");
    c.drawImage(this.art.ledge, 15, 288, 279, 82, 55, 114, 80, 23);
    this.rect(this.wash(121, 136, "#00151800", "#001518c9"), 54, 121, 83, 15);
    this.moss(76, 125, 33, 1);
  }
}

function paint(map: TileMap, art: Art) {
  const sheet = document.createElement("canvas");
  sheet.width = map.getPixelWidth() * 4;
  sheet.height = map.getPixelHeight() * 4;
  const c = sheet.getContext("2d")!;
  const brush = new Valley(c, map, art);
  c.fillStyle = "#041211";
  c.fillRect(0, 0, sheet.width, sheet.height);
  c.globalAlpha = 0.43;
  const span = sheet.height;
  for (let x = 0; x < sheet.width; x += span) c.drawImage(art.wall, x, 0, span, span);
  c.globalAlpha = 1;
  c.drawImage(recesses(map), 0, 0, sheet.width, sheet.height);

  for (let y = 0; y < sheet.height; y += 64) for (let x = 0; x < sheet.width; x += 64) {
    const id = map["resolveTileIndex"](x / 4, y / 4);
    brush.column = x / 64;
    brush.row = y / 64;
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, 64, 64);
    c.clip();
    brush.tile(id, (brush.column ^ (brush.row * 7)) % 3);
    c.restore();
  }
  for (const [x, y] of brush.roots) {
    c.save();
    c.translate(x, y);
    brush.canopy(map["resolveTileIndex"](x / 4 + 32, y / 4) === 16);
    c.restore();
  }
  return sheet;
}

export async function loadLandscape() {
  const [wall, ledge, tree, leaves, range, slate, works] = await Promise.all([
    load("game1-hd/a-landwall.webp"), load("game1-hd/a-landledge.webp"),
    load("game1-hd/a-landtree.webp"), load("game1-hd/a-landherbs.webp"), load("game1-hd/a-landrange.webp"),
    load("game1-hd/a-landslate.webp"), load("game1-hd/a-landworks.webp"),
  ]);
  const herbs = document.createElement("canvas");
  herbs.width = leaves.width;
  herbs.height = leaves.height;
  const c = herbs.getContext("2d")!;
  c.filter = "hue-rotate(15deg) saturate(144%) brightness(104%)";
  c.drawImage(leaves, 0, 0);
  const cache = new WeakMap<TileMap, HTMLCanvasElement>();
  const drawWorks = worksTerrain(works);
  return (ctx: CanvasRenderingContext2D, map: TileMap, atlas = TileMap.loadedAtlasId) => {
    if (atlas === 1 || atlas === 2) return drawWorks(ctx, map, atlas);
    if (!cache.has(map)) cache.set(map, paint(map, { wall, ledge, tree, herbs, range, slate }));
    const w = map.viewportWidth, h = map.viewportHeight;
    ctx.drawImage(cache.get(map)!, map["viewportOriginX"] * 4, map["viewportOriginY"] * 4, w * 4, h * 4, 0, 0, w, h);
  };
}
