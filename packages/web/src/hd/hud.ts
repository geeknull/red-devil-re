import { Tailor } from "./uniform.ts";

// 两套原字模形状相同，保留 8×8 的字距、下沿的红色和上方反光。
// 数字之后依次是数量之间的斜线、一代右侧的乘号和浮动数字前的加号。
const glyphs = [
  "M2.3 1H5.7L7 2.3V5.7L5.7 7H2.3L1 5.7V2.3ZM3.1 2.2V5.8H4.9V2.2Z",
  "M1.3 2.4L3.4 1H5V5.8H7V7H1V5.8H3V2.8H1.3Z",
  "M1 2.4L2.3 1H5.7L7 2.3V4.2L3.1 5.8H7V7H1V4.9L5 3.4V2.3H3V3H1Z",
  "M1 1H5.8L7 2.2V3.2L6 4L7 4.8V5.8L5.8 7H1V5.7H5V4.6H2V3.4H5V2.3H1Z",
  "M1 1H3V4.4H5V2H6L7 3V7H5V5.8H2.2L1 4.6Z",
  "M1 1H7V2.3H3V3.4H5.8L7 4.5V5.9L5.8 7H1V5.7H5V4.6H2.2L1 3.5Z",
  "M2.2 1H6V2.3H3V3.4H5.8L7 4.5V5.8L5.8 7H2.2L1 5.8V2.2ZM3 4.6V5.8H5V4.6Z",
  "M1 1H7V2.5L4.6 7H2.4L5 2.4H1Z",
  "M2.2 1H5.8L7 2.2V3.4L6.2 4L7 4.6V5.8L5.8 7H2.2L1 5.8V4.6L1.8 4L1 3.4V2.2ZM3 2.2V3.4H5V2.2ZM3 4.6V5.8H5V4.6Z",
  "M2.2 1H5.8L7 2.2V5.8L5.8 7H2V5.7H5V4.6H2.2L1 3.5V2.2ZM3 2.2V3.4H5V2.2Z",
  "M1 6L5.8 1.8H7V2.9L2.1 7H1Z",
  "M1 2.9L2.1 2L4 3.6L5.9 2L7 2.9L5.1 4.5L7 6.1L5.9 7L4 5.4L2.1 7L1 6.1L2.9 4.5Z",
  "M3 1H5V3H7V5H5V7H3V5H1V3H3Z",
];

export class Hud extends Tailor {
  constructor(ctx: CanvasRenderingContext2D, readonly second: boolean) {
    super(ctx, 3);
  }

