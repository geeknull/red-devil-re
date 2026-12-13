// 样片的绘制坐标使用原生像素。每张姿势图独立绘制，不在两帧间插值。
import { drawPanel } from "./panel.js";

const scale = 4;
// 透明图集内的有效区域。每个角色按原包该姿势的外框及脚底定位。
const poses = {
  roll: [123, 130, 195, 217],
  idle: [475, 54, 253, 315],
  run: [865, 66, 317, 297],
  crouch: [56, 536, 279, 232],
  dive: [439, 524, 366, 209],
  jump: [889, 449, 299, 303],
  watch: [497, 888, 279, 317],
  raise: [881, 889, 319, 316],
};
const turns = {
  step: [122, 89, 345, 442],
  tuck: [810, 154, 252, 285],
  windup: [90, 728, 456, 433],
  release: [710, 730, 458, 434],
};

// 动作号 → 图集姿势及相对角色锚点的 x、y、宽、高。跑动两帧另选姿势。
function playerPose({ actionId, animationFrame }) {
  switch (actionId) {
    case 23: return ["roll", -11, -23, 22, 23];
    case 0: return ["idle", -24, -39, 34, 39];
    case 1: return animationFrame === 0 ? ["step", -24, -40, 34, 40] : ["run", -24, -39, 37, 39];
    case 14: return ["crouch", -24, -31, 37, 38];
    case 25: return ["dive", -25, -20, 47, 28];
    case 16: return ["jump", -24, -37, 37, 37];
    case 22: return ["tuck", -10, -23, 20, 23];
    default: throw new Error("未收录的动作 " + actionId);
  }
}

// 对手和空中物体取自这段回放的原版绘制位置，不参与游戏判定。
const flight = [[69,34], [78,29], [81,24], [87,18], [85,7]];
function opponent(frame) {
  if (frame === 562) return ["windup", 35, 43, 39, 38];
  if (frame === 563 || frame === 564) return ["raise", 34, 39, 40, 42];
  if (frame >= 565 && frame <= 567) return ["release", 40, 45, 37, 36];
  if (frame === 558 || frame === 559) return ["watch", 40, 44, 34, 37];
  return ["watch", 40, 43, 34, 38];
}

function sprite(ctx, images, x, y, [name, left, top, width, height]) {
  const sheet = name in turns ? images.turns : images.cast;
  ctx.drawImage(sheet, ...(turns[name] ?? poses[name]), x + left, y + top, width, height);
}

function flyingObjects(ctx, frame, dx, dy) {
  const i = frame - 556;
  // 原包的海鸥每帧向右下方移动一个像素。
  const x = 52 + i + dx, y = 18 + i + dy;
  const tip = y + [0, .75, 1.5, .75][i % 4];
  ctx.beginPath();
  ctx.moveTo(x, tip);
  ctx.quadraticCurveTo(x + 3, y + 1, x + 6.5, y + 4);
  ctx.quadraticCurveTo(x + 10, y + .5, x + 13, tip);
  ctx.strokeStyle = "#437497";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = "#ecfaff";
  ctx.lineWidth = .65;
  ctx.stroke();
  const pos = flight[frame - 565];
  if (!pos) return;
  ctx.save();
  ctx.translate(pos[0] + 4.5, pos[1] + 4.5);
  ctx.rotate((frame - 565) * Math.PI / 2);
  ctx.fillStyle = "#09121b";
  ctx.fillRect(-1, -4.5, 3, 2);
  ctx.fillRect(1, -4.5, 2.5, 1);
  for (const [size, offset, color] of [[3.8, 0, "#101a29"], [3, 0, "#314961"],
    [2.4, -.4, "#536c80"], [1.5, -1, "#89a8b8"], [.7, -1.3, "#deedf7"]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(offset, offset, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// 入口右侧的舱壁随镜头退出画面，挡住甲板最右侧的边缘。
function bulkhead(ctx, harbor, x, y) {
  if (x >= 176) return;
  ctx.fillStyle = "#14243a";
  ctx.fillRect(x, 0, 32, 128 + y);
  for (let j = 0; j < 2; j++) {
    const top = y + j * 64;
    ctx.drawImage(harbor, 1182, 746, 173, 330, x + .5, top, 31.5, 63.5);
    ctx.drawImage(harbor, 1018, 755, 34, 264, x + .5, top, 6, 63.5);
  }
  ctx.fillStyle = "#7f93a7";
  ctx.fillRect(x, 0, .75, 127 + y);
  ctx.fillStyle = "#152536";
  ctx.fillRect(x + 6, 0, .75, 127 + y);
  for (let i = y; i < 126 + y; i += 12) {
    ctx.fillStyle = "#182437";
    ctx.fillRect(x + 2.75, i + 2, 1.5, 1.75);
    ctx.fillStyle = "#9cacbb";
    ctx.fillRect(x + 2.75, i + 2, 1.25, .75);
  }
}

export function drawScene(ctx, images, frame) {
  const dx = 1338 - Math.floor(frame.cameraX);
  const dy = 311 - Math.floor(frame.cameraY);
  ctx.save();
  ctx.scale(scale, scale);
  // F562 时，背景上梯子中心 (895,700) 对应原生 (118,128)。
  // 始终保持同一倍率，只移动视口，防止站立面与人物发生相对滑动。
  ctx.drawImage(images.harbor, -39.5 + dx, dy, 245, 206.5);
  bulkhead(ctx, images.harbor, 166 + dx, dy);
  if (frame.frame <= 561) {
    ctx.fillStyle = "#0b17264d";
    ctx.beginPath();
    ctx.ellipse(frame.screenX, 121 + dy, 12, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  sprite(ctx, images, dx, dy, opponent(frame.frame));
  flyingObjects(ctx, frame.frame, dx, dy);
  sprite(ctx, images, frame.screenX, frame.screenY, playerPose(frame));
  ctx.restore();
  drawPanel(ctx, images.cast, frame);
}
