import { getCachedImage, getResourceAsStream, ResourceArchive, type Image } from "@red-devil/j2me-shim";
import type { GameScreen } from "../../../game1/src/GameScreen.ts";
import { ActorType } from "../../../game1/src/constants.ts";

export interface TerrainArt {
  valley: HTMLImageElement;
  cave: HTMLImageElement;
  rock: HTMLImageElement;
  steel: HTMLImageElement;
}

type Ctx = CanvasRenderingContext2D;
type Random = (limit: number) => number;
const VIEW = 176, TILE = 16;

function surface(width: number, height: number): Ctx {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

// 纹理只取决于地图坐标。滚回、重开和切画质都不消耗游戏的随机数。
function brushes(seed: number): Random {
  seed = Math.imul(seed, 0x9e3779b9);
  return limit => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * limit);
  };
}

function box(c: Ctx, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function facet(c: Ctx, color: string, ...xy: number[]) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.fill();
}

/** 山体与天空的交线取自原图集。沿用岩尖和凹口，远山、云、树冠另画。 */
function mountainMask() {
  const original = getCachedImage<Image>("/res/image.bin", 4);
  const c = surface(original.getWidth(), original.getHeight());
  c.drawImage(original.source(), 0, 0);
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const p = pixels.data;
  for (let i = 0; i < p.length; i += 4) {
    // 图集的蓝紫远景和雪峰用这组色，保留灰色岩石的冷色高光。
    if (p[i + 2] > 215 || p[i + 2] > 160 && p[i + 2] - p[i] > 28) p[i + 3] = 0;
  }
  c.putImageData(pixels, 0, 0);
  for (const id of [7, 8, 16, 17]) c.clearRect(id % 9 * TILE, Math.floor(id / 9) * TILE, TILE, id === 17 ? 11 : TILE);
  return c.canvas;
}

// 中景用双倍像素，叶簇分成阴面、向光面两层，留出枝间的天空。
function tree(c: Ctx, x: number, y: number, rand: Random) {
  c.save();
  c.translate(x, y);
  facet(c, "#1a3030", 17, 64, 28, 58, 31, 46, 9, 24, 33, 40, 51, 18, 36, 47, 37, 59, 44, 64);
  facet(c, "#765d45", 23, 62, 31, 44, 13, 28, 34, 43, 33, 52);
  facet(c, "#a6845e", 28, 57, 31, 43, 21, 35, 33, 44);
  facet(c, "#374237", 32, 62, 36, 49, 61, 27, 37, 52, 37, 60);
  facet(c, "#263533", 34, 42, 30, 21, 27, 13, 31, 16, 36, 36);
  const leaves = ["#163b37", "#225044", "#386347", "#537e49", "#74964c", "#93ac5f"];
  for (const [cx, cy] of [[12, 25], [53, 22], [29, 27], [13, 15], [41, 18], [28, 10], [49, 10]]) {
    const offset = rand(9) - 4;
    for (let i = 0; i < 90; i++) {
      const u = rand(28) - 14, v = rand(17) - 8;
      if (u * u + v * v * 2 > 190) continue;
      const lx = cx + u, ly = cy + v + offset;
      const k = Math.max(0, Math.floor((8 - v) / 5) - rand(2));
      box(c, leaves[k], lx, ly, 2 + rand(5), 2 + rand(3));
      box(c, leaves[k + 1], lx + 1, ly - 1, 2 + rand(3), 2);
      if (rand(3) === 0) box(c, leaves[k + 2], lx, ly - 1, 2, 1);
    }
  }
  c.restore();
}

function valleyLayer(cols: number, rows: number, tiles: Uint8Array, cave: HTMLImageElement) {
  const c = surface(cols * 32, rows * 32);
  const mask = mountainMask();
  for (let i = 0; i < tiles.length; i++) {
    const id = tiles[i];
    c.drawImage(mask, id % 9 * TILE, Math.floor(id / 9) * TILE, TILE, TILE,
      i % cols * 32, Math.floor(i / cols) * 32, 32, 32);
  }
  // 岩壁贴在世界坐标上，沿原地图轮廓逐像素裁切。
  c.globalCompositeOperation = "source-atop";
  c.drawImage(cave, 0, 0, c.canvas.width, c.canvas.height);
  c.globalCompositeOperation = "source-over";
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === 7) tree(c, i % cols * 32, Math.floor(i / cols) * 32, brushes(i));
  }
  return c.canvas;
}

