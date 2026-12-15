import type { GameCanvas } from "../../../game2/src/GameCanvas.ts";
import { PlayerActor } from "../../../game2/src/PlayerActor.ts";
import { type Hud, panel } from "../hd/hud.ts";
import { portrait } from "../hd/portraits.ts";

// actorPng.bin 第 6 张，t.bin 第 0 格的银色面板。第 14 格与简报对话共用同一张头像。
function drawPlate(hud: Hud, head?: (c: CanvasRenderingContext2D) => void) {
  const c = hud.ctx;
  const black = "#020408";
  const metal = hud.wash(175, 201, "#f0ffff", "#c0d8e0", "#b0c0d0", "#b0c0d0", "#e9faff", "#80a0a8");
  const glass = hud.wash(175, 201, "#03392f", "#044f3f", "#044f3f", "#003b30");
  hud.box(0, 172, 176, 32, black);
  hud.box(1, 173, 174, 30, metal);
  hud.box(1, 173, 174, 1, "#c0d8e0");
  hud.box(1, 173, 174, .25, "#fff");
  hud.box(1, 174, 174, 28, black);
  for (const [x, w] of [[7, 53], [61, 58], [120, 39], [160, 13]]) {
    hud.box(x, 175, w, 26, metal);
    hud.box(x, 175, w, .72, "#fff");
    hud.box(x + w - 1, 175, 1, 26, "#80a0a8");
  }
  // 银边左端的四个绿灯与下方红色指示三角。
  hud.box(1, 174, 5, 21, "#80a0a8");
  hud.line("M1 179L6.5 173.5H10", black, 3.4);
  hud.line("M1 179L6.5 173.5H10", "#c0d8e0", 2);
  hud.line("M1 178.3L6.3 173", "#fff", .6);
  hud.box(1, 180, 5, 8, "#b0c0d0");
  hud.box(1, 188, 5, 7, black);
  for (const y of [182, 185, 190, 193]) {
    const x = y < 188 ? 5 : 4;
    hud.box(x - 1, y - 1, 2, 2.75, black);
    hud.box(x - .8, y - .5, 1.4, 1.5, "#087860");
    hud.box(x - .8, y - .5, .55, .8, "#50d0b8");
  }
  hud.box(1, 196, 9.5, 7, hud.wash(196, 203, "#b0c0d0", "#80a0a8", "#80a0a8"));
  hud.line("M1.6 201V197.7H8.9", "#c0d8e0", .55);
  // 对话框使用裸底板，左下角一直显示红色。只有战斗栏会按帧切换。
  if (!head) hud.arrow(3, 199, false);

  hud.box(11, 175, 43, 25, black);
  hud.box(12, 177, 41, 22, glass);
  hud.box(12, 177, 41, 1.2, hud.wash(177, 178.2, "#061626b5", "#07111604"));
  hud.box(11, 200, 48, 1, "#b0c0d0");
  for (const y of [180, 183, 186]) hud.box(57, y, .9, 1, "#364553");
  if (head) {
    c.save();
    c.translate(12, 164);
    head(c);
    c.restore();
  }
  // 耗尽时原图仍有黑边阶梯和三个暗色轮廓。
  heights.forEach((h, i) => {
    const x = 14 + i * 4;
    hud.box(x - 1, 198 - h, 5, h + 1, "#000");
    hud.box(x, 199 - h, 3, h, "#044f3f");
  });

  hud.box(66, 176, 48, 13, black);
  hud.box(67, 177, 46, 11, glass);
  if (head) hud.glyph(86, 179, 10);
  for (const x of [61, 117]) {
    hud.box(x, 176, 2, 13, black);
    for (const y of [178, 182, 186]) {
      hud.box(x, y, 2, 1, "#fd0225");
      hud.box(x, y + 1.7, 2, .45, "#c0d8e0");
    }
  }
  for (let i = 0; i < 2; i++) {
    const x = 65 + i * 27;
    hud.box(x - 1, 191, 26, 11, black);
    hud.box(x, 192, 24, 9, glass);
    hud.slot(x + (i === 0 ? 7 : 6), 194, i);
  }

  // 右边是原图的三列计数窗与下缘青色斜条。
  hud.box(124, 178, 31, 15, black);
  hud.box(125, 179, 29, 13, glass);
  for (let x = 127; x <= 145; x += 9) {
    hud.shape(`M${x + 1} 182q5-2.5 7 2l-.7 1-2-2v1q3.4 4.8-.1 6l-.3 1h-2.7l-.2-1q-3.5-2 .5-6v-1H${x + 1}Z`, black, .75);
  }
  hud.line("M120 193.4H151L153 192.5H158", "#fff", .72);
  hud.shape("M120 196H145L149 201H120Z", "#002e29", .72);
  hud.shape("M120 197H145L148 200H120Z", hud.wash(197, 200, "#00f0f8", "#00b0c8", "#0093ad"), 0);
  hud.box(152, 197, 5, 3, black);
  hud.box(153, 198, 3, 1, "#fff");
  hud.line("M160 188.4H173", black, 1);
  hud.line("M168.6 173.3L174.5 179", "#fff", .85);
  hud.box(168, 180, 6, 6, black);
  for (const y of [182, 184]) hud.box(169, y, 4, .9, "#50d0b8");
  hud.box(161, 190, 11, 12, black);
  for (const y of [192, 196, 199]) {
    hud.box(162, y, 9, 1, "#087860");
    hud.box(162, y, 1.6, .5, "#50d0b8");
  }
  // 金属面板沿原图各列银边拉丝，避开字模、生命条与闪烁选框。
  for (const [x, w, y, h] of [[8, 3, 177, 18], [54, 2.5, 176, 23], [63, 2, 176, 13],
    [114, 2, 176, 13], [121, 2, 176, 16], [156, 2, 176, 16], [161, 6, 176, 11]]) {
    for (let i = 0; i < h * 3; i++) {
      const light = Math.sin(i * 21 + x) > 0;
      hud.box(x + (i * 7 % 11) * w / 22, y + i / 3, w / 2, .25, light ? "#f1fbffa0" : "#30455b54");
    }
  }
  for (const [x, y, w] of [[67, 177, 46], [65, 192, 24], [92, 192, 24], [125, 179, 29]]) {
    hud.box(x, y, w, 1.2, hud.wash(y, y + 1.2, "#061626b5", "#07111604"));
  }
}

