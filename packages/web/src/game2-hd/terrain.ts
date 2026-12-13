import type { TileMap } from "../../../game2/src/TileMap.ts";

export interface TerrainArt {
  sea: HTMLImageElement;
  cabin: HTMLImageElement;
  harbor: HTMLImageElement;
}

type Ctx = CanvasRenderingContext2D;
const TILE = 8, CHUNK = 16, SIZE = TILE * CHUNK;
const empty = { id: -1, collision: 0 };

// 从原地图只读取一次。1 是实心墙，2 是可横穿的站立面，4 是梯身。
// 第六关有八个超出调色表的网格块，原画面跳过，不能再拿它们查碰撞条带。
function layout(map: TileMap) {
  const cols = map.getMapWidth() / TILE, rows = map.getMapHeight() / TILE;
  const outdoor = map.layerMode === 2;
  const grid = Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => {
    const id = map.sampleForegroundTile(x * TILE, y * TILE);
    if (!Number.isInteger(id) || id < 0 || id === 255) return empty;
    return { id, collision: map.sampleCollision(x * TILE, y * TILE) };
  }));
  const at = (x: number, y: number) => grid[y]?.[x] ?? empty;
  const ladders: { x: number; y: number; length: number }[] = [];
  const fixtures: { x: number; y: number; id: number }[] = [];
  const anchors = outdoor ? [38, 120, 191, 193, 196, 210, 222, 223, 226] : [23, 37, 91];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const { id, collision } = at(x, y);
      if (collision === 4 && at(x - 1, y).collision !== 4 && at(x, y - 1).collision !== 4) {
        let length = 1;
        while (at(x, y + length).collision === 4) length++;
        ladders.push({ x: x * TILE, y: (y - 1) * TILE, length });
      }
      // 格栅 167/168 也会单独铺设。只有下方的 116/169 才带一枚红色朝下标记。
      if (!outdoor && id === 116 && at(x + 1, y).id === 169) {
        fixtures.push({ x: x * TILE, y: y * TILE, id });
      } else if (anchors.includes(id) && (!collision || outdoor && id === 120)) {
        fixtures.push({ x: x * TILE, y: y * TILE, id });
      }
    }
  }
  // b.bin 的第 15 块是海平线，第七关从专用的海面循环段起步。
  let horizon = 0;
  if (outdoor) {
    while (horizon < rows * TILE && map.sampleBackgroundTile(0, horizon) < 15) horizon += TILE;
  }
  return { cols, rows, outdoor, horizon, at, ladders, fixtures, chunks: new Map<number, HTMLCanvasElement>() };
}
type Layout = ReturnType<typeof layout>;
const levels = new WeakMap<TileMap, Layout>();