// 第 34 块既是普通的暗岩，也是山洞的深处。用 s.bin 的入口和落点限定洞口，
// 不根据裸岩颜色猜位置。洞内暗部给原作的闪烁箭头和角色留出辨识空间。
function caveMouth(seed: number) {
  const c = surface(192, 256), rand = brushes(seed);
  const edge = [0, 248, 14, 190, 5, 151, 15, 86, 32, 57, 42, 25, 89, 6,
    148, 21, 164, 53, 188, 85, 183, 151, 191, 188, 185, 249];
  facet(c, "#0b1c21", ...edge);
  facet(c, "#040e13", 24, 232, 32, 173, 24, 116, 47, 66, 70, 43,
    121, 38, 148, 58, 165, 108, 161, 153, 170, 228);
  facet(c, "#01070b", 41, 222, 52, 165, 40, 142, 69, 81, 106, 64, 137, 110, 144, 191, 157, 226);
  // 岩片沿着不规则洞缘向内收，亮边只留在迎光面。
  for (let i = 0; i < edge.length - 2; i += 2) {
    const x = edge[i], y = edge[i + 1], u = edge[i + 2], v = edge[i + 3];
    const a = x + Math.round((95 - x) * (0.19 + rand(12) / 100));
    const b = y + Math.round((138 - y) * 0.16);
    facet(c, "#29434a", x, y, u, v, a, b + 9);
    facet(c, "#182e36", x, y, a, b, a - 2, b + 19);
    if (i < 16) facet(c, "#476064", x, y, u, v, x + 6, y + 4);
    if (y < 94) {
      for (let k = 0; k < 22; k++) {
        const mx = x + rand(24) - 12, my = y + rand(11) - 5;
        box(c, ["#294531", "#486b3d", "#70904e"][rand(3)], mx, my, 3 + rand(7), 2 + rand(4));
      }
    }
  }
  facet(c, "#162f31", 0, 248, 39, 216, 151, 216, 192, 248, 192, 256, 0, 256);
  for (let i = 0; i < 80; i++) {
    const y = 220 + rand(34), pad = 255 - y;
    box(c, ["#0c2124", "#254241", "#3d5546"][rand(3)], pad + rand(180 - 2 * pad), y, 3 + rand(18), 1 + rand(3));
  }
  return c.canvas;
}

type Detail = { left: number; top: number; tile: HTMLCanvasElement };

function caves(screen: GameScreen): Detail[] {
  const loader = screen.levelLoader;
  const list: Detail[] = [];
  // 入口图标的锚点在地面上方 38～40 像素，出口参数则直接指向地面格。
  function add(x: number, floor: number) {
    list.push({ left: x - 24, top: floor - 64, tile: caveMouth(x + floor) });
  }
  loader.actorTypeId.forEach((type, i) => {
    if (type !== ActorType.GrabAnchorZone) return;
    add(loader.actorSpawnX[i], (Math.floor(loader.actorSpawnY[i] / TILE) + 3) * TILE);
    const [x, y] = loader.actorExtraData[i]!;
    add(x * TILE, y * TILE);
  });
  return list;
}

