import type { ActorBase } from "../../../game2/src/ActorBase.ts";
import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game2/src/constants.ts";

type Ctx = CanvasRenderingContext2D;

// 原包 14 类的五组云，由不同偏移的 2 至 4 块拼成。保留每组的外框和锚点。
const clouds = [
  [-6, -7, 16, 9, 0],
  [-13, -8, 30, 13, 1],
  [-20, -9, 45, 14, 0],
  [-8, -9, 22, 13, 1],
  [-9, -9, 24, 13, 0],
] as const;
const cloudCache = new WeakMap<HTMLImageElement, HTMLCanvasElement[]>();

// 从海面远景原图提取两朵云。逐行取两侧天空作底色，把云的亮度转成透明度，
// 这样云移到不同高度、掠过远山时不会带着一块矩形蓝底。
function cloudImages(sea: HTMLImageElement) {
  const cached = cloudCache.get(sea);
  if (cached) return cached;
  const images = [[5, 216, 598, 216], [672, 234, 574, 190]].map(([x, y, w, h]) => {
    const canvas = sea.ownerDocument.createElement("canvas");
    canvas.width = w / 2;
    canvas.height = h / 2;
    const c = canvas.getContext("2d")!;
    c.drawImage(sea, x, y, w, h, 0, 0, canvas.width, canvas.height);
    const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;
    const stride = canvas.width * 4;
    for (let row = 0; row < data.length; row += stride) {
      const sky = (data[row] + data[row + stride - 4]) / 2 + 6;
      for (let i = row; i < row + stride; i += 4) {
        const light = Math.max(0, data[i] - sky);
        data[i] = 211 + light * 0.3;
        data[i + 1] = 233 + light * 0.16;
        data[i + 2] = 255;
        data[i + 3] = light * 1.45;
      }
    }
    c.putImageData(pixels, 0, 0);
    return canvas;
  });
  cloudCache.set(sea, images);
  return images;
}

// 海鸥两种翼形各持续三帧，完全交给原动画选帧。
function gull(c: Ctx, pose: number) {
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const shade of [true, false]) {
    c.beginPath();
    const dy = shade ? 0.5 : 0;
    if (pose) {
      c.moveTo(-5.5, -4.25 + dy);
      c.quadraticCurveTo(-4, -2 + dy, -2, -2.25 + dy);
      c.quadraticCurveTo(-0.75, -2.5 + dy, 0, -1.25 + dy);
      c.quadraticCurveTo(1, -2.5 + dy, 2.25, -2.25 + dy);
      c.quadraticCurveTo(4, -2 + dy, 6.5, -4.5 + dy);
    } else {
      c.moveTo(-5.5, -2.5 + dy);
      c.quadraticCurveTo(-3, -5.25 + dy, 0, -1.25 + dy);
      c.quadraticCurveTo(2.5, -5.5 + dy, 6.5, -3.5 + dy);
    }
    c.strokeStyle = shade ? "#397297" : "#f3feff";
    c.lineWidth = shade ? 1 : 0.8;
    c.stroke();
  }
  c.fillStyle = "#c7ecf7";
  c.fillRect(-0.5, -1.75, 2, 0.75);
  c.fillRect(0.75, -2, 0.75, 0.5);
  c.fillStyle = "#fff4bf";
  c.fillRect(1.5, -1.75, 0.75, 0.5);
}