function rect(c: Ctx, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function bolt(c: Ctx, x: number, y: number) {
  rect(c, "#0a1a28", x, y, 1.25, 1.5);
  rect(c, "#6c8799", x, y, 1, 1);
  rect(c, "#b4c3ca", x, y, .75, .25);
}

/** 室外护栏沿原 5–7、15–17 两排瓦片铺设，栏间透出当前远景。 */
function rail(c: Ctx, x: number, y: number, id: number) {
  const upper = id < 10;
  const post = x + (id % 10 === 5 ? 0 : id % 10 === 7 ? 6.5 : 3.25);
  for (const v of upper ? [0, 5.5] : [3]) {
    rect(c, "#122b41", x, y + v, 8, 1.25);
    rect(c, "#6c889e", x, y + v, 8, .5);
  }
  rect(c, "#0f2437", post, y, 1.5, 8);
  rect(c, "#658399", post + .25, y, .5, 8);
  if (!upper) {
    rect(c, "#14273c", post - .5, y + 6, 2.5, 2);
    rect(c, "#778da2", post - .25, y + 6.25, 2, .5);
  }
}

/** 用样片中已有的钢板、舷侧和铆钉带作连续材质，接缝锁在世界坐标。 */
function plate(c: Ctx, harbor: HTMLImageElement, x: number, y: number) {
  c.drawImage(harbor, x % 88 * 5.5, 934 + y % 32 * 5.5, 44, 44, x, y, 8, 8);
}

// 图集中属于组合摆件、周围有透明区域的格子交给整件绘制。
const silhouettes = new Set([1, 4, 14, 38, 39, 48, 49, 59, 69, 98, 105, 106, 107,
  108, 109, 110, 111, 112, 113, 114, 115, 118, 119, 128, 129, 130, 138, 139, 148, 149, 158, 159,
  196, 197, 198]);

function exterior(c: Ctx, harbor: HTMLImageElement, id: number, x: number, y: number) {
  if (id === 86 || id === 207) id = 0;
  if (id >= 193 && id <= 195) id = 30;
  if (id === 79 || id === 153 || id === 168 || id === 169) id = 25;
  if (id === 89 || id === 85 || id === 126) id = 35;
  if (id >= 5 && id <= 7 || id >= 15 && id <= 17) {
    rail(c, x, y, id);
  } else if (id === 25 || id === 35 || id < 60 && id % 10 === 0) {
    const slice = id === 25 || id === 35 ? 52 : 17;
    const row = id === 25 || id === 35 ? (id - 25) / 10 : id / 10;
    c.drawImage(harbor, x % 80 * 5.5, 596 + row * slice, 44, slice, x, y, 8, 8);
  } else if (id === 64 || id === 65 || id === 67) {
    c.drawImage(harbor, x % 80 * 5.5, 658, 44, 44, x, y, 8, 8);
  } else if (!silhouettes.has(id)) {
    plate(c, harbor, x, y);
    if (id === 248 || id === 249) {
      c.drawImage(harbor, 484, 855, 64, 28, x, y + 5, 8, 3);
    } else if (id === 189 || id === 199) {
      c.drawImage(harbor, 486, 750, 32, 34, x + 2, y, 4, 8);
    } else if (id === 127) {
      c.drawImage(harbor, 338, 751, 46, 32, x, y + 2, 8, 6);
    } else if (id === 216 || id === 202) {
      rect(c, "#102337", x, y, id === 216 ? .5 : 8, id === 216 ? 8 : .5);
      bolt(c, x + 1, y + 1);
    }
  }
}

function interior(c: Ctx, harbor: HTMLImageElement, id: number, x: number, y: number) {
  if (id <= 6 || id === 9 || id === 146 || id >= 117 && id <= 119) {
    c.drawImage(harbor, x % 80 * 5.5, 658, 44, 44, x, y, 8, 8);
    rect(c, "#164d5877", x, y, 8, 8);
    rect(c, "#102937", x, y, 8, .5);
  } else if (id === 60 || id === 70) {
    rect(c, "#0718258c", x, y, .5, 8);
    rect(c, "#58717e6e", x + .5, y, .5, 8);
    if (id === 70) rect(c, "#63798791", x + 2, y + 3, 1, 1);
  }
}

function structure(c: Ctx, scene: Layout, harbor: HTMLImageElement, col: number, row: number) {
  const { at, outdoor } = scene;
  const { id, collision } = at(col, row);
  if (id === -1) return;
  const x = col * TILE, y = row * TILE;
  const above = at(col, row - 1).collision;
  const top = !(above & 3);
  // 组合件的上沿可站立，原图下半部分却是镂空的。只补贴边线，结构由整件覆盖。
  const bevel = id === 141 && at(col, row - 1).id === 130;
  if (outdoor && ((id >= 120 && id <= 125) || [136, 137, 146, 147].includes(id) || bevel)) {
    if (id >= 136 && id !== 141) exterior(c, harbor, id < 140 ? 25 : 35, x, y);
    if (top) c.drawImage(harbor, x % 80 * 5.5, 702, 44, 3, x, y, bevel ? 2 : 8, .5);
    return;
  }
  if (collision === 0) {
    if (!outdoor) interior(c, harbor, id, x, y);
    else if (id === 148 || id === 149 || id === 158 || id === 159) {
      // 同件装饰有时靠海，有时背后还有甲板。沿左侧两格外的底纹补齐。
      const deck = at(col - (id % 10 - 6), row).id;
      if (deck === 0 || deck === 10) exterior(c, harbor, deck, x, y);
    } else exterior(c, harbor, id, x, y);
    return;
  }
  const below = at(col, row + 1).collision;
  const left = !(at(col - 1, row).collision & 3);
  const right = !(at(col + 1, row).collision & 3);
  if (top && collision !== 4) {
    c.drawImage(harbor, x % 80 * 5.5, 702, 44, 41, x, y, 8, 8);
    rect(c, outdoor ? "#bbc9d8" : "#9cbcc6", x, y, 8, .5);
  } else {
    plate(c, harbor, x, y);
    if (!outdoor) rect(c, "#03435255", x, y, 8, 8);
    if (collision === 1 && (left || right)) {
      const edge = left ? x : x + 6;
      rect(c, "#182b40", edge, y, 2, 8);
      rect(c, "#7892a5", left ? x : x + 7.5, y, .5, 8);
      bolt(c, edge + .5, y + 3);
    }
    if (collision === 2) {
      rect(c, "#122334", x, y, 8, 8);
      for (let u = 0; u < 8; u += 2) rect(c, "#395366", x + u, y, 1, 6);
    }
    if (!outdoor && collision === 1 && !below) {
      rect(c, "#0e212d", x, y + 6, 8, 2);
      rect(c, "#486a80", x, y + 6, 8, .5);
    }
  }
}

// 甲板样片中的整块舰体沿原 120 号瓦片对齐。左边落点在本行，右边高一格。
// 只取结构轮廓，空隙处仍能看到随镜头移动的海面与栏杆。
function superstructure(c: Ctx, harbor: HTMLImageElement) {
  c.save();
  c.translate(0, -8);
  c.scale(96 / 546, 48 / 324);
  c.translate(-264, -374);
  c.beginPath();
  c.moveTo(264, 426);
  for (const [x, y] of [[275,426],[275,420],[330,420],[330,427],[583,427],[636,374],[771,374],
    [807,408],[807,698],[496,698],[473,591],[518,591],[518,535],[536,510],[511,510],
    [491,493],[285,493],[275,486],[275,461],[264,461]]) c.lineTo(x, y);
  c.clip();
  c.drawImage(harbor, 264, 374, 546, 324, 264, 374, 546, 324);
  c.restore();
}

function hatch(c: Ctx, harbor: HTMLImageElement, cabin: boolean) {
  const height = cabin ? 40 : 48;
  rect(c, "#0b1a29", 0, 0, 32, height);
  rect(c, "#60788c", 1, .75, 30, height - .75);
  rect(c, "#263f54", 1.75, 1.5, 28.5, height - 1.5);
  rect(c, "#0e1e30", 4, 4, 24, height - 4);
  rect(c, "#31485b", 5, 5, 22, height - 5);
  c.drawImage(harbor, 53, 741, 102, 173, 6, 6, 20, height - 6);
  rect(c, "#0e243753", 6, 6, 20, height - 6);
  for (let y = 10; y < height - 4; y += 14) {
    bolt(c, 2, y);
    bolt(c, 28.5, y);
    c.drawImage(harbor, 484, 855, 64, 28, 3, y + 2, 5, 2.5);
  }
  rect(c, "#0c1a28", 10, 1, 12, 3.5);
  rect(c, cabin ? "#75b196" : "#ba8b51", 11, 1.75, 10, 1.5);
  rect(c, "#b6d8db63", 11, 1.75, 10, .5);
  rect(c, "#526c7c", 10, 11, 12, 7);
  rect(c, "#081b28", 10.75, 11.75, 10.5, 5.5);
  rect(c, "#2a4856", 11, 12, 9, 2);
  rect(c, "#0d1d29", 21, 23, 3, 5);
  rect(c, "#93a4a3", 17, 24, 6, 1);
  c.drawImage(harbor, 497, 648, 298, 46, 4, height - 3, 24, 3);
}

function marker(c: Ctx, harbor: HTMLImageElement) {
  rect(c, "#06131e", .25, -15.75, 15.5, 31.5);
  c.drawImage(harbor, 390, 743, 76, 115, .75, -15.25, 14.5, 30.5);
  rect(c, "#0c2336", 2, .5, 12, 11.5);
  for (let i = 0; i < 5; i++) {
    for (const x of [3 + i, 12 - i]) {
      const y = 1.5 + i * .875;
      rect(c, "#922d2f", x, y + .5, 1, 3);
      rect(c, "#d35241", x, y, 1, 2.25);
      rect(c, "#ee8c68", x, y, 1, .5);
    }
  }
}

// 193 的箱体可站立，196 是栏杆旁的背景箱。前者的亮边保留在碰撞起点 y+8。
function chest(c: Ctx, harbor: HTMLImageElement, solid: boolean) {
  rect(c, "#0b1824", 0, 8, 32, 16);
  c.drawImage(harbor, 1015, 740, 73, 106, .75, 13, 30.5, 10);
  c.drawImage(harbor, 286, 422, 40, 27, .25, 5.5, 31.5, 8);
  for (const x of [3, 26]) {
    c.drawImage(harbor, 855, 710, 17, 50, x, 5.25, 3, 18);
    bolt(c, x + .75, 19);
  }
  rect(c, "#162235", .5, 13, 31, 1.25);
  rect(c, "#142032", 12.5, 9.5, 7, 8);
  rect(c, "#b17a3d", 13.25, 10, 5.5, 6.75);
  rect(c, "#efc173", 13.25, 10, 5.5, 1.25);
  rect(c, "#322b2b", 15.25, 12.75, 1.5, 2.5);
  if (solid) rect(c, "#bbc9d8", 0, 8, 32, .5);
}

function fixture(c: Ctx, harbor: HTMLImageElement, id: number) {
  if (id === 120) superstructure(c, harbor);
  else if (id === 116) marker(c, harbor);
  else if (id === 193 || id === 196) chest(c, harbor, id === 193);
  else if (id === 38) {
    // 小型舰桥装饰的基座、装甲板与斜向轮廓，原图中整件不参与碰撞。
    c.drawImage(harbor, 497, 648, 298, 46, 17, 46, 38, 8);
    c.drawImage(harbor, 568, 532, 96, 84, 25, 23, 17, 23);
    c.translate(36, 23);
    c.rotate(Math.PI / 6);
    c.drawImage(harbor, 277, 425, 187, 63, -36, -6, 26, 12);
    c.drawImage(harbor, 658, 412, 140, 166, -13, -10, 23, 20);
  } else if (id === 222 || id === 23) hatch(c, harbor, id === 23);
  else if (id === 223) {
    c.beginPath();
    c.arc(12, 12, 9.5, 0, Math.PI * 2);
    c.arc(12, 12, 6.25, 0, Math.PI * 2, true);
    c.clip();
    c.drawImage(harbor, 279, 516, 67, 68, 2, 2, 20, 20);
  } else if (id === 191) {
    // 成排的短接头。用低饱和度铜色区分接箍和外侧通风格。
    c.drawImage(harbor, 486, 746, 32, 42, 1, .5, 6, 15);
    for (const y of [4, 10]) {
      rect(c, "#14232f", .5, y, 7, 2.5);
      rect(c, "#aa7144", .5, y, 7, 1.5);
      rect(c, "#c49c66", 1.5, y, 3, .5);
    }
  } else if (id === 226) {
    c.drawImage(harbor, 390, 743, 76, 115, 0, 0, 16, 24);
  } else if (id === 210 || id === 37) {
    const h = id === 210 ? 24 : 16;
    rect(c, "#091a2a", 0, 0, 16, h);
    c.drawImage(harbor, 1014, 741, 74, 138, .5, .5, 15, h - 1);
    rect(c, "#0e2437", 2, 2, 12, 5);
    rect(c, id === 210 ? "#b57c4b" : "#599581", 3, 3, 9, 2.5);
    rect(c, "#8ea7b8", 2, 7, 12, .5);
    for (let i = 3; i < 13; i += 3) {
      rect(c, "#0b1c2b", i, 9, 1.75, 3);
      rect(c, "#798d93", i, 9.5, 1.25, 1.5);
    }
    if (id === 210) c.drawImage(harbor, 632, 785, 80, 66, 2, 14, 12, 8);
  } else if (id === 91) {
    rect(c, "#0a1a27", 0, 0, 40, 17);
    rect(c, "#243e50", 1, 0, 38, 15);
    rect(c, "#516b74", 2, 2, 36, .75);
    for (let x = 5; x < 36; x += 2) rect(c, "#102738", x, 4, 1, 7);
    rect(c, "#9bbda9", 4, 12, 32, 1);
  }
}

function ladder(c: Ctx, harbor: HTMLImageElement, x: number, y: number, length: number) {
  rect(c, "#101e2b", x, y, 16, 8);
  c.drawImage(harbor, 852, 679, 88, 68, x, y - 4, 16, 12);
  for (let i = 1; i <= length; i++) {
    c.drawImage(harbor, 852, 747, 88, 39, x, y + TILE * i, 16, 8);
  }
}

/** 按需缓存 128×128 逻辑像素的透明前景。只保留视口与紧邻区域，避免整图放大四倍常驻。 */
function chunk(scene: Layout, harbor: HTMLImageElement, left: number, top: number) {
  const key = top * scene.cols * TILE + left;
  const cached = scene.chunks.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE * 4;
  const c = canvas.getContext("2d")!;
  c.setTransform(4, 0, 0, 4, -left * 4, -top * 4);
  for (let y = top; y < top + SIZE; y += TILE) {
    for (let x = left; x < left + SIZE; x += TILE) {
      structure(c, scene, harbor, x / TILE, y / TILE);
    }
  }
  for (const { x, y, id } of scene.fixtures) {
    if (x + 96 <= left || x >= left + SIZE || y + 56 <= top || y - 16 >= top + SIZE) continue;
    c.save();
    c.translate(x, y);
    fixture(c, harbor, id);
    c.restore();
  }
  for (const { x, y, length } of scene.ladders) {
    if (x + 16 <= left || x >= left + SIZE || y + TILE * (length + 1) <= top || y - 4 >= top + SIZE) continue;
    ladder(c, harbor, x, y, length);
  }
  if (scene.chunks.size >= 12) scene.chunks.delete(scene.chunks.keys().next().value!);
  scene.chunks.set(key, canvas);
  return canvas;
}

function ocean(c: Ctx, sea: HTMLImageElement, scene: Layout, x: number, y: number) {
  const openWater = scene.horizon <= 172;
  // 舰外纵深超过三屏，压缩远景纵向视差，让不同层甲板均能看到远岸。
  const horizon = openWater ? scene.horizon - y : 55 + (scene.horizon - y) / 18;
  const shift = openWater ? 0 : x * 22 / (scene.cols * TILE - 176);
  // sea.webp 的地平线位于原图约 61.4% 的位置。
  c.drawImage(sea, -shift, horizon - 184, 264, 300);
  if (!openWater) return;
  // 末关的相机横向不停回卷，让远山留在远处，水纹随镜头移动。
  for (let row = 0; row < 13; row++) {
    const offset = (x + row * row * 23) % 96;
    for (let left = -offset; left < 176; left += 96) {
      const y = horizon + 4 + row * 7;
      rect(c, "#acd9e344", left, y, 3 + row % 4, .5);
      rect(c, "#acd9e352", left + 4 + row % 4, y - .5, 1.5 + row / 2, .75);
      rect(c, "#18486c45", left + 12, y + 1, 5 + row / 2, .5);
    }
  }
}

/** 调用方已裁切到 176×172，并将逻辑坐标放大四倍。 */
export function drawTerrain(ctx: Ctx, map: TileMap, source: HTMLCanvasElement, art: TerrainArt): void {
  if (map.collisionStepX !== TILE || map.collisionStepY !== TILE) {
    ctx.drawImage(source, 0, 0);
    return;
  }
  let scene = levels.get(map);
  if (!scene) levels.set(map, scene = layout(map));
  const x = map.cameraX, y = map.cameraY;
  ctx.save();
  if (scene.outdoor) ocean(ctx, art.sea, scene, x, y);
  else {
    const dx = x * 48 / (map.getMapWidth() - 176);
    const dy = y * 52 / (map.getMapHeight() - 172);
    ctx.drawImage(art.cabin, -dx, -dy, 224, 224);
  }
  ctx.imageSmoothingEnabled = false;
  for (let top = y - y % SIZE; top < y + 172 && top < map.getMapHeight(); top += SIZE) {
    for (let left = x - x % SIZE; left < x + 176 && left < map.getMapWidth(); left += SIZE) {
      ctx.drawImage(chunk(scene, art.harbor, left, top), left - x, top - y, SIZE, SIZE);
    }
  }
  ctx.restore();
}