// 下面全用 4× 实像素。局部 y=0 始终是该行的落脚线，草尖可在其上。
function crag(c: Ctx, rand: Random) {
  box(c, "#112328", 0, 0, 64, 36);
  for (let x = 0; x < 64;) {
    const w = Math.min(64 - x, 20 + rand(36)), h = 35 + rand(26);
    const cut = x + rand(w), end = x + w, lip = 11 + rand(11);
    facet(c, "#132933", x, 5, end, 5, end - 2, h - 14, cut, h, x, h - 5);
    facet(c, "#314b54", x, 6, end - 2, 6, end - 2, 23, cut, h - 11, x + 1, h - 16);
    facet(c, "#52686b", x, 6, end - 2, 6, end - 6, lip, x + 2, 18);
    facet(c, "#708181", x, 8, end - 4, 9, end - 9, 13, x + 1, 17);
    facet(c, "#233b45", x + 2, 26, end - 5, lip, cut, h - 8);
    for (let i = 0; i < 9; i++) box(c, i < 4 ? "#84908c" : "#425e61", x + rand(w), 9 + rand(11), rand(7), 2);
    x += w;
  }
  box(c, "#345239", 0, 0, 64, 9);
  for (let i = 0; i < 23; i++) {
    const x = rand(64), h = rand(15);
    const color = ["#284f36", "#547536", "#6e9345"][rand(3)];
    box(c, color, x, 3, rand(7) + 3, 2 + h / 2 | 0);
    box(c, color, x + 1, -h, 2, h + 3);
    box(c, color, x - 1, 3 - h, 2, 4);
  }
  box(c, "#98ac5c", 0, 0, 64, 3);
  for (let i = 0; i < 13; i++) box(c, "#c0c578", rand(64), 0, 2 + rand(6), 1);
  // 下垂的藤须与梯子的规则横档有意区分。
  for (let i = 0; i < 2; i++) {
    const x = rand(62), h = 12 + rand(26);
    box(c, "#315038", x, 6, 2, h);
    for (let y = 8; y < h; y += 6) {
      box(c, "#567838", x - 3, y, 5, 3);
      box(c, "#86a748", x + 1, y + 3, 4, 2);
    }
  }
}

function cliffSide(c: Ctx, rand: Random) {
  box(c, "#263e47a0", 0, 0, 64, 64);
  const lip = 19 + rand(20);
  facet(c, "#0e23307d", 13, 0, 64, 0, 60, lip, 64, 64, 38, 64, 29, 49, 24, lip);
  facet(c, "#14262c", 0, lip + 5, 38, lip - 4, 7, lip + 6, 18, lip + 16);
  facet(c, "#526975", 0, 0, 5, 0, 8, lip, 2, lip + 4, 6, 64, 0, 64);
  facet(c, "#3e535c", 4, lip, 7, 5, 14, lip - 5, 29, lip - 2);
  facet(c, "#0d242a", 59, 0, 64, 0, 64, 64, 59, 64, 51, lip);
  for (let i = 0; i < 12; i++) {
    box(c, "#8b999677", rand(11), rand(64), 1 + rand(3), 1 + rand(5));
    box(c, "#52744a9c", 55 + rand(8), rand(64), 3, 1 + rand(4));
  }
}

function masonry(c: Ctx, rand: Random, floor: boolean) {
  box(c, "#201921", 0, 0, 64, 64);
  for (let y = 8; y < 62; y += 18) {
    for (let x = y === 26 ? -32 : 0; x < 64; x += 64) {
      box(c, floor ? "#5a342e" : "#54433e", x, y, 63, 16);
      box(c, floor ? "#925243" : "#876958", x + 1, y, 60, 11);
      box(c, floor ? "#b57755" : "#a8876a", x + 1, y, 61, 2);
      facet(c, "#573f38", x + 61, y, x + 61, y + 12, x + 44, y + 12);
      for (let i = 0; i < 9; i++) box(c, "#6f483d", x + rand(54), y + rand(9) + 2, rand(8), 2);
    }
  }
  box(c, "#d1b08a", 0, 0, 64, 3);
  box(c, "#a58263", 0, 3, 64, 4);
  box(c, "#69453b", 0, 0, 2, 7);
}

function rivet(c: Ctx, x: number, y: number) {
  box(c, "#162726", x, y, 6, 6);
  box(c, "#819076", x + 1, y, 4, 4);
  box(c, "#b2b697", x + 1, y, 3, 1);
}

