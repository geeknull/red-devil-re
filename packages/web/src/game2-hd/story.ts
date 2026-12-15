import { Hud } from "../hd/hud.ts";
import { briefing } from "../hd/portraits.ts";
import { load } from "../hd/view.ts";
import { healthBar, makePlate } from "./hud.ts";

type Ctx = CanvasRenderingContext2D;

// t.bin[6] 的 14–17 号格。每张脸的朝向、帽色、墨镜和领口跟随原图。
// 裁去透明边后再对齐原图的下缘，保留对话人物头顶与边框的交叠。
const faces = [
  [17, 24, 474, 670, 21, 31],
  [553, 24, 516, 670, 24, 32],
  [1098, 24, 513, 670, 22, 32],
  [1636, 24, 521, 670, 23, 32],
];

function face(c: Ctx, sheet: HTMLImageElement, cell: number) {
  const [sx, sy, sw, sh, w, h] = faces[cell - 14];
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  c.drawImage(sheet, sx, sy, sw, sh, 0, 0, w, h);
  c.restore();
}

// 关内的浮动数字和 22 号动作都取这张表，不能只在过场里换图。
export function drawLabel(c: Ctx, cell: number): boolean {
  if (!(cell >= 1 && cell <= 11 || cell >= 34 && cell <= 38)) return false;
  c.save();
  const p = new Hud(c, true);
  if (cell <= 11) {
    p.glyph(0, 0, cell - 1);
  } else if (cell === 38) {
    // 原包加号只有七格宽，竖笔贯穿八格高的字框。
    p.shape("M2.45 .55H4.55V2.55H6.55V4.6H4.55V7.55H2.45V4.6H.45V2.55H2.45Z",
      p.wash(.55, 7.55, "#fff", "#ffff62", "#fcff04", "#fcff04", "#ff3510"), .8);
  } else if (cell >= 36) {
    // 36、37 是手机 # 和 * 键，和十个数字一样叠在两帧按键底图上。
    const beam = cell === 36
      ? "M2.95 1.4L2.4 7.3M6.78 .62L6.2 6.48M1.3 3.26L7.5 2.15M1.35 6.08L7.55 5.02"
      : "M2.5 .5L7.5 6.5M7.5 .5L2.5 6.5M1.5 3.5H7.5";
    c.translate(.7, 0);
    p.line(beam, "#070913", 1.42);
    c.translate(-.7, 0);
    p.line(beam, "#ff0b05", 1.06);
  } else {
    // 34 与 35 号片的亮面相同，第二帧底部阴影缩短两格。
    const h = cell === 34 ? 12.4 : 10.4;
    p.shape(`M.45 5.04Q.34 ${h} 7 ${h}Q13.69 ${h} 13.55 5.04Z`,
      p.wash(5, h, "#4a8400", "#63d100", "#329900", "#0c4c00"), .87);
    p.shape("M.35 4.9C.8 1.1 4 .1 7 .16S13.25 1.1 13.65 4.9Q13.04 8.63 7 9.63Q1.03 8.84 .35 4.9",
      p.wash(0, 9.7, "#faff89", "#ddff00", "#b9ff00", "#66ff00", "#86e600"), 0);
    p.line("M1.38 4.73Q1.69 7.1 6.36 8.26M8.17 8.2Q11.65 7.51 12.45 5.25", "#e0ff00", .64);
    p.line("M3.17 2.45L4.4 1.61M9.28 1.99L8.33 3.58 6.3 4.7 7.85 5.23", "#fffba0", .84);
    p.line("M4.5 1.49L5.74 .97M6.35 4.35L6.92 4.49", "#fff", .98);
  }
  c.restore();
  return true;
}

export async function loadStory() {
  const [cover, sheet] = await Promise.all([load("game2-hd/a-story-cover.webp"), load("game2-hd/a-story-portrait.webp")]);
  const bare = makePlate();
  const plate = makePlate(c => face(c, sheet, 14));
  // 对话框与战斗栏共用四道金属边，按原格 30–33 取右边、上边和下边等局部。
  const border = [[0, 172, 176, 32], [0, 172, 12, 32], [159, 172, 17, 32], [12, 172, 147, 2], [12, 202, 147, 2]];
  function art(c: Ctx, cell: "cover" | number) {
    if (cell === "cover") {
      c.save();
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      c.drawImage(cover, 0, 0, 176, 146);
      c.restore();
    } else if (cell === 0 || cell >= 30 && cell <= 33) {
      const [x, y, w, h] = border[cell ? cell - 29 : 0];
      c.save();
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
      c.translate(-x, -y);
      bare(c);
      c.restore();
    } else if (cell >= 14 && cell <= 17) {
      face(c, sheet, cell);
    } else if (cell === 28 || cell === 29 || cell === 39 || cell === 40) {
      briefing(c, cell);
    } else if (!drawLabel(c, cell)) {
      const hud = new Hud(c, true);
      if (cell === 12) hud.item(0, 0);
      if (cell === 13) {
        hud.box(0, 0, 11, 9, "#020408");
        hud.box(1, 1, 10, 7, hud.wash(1, 8, "#80a0a8", "#b6d1d7", "#789b9c"));
        hud.arrow(3, 4, true);
      }
      if (cell >= 18 && cell <= 27) healthBar(hud, cell - 18, 0, 0);
    }
  }
  return { art, plate };
}
