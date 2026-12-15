import { wardrobe, type Tailor } from "../hd/uniform.ts";

function bolt(p: Tailor, x: number, y: number, r = 1.42) {
  const c = p.ctx;
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  const cap = c.createRadialGradient(-.38, -.46, .07, 0, 0, 1.06);
  cap.addColorStop(0, "#fffce3");
  cap.addColorStop(.34, "#eae2bd");
  cap.addColorStop(.58, "#918977");
  cap.addColorStop(.86, "#51402c");
  cap.addColorStop(1, "#25190d");
  c.beginPath();
  c.arc(0, .19, 1, 0, 2 * Math.PI);
  c.lineWidth = .73;
  c.strokeStyle = "#150e0b";
  c.stroke();
  c.fillStyle = cap;
  c.fill();
  c.restore();
}

// 一对小窗共用原图轮廓。红窗比黄窗高三格，顶端的白色反光随红窗一起消失。
function glass(p: Tailor, stage: number) {
  const colors = [
    ["#dbffa5", "#adff56", "#30d400", "#129611", "#074c19"],
    ["#fffcb5", "#ffef42", "#ffcf02", "#e58703", "#913109"],
    ["#ffdd23", "#ff9906", "#ff4701", "#d02c03", "#801304"],
  ][stage];
  const top = stage === 2 ? 1 : stage === 1 ? 3.65 : 5.1;
  p.shape("M.8 .6H5.6L9.1 4.8V12.1L6.6 16.3H.8Z", "#251708", .85);
  if (stage !== 2) {
    p.shape("M1.5 1.2H5.6L8 5H1.5Z", p.wash(1, 5, "#ffffd5", "#ccb76d", "#72663b"), 0);
    p.line("M2.4 1.5L3.5 3", "#fffedf", .86);
    p.line("M1 3.8L7 3.7", "#412716", .86);
  }
  const glow = p.ctx.createLinearGradient(.8, 5, 9, 5);
  colors.forEach((col, i) => glow.addColorStop(i * .25, col));
  p.shape("M1.4 " + top + "L5.2 " + top + "Q8.9 4.4 8.6 8.2V11.4Q8.5 15.4 5 15.5H1.4Z", glow, .52);
  p.line("M2.9 " + (top + .8) + "V11.2L2.6 13.7", stage === 2 ? "#ffda2c" : colors[0], .77);
  p.line("M4.2 " + (top + .6) + "V9.9", "#ffffff62", .35);
  p.line("M1.8 14.6Q5 15.3 7.3 13.6", "#400d0a70", .87);
}

function bracket(p: Tailor) {
  p.shape("M.6 16H7L11.4 19.2 14.8 23V36L10 42.9H.6V37H6.5L9 33V26L6.6 21.4H.6Z",
    p.wash(16, 43, "#e1d4af", "#96865f", "#554431", "#332417", "#675035", "#494d1e"), .82);
  p.shape("M.8 17.4H6.7L10 19.8 13.3 24 13.5 34.9 10.5 40.8 1 41.5V37.3H6.6L9.7 33V26L6.9 21H1Z",
    p.wash(17, 42, "#c3bc9e", "#605d47", "#ad9d80", "#514232", "#a19b7e", "#736952"), .55);
  p.line("M1 17.2H6L10.5 20.2M1.4 38H6.7L9.5 34.7M10.5 25.3V32.7", "#f8edce", .77);
  p.line("M4 21L7.2 21.8 10.2 25M1.6 40.9L7.8 40.6 12.6 35.1M10 28H13.8M10 32H13.8", "#302415", .87);
  for (const [x, y] of [[7.5, 19.5], [11.7, 24.5], [11.8, 29.7], [11.8, 34], [7.8, 38.6]]) bolt(p, x, y, .87);
}