// 工厂开门为 9/44，关门为 40/42。门缝与边框跟着地图走，箭头仍由原演员自己绘制。
function hatch(open: boolean, wide: boolean) {
  const w = wide ? 48 * 4 : 32 * 4, h = wide ? 80 * 4 : 64 * 4;
  const c = surface(w + 32, h);
  box(c, "#101b1b", 0, 0, w + 32, h);
  box(c, "#060e0c", 16, 12, w, h - 24);
  if (open) {
    facet(c, "#15231f", 16, 8, 27, 21, 27, h - 34, 16, h - 16);
    facet(c, "#244038", w + 16, 8, w + 5, 19, w + 5, h - 39, w + 16, h - 19);
    for (let i = 0; i < 4; i++) box(c, "#26332d", 28 - i * 4, h - 43 + i * 8, w - 24 + i * 8, 3);
  } else {
    for (let y = 16; y < h - 14; y += 32) {
      box(c, "#29372f", 16, y, w, 30);
      box(c, "#3b4838", 16, y, w, 17);
      box(c, "#5a6345", 16, y, w, 2);
      box(c, "#18291f", 26, y + 9, w - 20, 3);
    }
  }
  // 门框磨损与门板深浅固定在世界坐标，不随镜头闪烁。
  const rand = brushes(w + h);
  for (let i = 0; i < w * 5; i++) {
    const x = rand(w + 32), y = rand(h);
    if (!open || x < 16 || x > w + 16) box(c, i % 2 ? "#8f956431" : "#111b1b44", x, y, 2 + rand(8), 2);
  }
  for (const x of [0, w + 16]) {
    box(c, "#374136", x + 1, 1, 14, h - 2);
    box(c, "#6c7956", x + 2, 4, 3, h - 8);
    for (let y = 20; y < h; y += 44) rivet(c, x + 6, y);
    for (let y = 32; y < h - 18; y += 44) {
      box(c, "#1c2623", x + 4, y, 9, 23);
      box(c, "#4b563d", x + 5, y + 1, 7, 20);
    }
  }
  box(c, "#5b664e", 1, 1, w + 30, 13);
  box(c, "#87916c", 2, 2, w + 28, 2);
  for (let x = 6; x < w + 30; x += 20) {
    if (x < 25 || x > w) rivet(c, x, 6);
    else facet(c, "#313a2d", x, 13, x + 8, 5, x + 16, 5, x + 8, 13);
  }
  box(c, "#424e3b", 0, h - 11, w + 32, 11);
  box(c, "#697351", 1, h - 11, w + 30, 2);
  return c.canvas;
}

function warningSign() {
  const c = surface(128, 128);
  box(c, "#181915", 15, 19, 98, 91);
  box(c, "#71261e", 17, 21, 94, 86);
  box(c, "#431c19", 21, 25, 86, 78);
  for (const x of [20, 102]) for (const y of [24, 97]) rivet(c, x, y);
  for (const flip of [false, true]) {
    c.save();
    if (flip) { c.translate(128, 0); c.scale(-1, 1); }
    facet(c, "#988462", 35, 68, 40, 63, 94, 89, 91, 94);
    c.restore();
  }
  facet(c, "#b6aa85", 44, 55, 48, 41, 56, 36, 72, 36, 81, 43, 84, 56, 78, 66, 73, 68,
    73, 77, 55, 77, 55, 68, 47, 65);
  for (const x of [50, 67]) box(c, "#251e1a", x, 51, 11, 9);
  facet(c, "#34231c", 59, 66, 64, 59, 68, 66);
  return c.canvas;
}

function factory(cols: number, tiles: Uint8Array): Detail[] {
  const list: Detail[] = [], sign = warningSign();
  const panel = surface(64, 64);
  box(panel, "#151b18", 16, 3, 36, 58);
  box(panel, "#685335", 18, 4, 31, 54);
  box(panel, "#382822", 21, 8, 25, 45);
  box(panel, "#802c22", 22, 13, 22, 16);
  box(panel, "#b24629", 23, 14, 18, 4);
  for (const y of [36, 42, 48]) box(panel, "#191b19", 24, y, 17, 3);
  const standard = [hatch(false, false), hatch(true, false)], wide = hatch(false, true);
  tiles.forEach((id, i) => {
    const x = i % cols * TILE, y = Math.floor(i / cols) * TILE;
    if (id === 45) list.push({ left: x, top: y, tile: panel.canvas });
    if (id === 21 && tiles[i + 1] === 39 && tiles[i + cols] === 17 && tiles[i + cols + 1] === 18) {
      list.push({ left: x, top: y, tile: sign });
    }
    if (tiles[i - cols] === id) return;
    const open = id === 9 && tiles[i + 1] === 44;
    if (open || id === 40 && tiles[i + 1] === 42) {
      list.push({ left: x - 4, top: y, tile: standard[Number(open)] });
    } else if (id === 40 && tiles[i + 1] === 40 && tiles[i + 2] === 9) {
      list.push({ left: x - 4, top: y, tile: wide });
    }
  });
  return list;
}