function box(c: Ctx, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

const ink = "#0c1823";

// 道具以原画锚点为基准，每格半个逻辑像素。两种补给分别保留金色和钢灰色的内容物。
function supply(c: Ctx, pose: number) {
  const gold = pose === 0;
  const light = gold ? "#fff09a" : "#cceafb";
  const face = gold ? "#e79e26" : "#6b8a9a";
  const shade = gold ? "#92501c" : "#354a54";
  box(c, ink, -14, -24, 27, 21);
  box(c, "#493428", -12, -22, 22, 5);
  const tops = gold ? [[-16, -27], [-7, -34], [0, -30], [7, -27]]
    : [[-14, -30], [-7, -27], [0, -36], [8, -33]];
  for (const [x, y] of tops) {
    box(c, ink, x, y + 2, 8, -17 - y);
    box(c, ink, x + 2, y, 4, 3);
    box(c, face, x + 1, y + 3, 6, -21 - y);
    box(c, shade, x + 5, y + 3, 2, -21 - y);
    box(c, light, x + 2, y + 2, 3, 2);
    box(c, shade, x + 1, y + 6, 6, 1);
  }
  box(c, ink, -11, -20, 25, 20);
  box(c, "#45586b", -13, -20, 3, 16);
  box(c, "#9bb0c1", -13, -20, 4, 2);
  for (let i = -9; i < 11; i += 6) {
    box(c, "#93502c", i, -15, 4, 10);
    box(c, "#d58644", i, -15, 1.5, 9);
    box(c, "#673921", i + 3, -14, 1, 9);
  }
  for (const y of [-19, -5]) {
    box(c, "#516577", -10, y, 23, 4);
    box(c, "#b5c6d2", -10, y, 22, 1);
    for (const x of [-8, 10]) box(c, "#d7e5ee", x, y + 1.5, 1, 1);
  }
  if (gold) {
    for (let y = -24; y <= -10; y += 4) {
      box(c, ink, 10, y, 8, 4);
      box(c, face, 11, y + 1, 6, 2);
      box(c, light, 11, y + 1, 2, 1);
    }
  }
}

function medicine(c: Ctx) {
  // 15 × 14 白箱，保留原画正面偏右的红十字和两个黄铜锁扣。
  box(c, ink, -14, -26, 28, 23);
  box(c, ink, -12, -28, 24, 26);
  box(c, ink, -10, -25, 26, 25);
  box(c, "#627888", -12, -24, 5, 19);
  box(c, "#94a8ae", -11, -17, 2, 12);
  box(c, "#9fb8c9", -8, -18, 22, 16);
  box(c, "#d4e5ed", -8, -16, 20, 13);
  box(c, "#f6fcff", -6, -16, 17, 12);
  box(c, "#e0eef0", -12, -26, 23, 2);
  box(c, "#93abba", -11, -24, 24, 4);
  box(c, "#edf6f6", -9, -24, 22, 2);
  box(c, "#ffffff", -8, -25, 18, 2);
  for (const x of [-6, 9]) {
    box(c, "#493826", x - 1, -21, 5, 5);
    box(c, "#dfa133", x, -21, 3, 4);
    box(c, "#ffe991", x, -21, 3, 1);
  }
  box(c, "#ce1f35", 1, -15, 4, 11);
  box(c, "#ed2c41", -3, -12, 12, 4);
  box(c, "#ff775c", -3, -12, 12, 1);
}

export function drawProp(ctx: Ctx, actor: ActorBase, x: number, y: number, sea: HTMLImageElement): boolean {
  const { typeId, actionCode, frameIndex } = actor;
  if (typeId !== ActorType.DriftingFlotsam && typeId !== ActorType.PatrolFlyer && typeId !== ActorType.ItemPickup) return false;
  const pose = actor.spriteDef["actionFrameGroups"][actionCode & SEQUENCE_MASK]?.[frameIndex];
  if (pose === undefined) return false;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(actionCode & MIRROR_FLAG ? -1 : 1, actionCode & FLIP_VERTICAL_BIT ? -1 : 1);
  if (typeId === ActorType.DriftingFlotsam) {
    const [dx, dy, w, h, image] = clouds[pose];
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cloudImages(sea)[image], dx, dy, w, h);
  } else if (typeId === ActorType.PatrolFlyer) {
    gull(ctx, pose);
  } else {
    ctx.scale(0.5, 0.5);
    if (pose === 2) medicine(ctx);
    else supply(ctx, pose);
  }
  ctx.restore();
  return true;
}