  glyph(x: number, y: number, value: number, alert = false) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    const path = new Path2D(glyphs[value]);
    c.lineWidth = 1.55;
    c.strokeStyle = "#000";
    c.stroke(path);
    const gold = this.second ? "#fcff04" : "#ffce08";
    const red = this.second ? "#fd0225" : "#ff2100";
    const color = c.createLinearGradient(0, 1, 0, 7);
    color.addColorStop(0, alert ? "#ff841a" : "#fff8ab");
    color.addColorStop(.22, alert ? "#ff3700" : gold);
    color.addColorStop(.75, alert ? "#fd1001" : gold);
    color.addColorStop(.87, red);
    color.addColorStop(1, alert ? "#9f0800" : red);
    c.fillStyle = color;
    c.fill(path, "evenodd");
    c.clip(path, "evenodd");
    this.shape("M3 1H5L2 4H.9Z", alert ? "#ffbc00" : "#fff", 0);
    c.restore();
  }

  count(right: number, y: number, n: number, alert = false) {
    for (const digit of String(Math.max(0, n)).padStart(2, "0").slice(-5).split("").reverse()) {
      this.glyph(right -= 8, y, Number(digit), alert);
    }
  }

  // 原版两代前两格分别是四竖两横、四个红底色块。一代还有独立的银色第三格。
  slot(x: number, y: number, id: number) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    const yellow = this.second ? "#fcff04" : "#ffce08";
    const red = this.second ? "#fd0225" : "#ff2100";
    if (id === 0) {
      const fill = this.wash(0, 4.4, "#fff", "#fff", yellow, yellow, red);
      this.shape("M.1 -.8H8.9V2.2H10.9L12.1 3.6 11 4.8H7.8L6 5.9H2.9V5.7H-.5V3H.1Z", "#000", 0);
      for (let i = 0; i < 4; i++) {
        const a = 1 + 2 * i;
        this.shape(`M${a} 3.5V.8q.55-1.5 1.1 0V3.5Z`, fill, 0);
        this.box(a, 2.9, 1.1, .45, i === 1 ? red : "#bd7800");
      }
      this.shape("M.2 4.1H5.9L6.8 4.6 5.9 5.1H.2ZM3.8 3.1H10.4L11.35 3.6 10.4 4.1H3.8Z", yellow, .2);
      this.box(3, 4, 1, 1, red);
      this.box(5.1, 4, .8, 1, "#fff");
    } else if (id === 1) {
      const fill = this.wash(0, 3.6, "#fff", yellow, yellow, "#f99100");
      this.shape("M-.8 .3H2.2V-.8H5.8V.3H8.2V-.8H11.8V5.8H-.8Z", "#000", 0);
      for (let i = 0; i < 4; i++) {
        const a = i * 3, b = 1 - i % 2;
        this.shape(`M${a} 4.9V${b + .3}l.3-.3h1.45l.3.3V4.9Z`, fill, 0);
        this.box(a, 4, 2, 1, red);
        this.box(a, 3.2, 2, .8, "#130a04");
        this.box(a + .1, b, .85, .8, "#fff");
      }
    } else {
      this.shape("M-.7 -.7H3V0H10L11.8 1.2V3.7L10 4.8H3V5.7H-.7Z", "#000", 0);
      this.shape("M0 0H2V.9H9.8L11 1.8V3.2L9.8 4H2V5H0L1 3.9V1Z",
        this.wash(0, 5, "#fff", "#fff", "#ceb5bd", "#523c3e", "#fff"), 0);
      this.box(2, .9, 1, 3.1, "#1b1314");
      this.box(4, .9, 1, 3.1, this.wash(1, 4, "#ff6e5e", "#ff2100", "#843100"));
    }
    c.restore();
  }

  item(x: number, y: number) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    this.shape("M1.4 1Q4 -.6 6.7 .8L8.1 3.6 7.2 3.9 5.7 1.9 2 2Z", "#087b63", .8);
    this.shape("M2.7 3L3 1H5L5.5 3Q8.1 6.6 5.2 8.6L5 9.7H2.5L2.1 8.6Q-.6 5.9 2.7 3Z",
      this.second ? "#055343" : "#103173", 1.15);
    this.shape("M2.8 3H4.5L5 4.3 4.4 7.4 2.6 8.4Q-.2 6.1 2.8 3Z",
      this.wash(3, 8, this.second ? "#00f0f8" : "#42d6c6", this.second ? "#00b0c8" : "#08739c", "#004a39"), 0);
    this.line("M2.3 4.6L3.1 3.7 3.8 3.5", this.second ? "#53ffff" : "#69ffe8", .7);
    this.line("M1.5 5.9L5.4 5.3M2 7.5L5.4 6.9M3.9 4L3.5 7.8", "#001c29a8", .45);
    this.box(3.2, 1, .8, 1.6, this.second ? "#00b0c8" : "#08739c");
    c.restore();
  }

  select(x: number, y: number, w: number, h: number) {
    const c = this.ctx;
    c.strokeStyle = this.second ? "#00ff00" : "#42d6c6";
    c.lineWidth = 1;
    c.lineJoin = "miter";
    c.strokeRect(x + .5, y + .5, w, h);
  }

  // 原图在选框点亮的帧，恰好用暗色三角盖住红色三角。
  arrow(x: number, y: number, dark: boolean) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    this.shape("M-1 -.8H6V.5L2.5 4.3 -1 .5Z", "#000", 0);
    this.shape("M0 0H5L2.5 3.2Z", dark ? "#843100" : this.wash(0, 3, "#ff5e43", "#ff2100", "#cb0900"), 0);
    c.restore();
  }
}

// 底板与头像只绘制一次。二代头像高出面板 8 像素，其余区域透明，避免盖住滚动中的地图。
export function panel(second: boolean, paint: (hud: Hud) => void) {
  const top = second ? 164 : 176, height = second ? 40 : 32;
  let plate: HTMLCanvasElement | undefined;
  return (ctx: CanvasRenderingContext2D) => {
    if (!plate) {
      const image = document.createElement("canvas");
      image.width = 704;
      image.height = height * 4;
      const c = image.getContext("2d")!;
      c.scale(4, 4);
      c.translate(0, -top);
      paint(new Hud(c, second));
      plate = image;
    }
    ctx.drawImage(plate, 0, top, 176, height);
    return new Hud(ctx, second);
  };
}