function girder(c: Ctx, rand: Random) {
  box(c, "#122025", 0, 0, 64, 64);
  box(c, "#566650", 0, 0, 64, 26);
  box(c, "#c4c593", 0, 0, 64, 3);
  box(c, "#859165", 0, 4, 64, 7);
  box(c, "#323d38", 0, 13, 64, 2);
  box(c, "#43544a", 0, 29, 64, 29);
  box(c, "#273c37", 0, 29, 64, 22);
  box(c, "#192e2f", 10, 31, 45, 16);
  box(c, "#737e5c", 0, 54, 64, 3);
  for (let x = 12; x < 55; x += 5) box(c, "#465747", x, 33, 2, 12);
  for (const x of [2, 56]) {
    rivet(c, x, 33);
    rivet(c, x, 42);
  }
  for (let i = 0; i < 5; i++) box(c, "#647259", rand(64), 4 + rand(7), rand(14), 1);
}

// 工业区的筒身、管顶和钢墙分别取自原图集三组不同的竖向瓦片。
function pipe(c: Ctx, rand: Random, kind: "pipe" | "cap" | "post") {
  const post = kind === "post";
  const colors = post
    ? ["#192624", "#344440", "#546153", "#798269", "#697863", "#526251", "#304643", "#1e2f2d"]
    : ["#1b211f", "#54442c", "#917036", "#b0944e", "#987836", "#71532a", "#473923", "#2d281f"];
  const edges = [3, 6, 11, 17, 22, 31, 43, 53, 61];
  for (let i = 0; i < colors.length; i++) box(c, colors[i], edges[i], 0, edges[i + 1] - edges[i], 64);
  for (let i = 0; i < 34; i++) box(c, "#191c1c48", 6 + rand(51), rand(64), 1 + rand(4), 1 + rand(5));
  if (post) {
    box(c, "#273a34", 30, 0, 11, 64);
    box(c, "#68745f", 31, 0, 2, 64);
    rivet(c, 33, 12);
    rivet(c, 33, 46);
  } else if (kind === "cap" || rand(3) === 0) {
    const y = kind === "cap" ? 0 : 28;
    box(c, "#1b211f", 0, y, 64, 17);
    box(c, "#644e2b", 3, y + 2, 58, 11);
    box(c, "#ac8542", 7, y + 2, 26, 10);
    box(c, "#c4a35e", 5, y + 1, 54, 2);
    box(c, "#422e1f", 39, y + 5, 20, 8);
    rivet(c, 7, y + 4);
    rivet(c, 47, y + 4);
  }
}

