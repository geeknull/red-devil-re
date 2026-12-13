import type { GameScreen } from "../../../game1/src/GameScreen.ts";

// 数字每行 5 位，按 7 行绘制。所有平台使用同一套点阵，不依赖系统字体。
const digits = [
  [14, 27, 27, 27, 27, 27, 14], [4, 12, 28, 12, 12, 12, 30],
  [30, 3, 3, 14, 24, 24, 31], [30, 3, 3, 14, 3, 3, 30],
  [6, 14, 22, 22, 31, 6, 6], [31, 24, 24, 30, 3, 3, 30],
  [14, 24, 24, 30, 27, 27, 14], [31, 3, 3, 6, 12, 12, 12],
  [14, 27, 27, 14, 27, 27, 14], [14, 27, 27, 15, 3, 3, 14],
];

/** 底栏沿用一代布局和闪烁周期。三种选择图标取本帧原屏，计数与体力使用原作的显示规则。 */
export function drawHud(ctx: CanvasRenderingContext2D, screen: GameScreen, frame: HTMLCanvasElement, cast: HTMLImageElement) {
  ctx.save();
  ctx.translate(0, 176);
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function inset(x: number, y: number, w: number, h: number) {
    rect(x, y + 0.5, w, h, "#80766a");
    rect(x, y, w, h, "#171619");
    rect(x + 0.75, y + 0.75, w - 1.5, h - 1.5, "#070e10");
  }
  function digit(n: number, x: number, y: number, alert = false) {
    for (let row = 0; row < 7; row++) {
      const color = alert ? "#ee6247" : row < 2 ? "#ffe898" : row < 6 ? "#ffc548" : "#eb8837";
      const bits = digits[n]?.[row] ?? 0;
      for (let i = 0; i < 5; i++) if (bits & (16 >> i)) rect(x + 1.25 * i, y + 1.25 * row, 1.25, 1.25, color);
    }
  }
  function pair(n: number, x: number, alert = false) {
    digit(Math.floor(n / 10), x, 6, alert);
    digit(n % 10, x + 8, 6, alert);
  }

  rect(0, 0, 176, 32, "#110f13");
  rect(0, 1, 176, 29.5, "#4a4340");
  rect(0, 1, 176, 1, "#968674");
  rect(0, 2, 176, 0.5, "#6a605a");
  rect(0, 28, 176, 2, "#332e2f");
  for (const x of [2, 69, 134, 172]) {
    for (const y of [3.5, 26.5]) {
      rect(x, y, 2, 2, "#211e23");
      rect(x + 0.25, y, 1.5, 1.25, "#a29584");
      rect(x + 0.5, y + 0.5, 1, 0.5, "#51453e");
    }
  }

  // 头像与十格体力。临界色与原作的 4 和 7 两个阈值一致。
  inset(6, 4, 60.5, 24);
  rect(7, 5, 58.5, 22, "#152628");
  ctx.save();
  ctx.beginPath();
  ctx.rect(7, 5, 29, 22);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.translate(36, 5);
  ctx.scale(-1, 1);
  ctx.drawImage(cast, 556, 46, 173, 132, 0, 0, 29, 22);
  ctx.restore();
  rect(36, 5, 29.5, 22, "#0b1618");
  // 原屏在计数到 4 的帧末将计数器复位为 -1。
  const blink = screen.hudBlinkCounter === -1 || screen.hudBlinkCounter > 1;
  const indicator = blink ? "#ee694a" : "#793a33";
  for (let i = 0; i < 4; i++) rect(38 + i, 10.5 + i, 8 - i * 2, 1, indicator);
  ctx.fillStyle = "#ccdad3";
  ctx.font = "bold 6px monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText("M-0" + (screen.levelIndex + 1), 63.5, 10);
  const hp = screen.player.health;
  const color = hp >= 7 ? "#80d26c" : hp >= 4 ? "#f9b745" : "#ee5441";
  for (let n = 0; n < 10; n++) {
    const x = 38 + 2.625 * n;
    rect(x, 20, 2.25, 4, n < hp ? color : "#344143");
    if (n < hp) rect(x, 23, 2.25, 1, "rgba(0,0,0,.24)");
  }

  const player = screen.player;
  inset(73, 4, 59, 13);
  if (player.magazineAmmo || blink) pair(player.magazineAmmo, 81, !player.magazineAmmo);
  for (let i = 0; i < 7; i++) rect(104 - i, 7 + i, 2, 1, "#9b9c8d");
  pair([99, player.ammoReserveB, player.ammoReserveC][player.weaponIndex], 110);
  for (let i = 0; i < 3; i++) {
    const x = 73 + i * 20;
    inset(x, 18, 19, 10);
    if (blink && player.weaponIndex === i) rect(x, 18, 19, 10, "#61cbba");
    rect(x + 0.75, 18.75, 17.5, 8.5, "#070e10");
    ctx.drawImage(frame, 77 + i * 20, 196, 15, 8, x + 2, 19, 15, 8);
  }
  inset(138, 4, 32.5, 24);
  ctx.drawImage(frame, 142, 185, 10, 10, 141, 11, 10, 10);
  for (let i = 0; i < 5; i++) {
    rect(153 + i, 14 + i, 1, 1, "#b7b5a0");
    rect(153 + i, 18 - i, 1, 1, "#b7b5a0");
  }
  digit(screen.levelIndex === 4 ? 9 : player.grenadeCount, 161, 11.75);
  ctx.restore();
}