export function makePlate(head?: (c: CanvasRenderingContext2D) => void) {
  return panel(true, hud => drawPlate(hud, head));
}

const paintPlate = makePlate(c => portrait(c, 14));

// 原包字模 18–27 号的阶梯，从同一基线逐格向上增加。
const heights = [2, 2, 2, 3, 4, 5, 7, 10, 14, 20];
const colors = ["#ff0000", "#fc5706", "#fc8000", "#fdc503", "#ffdd00",
  "#ddff00", "#b9ff00", "#66ff00", "#44cc00", "#329900"];

export function healthBar(hud: Hud, i: number, x: number, y: number) {
  hud.box(x, y, 3, heights[i], colors[i]);
  hud.box(x, y, 3, .25, "#ffffff59");
  hud.box(x, y + heights[i] - .5, 3, .5, "#00000040");
}

export function drawHud(ctx: CanvasRenderingContext2D, game: GameCanvas, _source: HTMLCanvasElement, plate = paintPlate) {
  ctx.save();
  const hud = plate(ctx);
  const p = game.player;
  for (let i = 0; i < Math.min(10, p.health); i++) {
    healthBar(hud, i, 14 + i * 4, 199 - heights[i]);
  }
  for (let i = 0; i < PlayerActor.ammoCurrent[2]; i++) hud.item(127 + i * 9, 181);
  const slot = p.currentWeaponIndex;
  hud.count(84, 179, PlayerActor.ammoCurrent[slot]);
  hud.count(112, 179, PlayerActor.ammoReserve[slot]);
  const blink = game.globalFrame % 4 > 1;
  hud.arrow(3, 199, blink);
  if (blink) hud.select(65 + slot * 27, 192, 23, 8);
  ctx.restore();
}