// 第四、五关的天空与残墙共用图块。按原图中的紫色 (#311042) 裁出断墙轮廓，
// 红色地平线固定在铁丝网一行，避免背景视差让砖墙压住天空。
function dusk(id: number, row: number, horizon: number) {
  const c = surface(64, 64);
  if ([13, 14, 15, 19, 20].includes(id)) {
    const src = getCachedImage<Image>("/res/image.bin", 5).source();
    c.drawImage(src, id % 8 * TILE, Math.floor(id / 8) * TILE, TILE, TILE, 0, 0, 64, 64);
    const pixels = c.getImageData(0, 0, 64, 64), p = pixels.data;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i] !== 49 || p[i + 1] !== 16 || p[i + 2] !== 66) p[i + 3] = 0;
    }
    c.putImageData(pixels, 0, 0);
    c.globalCompositeOperation = "source-in";
  }
  const sky = c.createLinearGradient(0, -row * 64, 0, (horizon + 1 - row) * 64);
  sky.addColorStop(0, "#291839");
  sky.addColorStop(0.55, "#482143");
  sky.addColorStop(0.78, "#6f2e43");
  sky.addColorStop(1, "#be4835");
  c.fillStyle = sky;
  c.fillRect(0, 0, 64, 64);
  c.globalCompositeOperation = "source-over";
  if (id === 49) {
    box(c, "#49223c80", 0, 14, 64, 5);
    box(c, "#a3434166", 0, 53, 64, 2);
  }
  if (id === 10 || id === 34) {
    const y = id === 10 ? 34 : 32;
    for (let i = -21; i <= 21; i++) {
      const radius = Math.round(Math.sqrt(441 - i * i));
      box(c, id === 34 ? "#78435b" : i < 1 ? "#e3ac70" : "#bb6a46", 32 - radius, y + i, radius * 2, 1);
    }
  }
  if (id === 2 || id === 10 || id === 24) rampart(c, brushes(id), id);
  return c.canvas;
}

// 废墟上层的栏网和墙垛随地图卷动，用偏暗的色阶与可站立的亮边区分。
function rampart(c: Ctx, rand: Random, id: number) {
  if (id === 2 || id === 10 || id === 24) {
    for (const y of [29, 50]) {
      box(c, "#271b26", 0, y, 64, 3);
      for (let x = 4; x < 64; x += 21) facet(c, "#271b26", x, y - 5, x + 9, y + 5, x + 3, y + 3);
    }
    facet(c, "#251d26", 6, 64, 29, 9, 35, 8, 16, 64);
    facet(c, "#764641", 10, 64, 30, 10, 32, 10, 13, 64);
  } else if (id === 23 || id === 50) {
    box(c, "#271c24", 0, 0, 64, 64);
    box(c, "#815847", 0, 1, 63, 9);
    box(c, "#593936", 0, 10, 63, 8);
    box(c, "#754938", 0, 21, 64, 3);
    for (let x = 1; x < 64; x += 16) {
      box(c, "#533535", x, 28, 12, 14);
      box(c, "#71483a", x, 28, 2, 13);
    }
    box(c, "#5b3732", 0, 43, 64, 5);
  } else {
    c.globalAlpha = 0.55;
    box(c, "#2c1f28", 0, 0, 64, 64);
    for (let y = 0; y < 64; y += 32) {
      const x = y === 0 ? 0 : -32;
      for (let u = x; u < 64; u += 64) {
        box(c, "#43272a", u, y, 62, 29);
        box(c, "#563234", u, y, 61, 21);
        box(c, "#734339", u + 2, y, 56, 2);
        for (let i = 0; i < 9; i++) box(c, "#3c282c", u + rand(54), y + rand(21), rand(9), 2);
      }
    }
  }
}

function ladder(c: Ctx, atlas: number, top: boolean) {
  const rail = ["#856039", "#995635", "#778678"][atlas];
  const light = ["#d4ac65", "#d09b63", "#c1c4a0"][atlas];
  const y = top ? 8 : 0;
  for (const x of [4, 49]) {
    box(c, "#142024", x, y, 11, 64 - y);
    box(c, rail, x + 2, y, 7, 64 - y);
    box(c, light, x + 2, y, 2, 64 - y);
    if (top) {
      box(c, "#232424", x - 2, -5, 15, 21);
      box(c, "#d79438", x, -3, 11, 15);
      box(c, "#e1b86b", x, -3, 11, 3);
    }
  }
  for (const h of [14, 46]) {
    box(c, "#122023", 2, h, 60, 11);
    box(c, rail, 4, h, 56, 7);
    box(c, light, 4, h, 56, 3);
    if (atlas === 0) {
      for (const x of [6, 50]) {
        box(c, "#5b6c36", x, h - 2, 8, 12);
        box(c, "#989e4a", x, h - 2, 8, 2);
      }
    }
  }
}

