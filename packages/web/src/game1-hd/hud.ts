import type { GameScreen } from "../../../game1/src/GameScreen.ts";
import { Hero } from "../hd/hero.ts";
import { panel, type Hud } from "../hd/hud.ts";

// 从首关主角的同一张原画裁出半身像。青边只沿着人物外轮廓，玻璃和血条不参与着色。
function portrait(ctx: CanvasRenderingContext2D, hero: HTMLImageElement) {
  const rim = document.createElement("canvas");
  rim.width = 100;
  rim.height = 68;
  const c = rim.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.drawImage(hero, 245, 94, 600, 408, 0, 0, 100, 68);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = "#42d6c6";
  c.fillRect(0, 0, 100, 68);
  for (const [dx, dy] of [[-.6, 0], [.6, 0], [0, -.6], [0, .6]]) {
    ctx.drawImage(rim, 32 + dx, 181 + dy, 25, 17);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(hero, 245, 94, 600, 408, 32, 181, 25, 17);
}

function classicPortrait(hud: Hud) {
  const contour = "M34.3 199V196L38.4 193V181.6H40.4V185.7L45.7 181.7Q49.1 180.5 53.8 185.6L56 189.3 53 197.9";
  hud.line(contour, "#087b63", 3);
  hud.line(contour, "#42d6c6", .88);
  hud.box(38.9, 182, .7, 12, "#00312b");
  hud.shape("M36 198L37 195 40 194 46 196 48 199Z", "#ffce08", 1.3);
  hud.shape("M37 198V195H39L38.7 196.5 41.4 197 42.2 198Z", "#ff2100", 0);
  const hero = new Hero(hud);
  hero.at(42.4, 183, () => hero.head(), .91);
}

// image.bin 第 3 张的四块面板。沿用原图中扬声器、人物、计数和右侧小窗的位置。
function paintPlate(hud: Hud, image?: HTMLImageElement) {
  const c = hud.ctx;
  const black = "#030304";
  const metal = hud.wash(179, 205, "#ceb5bd", "#bda594", "#847b7b", "#847b7b", "#423939", "#843100");
  const glass = hud.wash(181, 205, "#00392d", "#004a39", "#004a39", "#003e31");
  hud.box(0, 176, 176, 32, black);
  hud.box(1, 177, 174, 30, hud.wash(177, 207, "#ceb5bd", "#847b7b", "#bda594"));
  hud.box(1, 177, 174, .45, "#fff");
  hud.box(2, 178, 172, 28, black);
  for (const [x, w] of [[3, 11], [19, 52], [73, 62], [137, 36]]) {
    hud.box(x, 179, w, 26, metal);
    if (image) {
      // 金属磨痕留在面板内，面板只缓存一次，不消耗游戏的随机数。
      for (let i = 0; i < 3 * w; i++) {
        const u = (i * 13.71) % (w - 4), v = (i * 7.39) % 24;
        hud.box(x + 1 + u, 180 + v, .5 + i % 7 * .4, .3, i % 3 ? "#31231d37" : "#fff1d780");
      }
    }
    hud.box(x, 179, w, .65, "#fff");
    hud.box(x, 179, .6, 25.5, "#ceb5bd");
    hud.box(x + w - .8, 180, .8, 25, "#423939");
    hud.box(x + 1, 204.4, w - 2, .6, "#702c09");
  }
  hud.box(17, 178, 1, 26, hud.wash(178, 205, "#fff", "#ceb5bd", "#847b7b"));
  // 左端圆孔与指示灯。
  hud.shape("M3.7 185.8Q4.2 180 8.7 180Q13.6 180.2 13.5 186V192.8H3.7Z",
    hud.wash(180, 193, "#ceb5bd", "#bda594", "#847b7b"), .45);
  for (const [x, y] of [[6.5, 183.4], [10.4, 183.4], [8.5, 185.5], [6.5, 187.6], [10.4, 187.6]]) {
    c.fillStyle = "#423939";
    c.beginPath();
    c.arc(x, y, 1.12, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = black;
    c.beginPath();
    c.arc(x, y - .25, .8, 0, Math.PI * 2);
    c.fill();
  }
  hud.line("M4.6 183Q5 180.5 8.9 180.5", "#fff", .45);
  hud.box(4, 195, 10, 10, black);
  hud.box(5, 196, 8, 8, hud.wash(196, 204, "#fff", "#847b7b", "#423939", "#bda594", "#843100"));
  hud.line("M5.5 202L8.9 203.3 12.6 201.8", "#ceb5bd", .5);

  // 原作小头像的青色外框、竖天线和肩章，裁到血条上方。
  hud.shape("M23.2 180H63.3L68 184.3V198.5H22.6V184.7L27 180Z", black, 0);
  hud.shape("M28 181H63L67 185V198H23.8V185Z", glass, 0);
  c.save();
  c.beginPath();
  c.rect(23, 181, 44, 17);
  c.clip();
  if (image) portrait(c, image);
  else classicPortrait(hud);
  c.restore();
  hud.box(23, 199, 46, 1, "#fff");
  hud.box(24, 200, 42, 4, black);
  hud.box(25, 201, 40, 2, "#004a39");

  hud.box(79, 180, 49, 14, black);
  hud.box(80, 181, 47, 12, glass);
  hud.glyph(100, 184, 10);
  for (let i = 0; i < 3; i++) {
    const x = 76 + 20 * i;
    hud.box(x - 1, 194, 18, .75, "#fff");
    hud.box(x, 195, 17, 11, black);
    hud.box(x + 1, 196, 15, 9, glass);
    hud.slot(x + 3, 198, i);
  }
  hud.box(139, 181, 32.5, 18, "#423939");
  hud.box(141, 182, 29, 15, black);
  hud.box(142, 183, 27, 13, glass);
  hud.box(141, 198, 29, 1, "#ceb5bd");
  hud.item(142, 185);
  hud.glyph(152, 186, 11);
  for (const x of [139, 151, 168]) hud.line(`M${x} 203.5l1.4-1.2 1.7.2`, "#843100", .76);
}

const standardPlate = panel(false, paintPlate);

export function paintedPanel(hero: HTMLImageElement) {
  return panel(false, hud => paintPlate(hud, hero));
}

/** 一代逻辑在本帧绘制结束时把闪烁计数 4 重置为 -1。 */
export function drawHud(ctx: CanvasRenderingContext2D, screen: GameScreen, _source: HTMLCanvasElement, plate = standardPlate) {
  ctx.save();
  const hud = plate(ctx);
  const p = screen.player;
  const hp = Math.max(0, Math.min(10, p.health));
  const color = hp >= 7 ? "#00ff00" : hp >= 4 ? "#c8c800" : "#ff0000";
  hud.box(25, 201, hp * 4, 2, color);
  hud.box(25, 201, hp * 4, .25, "#ffffff66");
  hud.box(25, 202.5, hp * 4, .5, "#00000042");
  const blink = screen.hudBlinkCounter === -1 || screen.hudBlinkCounter > 1;
  hud.arrow(6.5, 199, blink);
  if (blink) hud.select(76 + p.weaponIndex * 20, 195, 16, 10);
  if (p.magazineAmmo || blink) hud.count(98, 184, p.magazineAmmo, !p.magazineAmmo);
  hud.count(126, 184, [99, p.ammoReserveB, p.ammoReserveC][p.weaponIndex]);
  hud.glyph(161, 186, screen.levelIndex === 4 ? 9 : p.grenadeCount);
  ctx.restore();
}