function cabinet(p: Tailor) {
  const c = p.ctx;
  const material = c.createLinearGradient(0, 0, 54, 0);
  ["#35291c", "#776341", "#9f9461", "#73674d", "#423123", "#352619", "#52371f", "#181212"].forEach(
    (v, i) => material.addColorStop(i / 7, v));
  p.shape("M.6 15.5H53.4V21L50 22V37L53.4 38V44L51 49H3L.6 44V38L4 37V22L.6 21Z", material, .92);
  p.shape("M5 17.5H45L41.3 21.6 38 25 38.5 34.4 43 43.8 46.8 47H38L32 44H10L13 39 15 26Z",
    p.wash(17, 47, "#1d170d", "#445f21", "#42311a", "#382114", "#5e5d29"), .46);
  p.line("M16 18.2V44M37.5 19L36.6 34.8 40.6 43.5", "#1e110b", 1.7);
  p.line("M16.7 20V40M36.9 35.4L39.7 44.1", "#cdc996", .57);

  // 正面的银色竖条、六个红点、两块黄键和下部红色面板。
  p.shape("M17.4 17.8H23.7V47.8H17.4Z", "#251f16", .84);
  p.box(18, 22, 4.2, 19.2, material);
  p.line("M18.5 22.6V39.5", "#f5ebc0", 1.26);
  p.line("M19.5 23.4V38.9", "#c7b477", .7);
  p.line("M21.6 22V39.6", "#544e31", 1.15);
  for (const y of [19.5, 40]) {
    p.shape("M17 " + y + "h7v2.7h-7Z", p.wash(y, y + 2.7, "#d3bf7a", "#918571", "#46382b"), .58);
    p.line("M17.5 " + (y + .5) + "h4", "#fff1b5", .51);
  }
  p.shape("M25.4 20H35.5V30H25.4Z", p.wash(20, 30, "#9fa275", "#413521", "#78735d"), .76);
  p.box(26.7, 22.1, 8, 6.2, "#15120e");
  p.line("M26.2 28.7V20.7H34.7", "#e7e4ae", .55);
  for (const y of [24, 26]) for (const x of [28, 31, 33]) p.box(x, y, 1, .88, "#ff3115");
  p.box(25.5, 29.6, 9.5, 3.4, "#221711");
  p.box(28, 30, 2, 2, "#ffe208");
  p.box(32.7, 30.2, 1.35, 1.72, "#ffca11");
  p.shape("M25.7 32.8H34.5L36.5 35V48.7H25.6Z",
    p.wash(32, 49, "#fb7c11", "#b0350a", "#a12809", "#701806"), .78);
  p.line("M26.5 33.4L28 35H35M27.2 35.5V47.4", "#ff4e13", 1.02);
  p.line("M26.1 33.7L27.6 35.3 32.7 35.1", "#ffc34e", .56);
  p.line("M35.5 36.1L35.2 47H29.8", "#5a1607", .7);

  for (const right of [false, true]) {
    c.save();
    if (right) { c.translate(54, 0); c.scale(-1, 1); }
    bracket(p);
    c.translate(0, 21);
    glass(p, 0);
    c.restore();
  }

  // 顶和底沿不对称，按两圈弧线保留上侧的亮边和下侧的锈迹。
  p.shape("M.5 4Q8 .6 25 .6Q44 .6 53.5 4V15Q34 18.5 .5 15Z", material, .95);
  p.shape("M1 4Q21 -1.4 52.8 4V6.8Q21 5 1 6.1Z",
    p.wash(1, 7, "#181a0b", "#595c2a", "#bfae80", "#695734"), .41);
  p.shape("M31 2Q38 1.8 46 3L51 5 44 4.3 42 5.7 32 5.4 34 4.4Z", "#3f621eab", 0);
  p.shape("M18.5 3.2L22 1.9H29L32 3.1 28.3 4.4 24.8 4.1 23.6 5.1Z", "#36261a", .4);
  p.line("M22.5 3.6H28M24 4.4L24.6 5.2", "#e5d4ab", .82);
  p.shape("M.7 5.4Q16 5.4 31.2 7T53 6.2V8.4Q28.3 10.9 1 7.6Z",
    p.wash(5.5, 10, "#fff3cb", "#d6cb99", "#99966a", "#473225"), 0);
  p.line("M1.5 5.9Q13 8.5 29 8L43 7.8", "#fff6cd", .8);
  p.line("M3.2 6.5Q6.2 7.5 9.8 7.4M15 7.6L26 8.3", "#fffefa", 1.22);
  p.shape("M10 13.8L19 11.7 22 12.3 30 11.8 24 14.7 14.5 14.4Z", "#46551f94", 0);
  p.line("M4 13.8Q28 18.5 51 14.3M40 8.9L52.7 7.4", "#382112", 1);
  p.line("M1 14Q20 18.4 53 14.4", "#0e0c08", 1.42);
  p.shape("M.5 43Q25.5 53.9 53.3 43.3V51Q49 56.5 24 56.6Q4 55.8 .5 51Z", material, 1);
  p.shape("M1 48Q27 54.7 53 47.3V51Q31 58.2 1 51.2Z", "#1a110c6e", 0);
  p.shape("M9 50L14 51.2 26 51.3 35 50.7 31 53.2 20 52.3 16 53.6 8 52.4Z", "#50672676", 0);
  p.line("M1 44.5Q21 54.7 52.6 44.7", "#271408", 1.43);
  p.line("M1.5 45.4Q24.3 54.5 51.7 45.2", "#cdc597", .78);
  p.line("M5.3 47.1Q14 49.5 21.8 49.5M29 49.5L35 49", "#fff1cd", .44);
  for (const [x, y] of [[6, 11], [17.5, 12.6], [33.5, 12.7], [48.5, 11]]) {
    bolt(p, x, y);
    bolt(p, x, y + 39.8, 1.28);
  }

  // 固定的短笔触跟随金属面，不消耗游戏随机数，闪烁时两侧灯以外的像素保持一致。
  c.globalCompositeOperation = "source-atop";
  for (let n = 0; n < 320; n++) {
    const x = (n * 31.07) % 53, y = (n * n * 5.093) % 56;
    if (y > 15 && y < 45 && (x < 10 || x > 44 || x >= 25 && x <= 36)) continue;
    p.line("M" + x + " " + y + "l" + (1 + n % 6 * .29) + " -.23",
      ["#eeb86b42", "#3816034b", "#5c6e2849", "#fff5cb37"][n % 4], .19 + (n % 3) * .13);
  }
}

export const barrier = wardrobe((p, id) => {
  if (!id) return cabinet(p);
  if (id > 2) { p.ctx.translate(10, 0); p.ctx.scale(-1, 1); }
  glass(p, id === 1 || id === 3 ? 1 : 2);
});