type Part = "grass" | "bank" | "wall" | "floor" | "brick" | "beam" | "pipe" | "cap" | "post" | "ladder" | "exit";

// 仅替换图集中真正画着可站立平台、立柱、梯子的块。爆破物等临时障碍
// 也会把空气格记作实心，不能单靠碰撞码推断应画哪些瓦片。
function part(atlas: number, id: number, collision: number): Part | undefined {
  // 梯子最下格常用普通地面图块，必须按可攀爬区域补到地面。
  if (collision === 2) return "ladder";
  if (collision !== 1) return;
  if (atlas === 0) {
    if (id === 13) return "exit";
    if (id >= 9 && id <= 12 || id === 15) return "grass";
    return "wall";
  } else if (atlas === 1) {
    if (id === 11 || id === 37) return "exit";
    if (id === 8 || id === 9) return "floor";
    if (id >= 3 && id <= 5) return "brick";
  } else {
    if (id === 16 || id === 22 || id === 38) return "exit";
    if ([5, 8, 10, 11, 12].includes(id)) return "beam";
    if ([6, 7, 14].includes(id)) return "pipe";
    if (id === 19 || id === 36) return "cap";
    if ([24, 25, 32].includes(id)) return "post";
  }
}

function piece(atlas: number, kind: Part, seed: number) {
  const c = surface(64, 80);
  c.translate(0, 16);
  const rand = brushes(seed);
  if (kind === "bank" || kind === "wall") cliffSide(c, rand);
  if (kind === "grass" || kind === "bank") crag(c, rand);
  else if (kind === "brick" || kind === "floor") masonry(c, rand, kind === "floor");
  else if (kind === "beam") girder(c, rand);
  else if (kind === "pipe" || kind === "cap" || kind === "post") pipe(c, rand, kind);
  else if (kind === "exit" || kind === "ladder") ladder(c, atlas, kind === "exit");
  return c.canvas;
}

// 载具关可以连续跑过多张地图。将右端 32 像素的墙体叠到下一幅左端，
// 避免背景突然归零，或两边拱门形成显眼的镜像。
function wallOverlap(rock: HTMLImageElement) {
  const c = surface(32 * 4, 216 * 4);
  c.drawImage(rock, -184 * 4, 0, 216 * 4, 216 * 4);
  const alpha = c.createLinearGradient(0, 0, c.canvas.width, 0);
  alpha.addColorStop(0, "#000");
  alpha.addColorStop(1, "transparent");
  c.globalCompositeOperation = "destination-in";
  c.fillStyle = alpha;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  return c.canvas;
}

function terrain(screen: GameScreen, art: TerrainArt) {
  // 8 关在 s.bin 中换算出的 f.bin 条目与关卡号一一对应。
  // 美术层另开流读取，不改变游戏的离屏环形缓冲和共享读指针。
  const input = getResourceAsStream("/res/f.bin");
  if (!input) return;
  const bytes = new Uint8Array(input.available());
  input.read(bytes);
  input.close();
  const map = new ResourceArchive(bytes).reader(screen.levelIndex);
  const atlas = map.readUByte(), cols = map.readUShort(), rows = map.readUShort();
  if (atlas > 2 || map.readUByte() !== TILE || map.readUByte() !== TILE ||
      cols * TILE !== screen.tileMap.getPixelWidth() || rows * TILE !== screen.tileMap.getPixelHeight()) return;
  map.skip(2);
  const tiles = map.buf.subarray(map.position, map.position + cols * rows);
  const cliff = atlas === 0 ? valleyLayer(cols, rows, tiles, art.cave) : null;
  const details = atlas === 0 ? caves(screen) : atlas === 2 ? factory(cols, tiles) : [];
  const overlap = screen.levelIndex === 4 ? wallOverlap(art.rock) : null;
  const cache = new Map<string, HTMLCanvasElement>();
  const underParapet = new Set<number>();
  const blocks = Array.from(tiles, (id, i) => {
    const x = i % cols, y = Math.floor(i / cols);
    let kind = part(atlas, id, screen.tileMap.queryColumnTileAt(x, y, false));
    if (!kind) {
      if (atlas !== 1) return;
      if ([2, 10, 13, 14, 15, 19, 20, 24, 34, 48, 49].includes(id)) {
        const key = "sky" + id + "-" + y;
        if (!cache.has(key)) cache.set(key, dusk(id, y, screen.levelIndex === 4 ? 4 : 6));
        return { tile: cache.get(key)!, wall: false };
      }
      if (id === 23 || id === 50) underParapet.add(x);
      else if (underParapet.has(x)) id = 52 + i % 4;
      else return;
      const key = "ruin" + id;
      if (!cache.has(key)) {
        const c = surface(64, 64);
        rampart(c, brushes(id), id);
        cache.set(key, c.canvas);
      }
      return { tile: cache.get(key)!, wall: false };
    }
    if (kind === "floor") underParapet.delete(x);
    if (kind === "grass" && screen.tileMap.queryColumnTileAt(x, y + 1, false) === 1) kind = "bank";
    const seed = kind === "ladder" || kind === "exit" ? 0 : (i ^ (i >> 3)) % 8;
    const key = kind + seed;
    if (!cache.has(key)) cache.set(key, piece(atlas, kind, seed));
    return { tile: cache.get(key)!, wall: kind === "wall" };
  });
  return { atlas, cols, rows, cliff, overlap, blocks, details };
}

