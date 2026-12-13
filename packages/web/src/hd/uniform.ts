// 按原包小图编号画出衣袖、帽子、手持物等独立部件。每块只画一次，图层关系由原包决定。
type Paint = string | CanvasGradient;
type Ctx = CanvasRenderingContext2D;
const ink = "#0a101a";
const dyes = [
  ["#223333", "#556666", "#999999", "#ccccdd", "#f6fbff"],
  ["#774400", "#bb6600", "#ee8800", "#ffbb00", "#ffe27d"],
  ["#336611", "#447733", "#77aa44", "#99cc66", "#daf49a"],
  ["#293313", "#585b00", "#8f9c21", "#d0e057", "#e3ea99"],
  ["#192638", "#33546e", "#6286a2", "#a4c0d0", "#dfe8fa"],
];

export class Tailor {
  readonly dye: string[];
  readonly leather: string;
  constructor(readonly ctx: Ctx, readonly palette: number) {
    this.dye = dyes[palette];
    this.leather = palette === 4 ? "#7c2405" : "#303539";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
  }

  wash(top: number, bottom: number, ...colors: string[]) {
    const mix = this.ctx.createLinearGradient(0, top, 0, bottom);
    colors.forEach((color, i) => mix.addColorStop(i / (colors.length - 1), color));
    return mix;
  }

  shape(d: string, color: Paint, edge = 0.88) {
    const path = new Path2D(d);
    this.ctx.fillStyle = color;
    this.ctx.fill(path);
    if (edge > 0) {
      this.ctx.lineWidth = edge;
      this.ctx.strokeStyle = ink;
      this.ctx.stroke(path);
    }
  }

  line(d: string, color = ink, w = 0.48) {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = w;
    this.ctx.stroke(new Path2D(d));
  }

  box(x: number, y: number, w: number, h: number, color: Paint) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  cloth(d: string, top: number, end: number, far = false) {
    const [dark, mid, base, light, shine] = this.dye;
    // 二代海军蓝只在褶皱的边缘有白色高光，大片衣料沿用图集中的蓝灰色。
    const navy = this.palette === 4;
    this.shape(d, this.wash(top, end, far ? base : navy ? mid : light, far ? mid : navy ? base : shine,
      far ? mid : base, far ? dark : mid, dark));
  }

  arm(d: string, top: number, end: number) {
    this.shape(d, this.wash(top, end, "#b4512f", "#ffae67", "#ffd78a", "#eb8644", "#883521"));
  }

  // 裤管的褶皱与护膝随腿部前后关系换色。
  knee(x: number, y: number, far = false) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    this.shape("M0 0L3 -.4 4.3 .5 4 3 1.1 3.7 -.4 2Z",
      this.wash(0, 3, far ? "#89999a" : "#dbe8e6", "#687d81", this.leather), .6);
    this.line("M.3 .5L2.9 .1", "#fbffff", .44);
    c.restore();
  }

  boot(x: number, y: number, w: number, right: boolean, far = false, angle = 0) {
    const c = this.ctx;
    c.save();
    c.translate(x + w / 2, y + 2.5);
    c.rotate(angle);
    c.scale((right ? 1 : -1) * w / 9, 1);
    c.translate(-4.5, -2.5);
    this.shape("M.6 .6L5 .3 5.6 1.6 8.1 2.4 8.6 3.5 8.5 4.6H.5Z",
      this.wash(0, 4, this.leather, this.palette === 4 ? "#a43b10" : far ? this.dye[0] : this.dye[1], "#1f2428"));
    this.line("M.5 3.8L3 3.9 4 3.5 8.3 3.8", ink, .64);
    this.line("M5.1 2.3L6.7 2.6 7.6 3M2 .8L4 1", far ? this.dye[2] : this.dye[3], .5);
    this.line("M3.4 1L4.3 2M4.7 .8L5.4 1.7", "#151626", .4);
    c.restore();
  }

  belt(x: number, y: number, w: number) {
    this.box(x, y, w, 2.5, ink);
    this.box(x + .4, y + .4, w - .8, 1.6, this.leather);
    this.box(x + w / 2, y + .25, 2.3, 1.8, "#859394");
    this.box(x + w / 2 + .4, y + .5, 1.5, .65, "#d0d4b1");
    for (const a of [x + 1, x + w - 3]) this.box(a, y, 1.25, 2.5, this.dye[1]);
  }
}

export type CellArt = (id: number, width: number, height: number, palette: number) => HTMLCanvasElement;

// 每一代有自己独立的小图编号。军官另有一张图集。
export function wardrobe(draw: (pen: Tailor, id: number) => void): CellArt {
  const atlas = new Map<number, HTMLCanvasElement>();
  return (id, width, height, palette) => {
    const key = palette * 4096 + id;
    let tile = atlas.get(key);
    if (!tile) {
      tile = document.createElement("canvas");
      tile.width = width * 4;
      tile.height = height * 4;
      const c = tile.getContext("2d")!;
      c.scale(4, 4);
      draw(new Tailor(c, palette), id);
      atlas.set(key, tile);
    }
    return tile;
  };
}

// 先应用每个小图自己的旋转，再按整个人物的朝向绕原锚点镜像。一级缩放仅去掉四倍率。
export function drawUnit(ctx: Ctx, x: number, y: number, flipX: boolean, flipY: boolean,
  parts: ArrayLike<number>, dx: ArrayLike<number>, dy: ArrayLike<number>,
  widths: ArrayLike<number>, heights: ArrayLike<number>,
  palette: number, art: CellArt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  for (let i = 0; i < parts.length; i++) {
    const raw = parts[i], id = raw & 0xfff;
    const w = widths[id], h = heights[id];
    const image = art(id, w, h, palette);
    const turn = (raw >>> 12) & 3;
    ctx.save();
    ctx.translate(dx[i] + (turn & 1 ? h : w) / 2, dy[i] + (turn & 1 ? w : h) / 2);
    if (raw & 0xc000) ctx.scale(raw & 0x8000 ? -1 : 1, raw & 0x4000 ? -1 : 1);
    if (turn) ctx.rotate(-turn * Math.PI / 2);
    ctx.drawImage(image, 0, 0, w * 4, h * 4, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.restore();
  return true;
}
