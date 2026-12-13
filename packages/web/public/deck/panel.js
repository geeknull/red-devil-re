// 以 704×816 画布为准。左侧头像复用站立姿势，数值和选择框独立于镜头。
const font = {
  0: [14,17,19,21,25,17,14],
  1: [4,12,4,4,4,4,14],
  2: [14,17,1,2,4,8,31],
  3: [30,1,1,14,1,1,30],
  4: [2,6,10,18,31,2,2],
  5: [31,16,30,1,1,17,14],
  6: [6,8,16,30,17,17,14],
  7: [31,1,2,4,8,8,8],
  8: [14,17,17,14,17,17,14],
  9: [14,17,17,15,1,2,12],
  "/": [1,1,2,4,8,16,16],
};
const healthColors = ["#ef483e","#fc812b","#ffaf2a","#fee43d","#d8ee27","#9ddc18","#55ce24","#29de47","#31df74","#35e299"];

export function drawPanel(ctx, cast, frame) {
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function polygon(color, ...points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  }
  function panel(x, y, w, h, r, color) {
    polygon(color, x+r,y, x+w-r,y, x+w,y+r, x+w,y+h-r, x+w-r,y+h, x+r,y+h, x,y+h-r, x,y+r);
  }
  function inset(x, y, w, h) {
    panel(x, y, w, h, 8, "#72959a");
    panel(x, y, w, h-2, 8, "#07141d");
    panel(x+3, y+4, w-6, h-8, 6, "#092124");
  }
  rect(0, 688, 704, 128, "#07141c");
  panel(1, 689, 702, 124, 13, "#7896a0");
  panel(3, 693, 698, 118, 11, "#243d47");
  panel(5, 695, 694, 112, 10, "#344f59");
  inset(13, 702, 212, 98);
  inset(248, 702, 208, 57);
  inset(248, 765, 102, 35);
  inset(354, 765, 102, 35);
  inset(481, 702, 165, 61);
  inset(481, 769, 165, 31);
  for (const x of [234, 467, 671]) {
    for (const y of [706, 789]) {
      panel(x-4, y-4, 10, 11, 3, "#11232f");
      panel(x-3, y-4, 8, 7, 2, "#8c9a98");
      rect(x-2, y-1, 6, 2, "#435559");
    }
  }
  for (let i=0; i<5; i++) {
    rect(655, 724+i*11, 32, 8, "#183038");
    rect(655, 724+i*11, 32, 2, "#58717a");
  }

  // 头像从面向左的姿势取头肩区域，朝画面中央。
  ctx.save();
  ctx.translate(143, 655);
  ctx.scale(-1, 1);
  ctx.beginPath();
  ctx.moveTo(0,0); ctx.lineTo(137,0); ctx.lineTo(137,135); ctx.lineTo(129,141);
  ctx.lineTo(50,141); ctx.lineTo(38,117); ctx.lineTo(8,117); ctx.closePath();
  ctx.clip();
  ctx.drawImage(cast, 564, 45, 164, 121, 0, 0, 190, 141);
  ctx.restore();
  for (let i=0; i<frame.health; i++) {
    const h = 8 + i*8;
    rect(87+i*13, 786-h, 14, h+8, "#06141a");
    rect(90+i*13, 789-h, 10, h, healthColors[i]);
    rect(90+i*13, 789-h, 10, 2, "#ffffff61");
  }

  // 早期甲板样片未单独采集储备数，其 14 帧原画均为 99。实战每帧传入当前值。
  const text = String(frame.magazineAmmo).padStart(2, "0") + "/" + String(frame.reserve ?? 99).padStart(2, "0");
  [...text].forEach((digit, n) => {
    const x = 265 + [0, 35, 74, 113, 148][n];
    font[digit].forEach((bits, y) => {
      for (let j=0; j<5; j++) {
        if (bits & (16 >> j)) rect(x+j*5, 713+y*5, 5, 5, "#ffe462");
      }
    });
  });
  for (let i=0; i<frame.grenadeCount; i++) {
    const x = 514 + i*49, y = 733;
    polygon("#0cabab", x,y-23, x+14,y-7, x+14,y+8, x,y+22, x-14,y+8, x-14,y-7);
    polygon("#77f9ec", x,y-23, x+14,y-7, x,y+1, x-14,y-7);
    polygon("#20e4d6", x-14,y-7, x,y+1, x,y+22, x-14,y+8);
    polygon("#00747a", x+14,y-7, x,y+1, x,y+22);
    polygon("#e6ffff", x,y-23, x-5,y-6, x-14,y-7);
    polygon("#28b7ac", x,y-23, x+5,y-6, x+14,y-7);
    polygon("#5efff7", x-5,y-6, x,y+1, x-6,y+14);
  }
  polygon("#17ddda", 490,777, 611,777, 626,791, 490,791);
  rect(490, 777, 122, 3, "#87ffff");
  for (let i=0; i<4; i++) {
    rect(279+i*12, 774, 6, 14, "#f8bb35");
    rect(384+i*12, 774, 8, 7, "#ffcb40");
    rect(384+i*12, 784, 8, 7, "#e7562b");
  }
  rect(271, 789, 57, 3, "#fbd04d");
  if (frame.hudFlash) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#44dc78";
    ctx.strokeRect(251.5 + (frame.weapon ?? 0) * 106, 767.5, 95, 30);
    polygon("#fb9137", 8,793, 29,793, 18,805);
  }
}