const layers = new WeakMap<GameScreen["tileMap"], ReturnType<typeof terrain>>();

/** 使用与原作相同的相机原点，调用方已将 176×176 游戏区放大四倍。 */
export function drawTerrain(ctx: Ctx, screen: GameScreen, source: HTMLCanvasElement, art: TerrainArt): void {
  if (!layers.has(screen.tileMap)) layers.set(screen.tileMap, terrain(screen, art));
  const stage = layers.get(screen.tileMap);
  if (!stage) {
    ctx.drawImage(source, 0, 0, VIEW, VIEW, 0, 0, VIEW, VIEW);
    return;
  }
  const { atlas, cols, rows, cliff, overlap, blocks } = stage;
  const x = screen.cameraX >> 10, y = screen.cameraY >> 10;
  const dx = x / (cols * TILE - VIEW);
  const dy = rows * TILE === VIEW ? 0 : y / (rows * TILE - VIEW);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW, VIEW);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  if (cliff) {
    ctx.drawImage(art.valley, -32 * dx, -20 - 16 * dy, 208, 128);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cliff, 2 * x, 2 * y, VIEW * 2, VIEW * 2, 0, 0, VIEW, VIEW);
  } else if (overlap) {
    for (let left = -(Math.round(x / 2) / 4 % 184); left < VIEW; left += 184) {
      ctx.drawImage(art.rock, left, 0, 216, 216);
      ctx.drawImage(overlap, left, 0, 32, 216);
    }
  } else {
    ctx.drawImage(atlas === 1 ? art.rock : art.steel, -40 * dx, screen.levelIndex === 7 ? -y : -40 * dy, 216, 216);
  }
  ctx.imageSmoothingEnabled = false;
  for (const { left, top, tile } of stage.details) {
    const w = tile.width / 4, h = tile.height / 4;
    if (left + w > x && left < x + VIEW && top + h > y && top < y + VIEW) {
      ctx.drawImage(tile, left - x, top - y, w, h);
    }
  }
  // 跟 TileMap.resolveTileIndex 一样按地图宽高回卷。任务五连续横移会
  // 越过末列，任务八震动画面会露出下一轮的头两行像素。
  for (let j = Math.max(0, y >> 4); j * TILE < y + VIEW + 4; j++) {
    for (let i = Math.max(0, x >> 4); i * TILE < x + VIEW; i++) {
      const block = blocks[i % cols + (j % rows) * cols];
      if (!block) continue;
      // 被破坏的障碍不能在美术层留下实心墙。
      if (block.wall && screen.tileMap.queryColumnTileAt(i % cols, j % rows, false) !== 1) continue;
      const height = block.tile.height / 4;
      ctx.drawImage(block.tile, i * TILE - x, (j + 1) * TILE - y - height, TILE, height);
    }
  }
  ctx.restore();
}
