import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";
import type { drawActor } from "./actors.ts";
import { airborne } from "./hand.ts";
import { load } from "../hd/view.ts";

type Ctx = CanvasRenderingContext2D;
type Rect = [number, number, number, number];

const cells: Rect[] = [
  [61, 159, 300, 192], [475, 58, 292, 293], [883, 51, 309, 301],
  [55, 461, 301, 260], [461, 436, 320, 294], [898, 492, 275, 190],
  [37, 828, 331, 293], [434, 836, 341, 272], [889, 807, 304, 334],
];

function gloss(c: Ctx, y: number, h: number, ...colors: string[]) {
  const fill = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
  return fill;
}

// 第一种补给从箱沿折到正面，保留原图的垂坠长度和弧度。
function gold(c: Ctx) {
  c.lineWidth = .6;
  c.strokeStyle = "#301706";
  for (let i = 0; i < 8; i++) {
    c.save();
    c.translate(-8 + i * 1.72, [-15, -17, -17.8, -16, -16, -15, -13, -10][i]);
    c.rotate(i > 5 ? 1.5 : .15);
    c.beginPath();
    c.roundRect(-1, -2, 2, 4.5, .6);
    c.fillStyle = gloss(c, -2, 4, "#fff8d7", "#e98817", "#fbd54a", "#9b4309");
    c.fill();
    c.stroke();
    c.restore();
  }
}

function arrow(c: Ctx, frame: number) {
  // 同一个洞口提示原本有两帧大箭头，后面收小、升起、落回。
  const [x, y, w, h] = [[-7, -9, 15, 9], [-7, -10, 15, 9], [-5, -12, 11, 7],
    [-4, -14, 9, 6], [-5, -12, 11, 7]][frame];
  c.translate(x, y);
  c.scale(w / 15, h / 9);
  c.lineWidth = 1;
  c.strokeStyle = "#28170c";
  c.lineJoin = "round";
  const shape = new Path2D("M.6 8.3L7.5 .5L14.4 8.3L7.5 5.6Z");
  c.fillStyle = frame < 2 ? gloss(c, 0, 9, "#fff", "#ffffd5", "#e9b136")
    : gloss(c, 0, 9, frame === 3 ? "#ff7050" : "#ffd338", "#fa3220", "#9c0000");
  c.fill(shape);
  c.stroke(shape);
}

function sparks(c: Ctx, pose: number) {
  if (pose === 0) {
    c.fillStyle = gloss(c, -3, 5, "#ff2639", "#ffed59", "#ff2333");
    c.fill(new Path2D("M-6 0L1 -2.7 4 -2 4.7 1 1 2.1Z"));
    c.fillStyle = "#fcffef";
    c.fill(new Path2D("M-1 -.6L1.2 -.9 1.5 -2.5 2.7 -1.3 4.9 -.35 3.3 .9 1.5 1.8 1 .4Z"));
    return;
  }
  for (let i = 0; i < 9; i++) {
    c.rotate(Math.PI * 2 / 9);
    c.fillStyle = gloss(c, -7, 7, "#ffbe3f", "#ffffdc", "#fffffd");
    c.fill(new Path2D(pose === 1 ? "M-.8 0L0 -6.7L1.2 0Z" : "M-.5 -3L0 -7L.6 -4Z"));
  }
}

// 白烟由一条亮线展开为烟团，末帧仅留零星碎屑。第 4 组原本就是空帧。
function plume(c: Ctx, pose: number) {
  if (pose < 2) {
    c.fillStyle = gloss(c, -3, 6, "#cce1cf", "#fff", "#f8fffa", "#ecfae7");
    c.fill(new Path2D(pose === 0 ? "M-14 0L-6 -2 3 -2.9 10 -1 17 0 9 1.3 3 2.2Z" : "M-18 0L-8 -4 9 -.5 -5 1.8 -11 3Z"));
  }
  c.translate([.4, -12, -18.5, -22.5][pose], 0);
  const sx = [8, 8, 8, 10][pose], sy = [3, 6, 8, 10][pose];
  // 由实到虚，沿外缘留下断开的烟卷。用固定的偏移，不推进游戏随机数。
  for (let i = 0; i < 11; i++) {
    const a = i * Math.PI * 2 / 11;
    const x = sx * Math.cos(a) * (pose === 2 ? .68 + .32 * Math.sin(a * 3) : 1), y = sy * Math.sin(a);
    const size = .78 + .2 * Math.cos(3 * a + pose);
    if (pose < 3) {
      const r = [2.8, 5.4, 5, 0][pose] * size;
      const light = c.createRadialGradient(x, y - .2 * r, 0, x, y, r);
      light.addColorStop(0, "#ffffff");
      light.addColorStop(.62, "#faffff");
      light.addColorStop(.88, "#e2f3e8d6");
      light.addColorStop(1, "#e2f4df00");
      c.fillStyle = light;
      c.beginPath();
      c.ellipse(x, y, r, r * (.87 + .22 * Math.sin(a * 3)), a, 0, Math.PI * 2);
      c.fill();
    }
    if ((i % 2 && pose < 2) || (pose === 3 && i % 3 === 0)) continue;
    for (let j = 0; j < 6; j++) {
      const angle = a + .67 * j - 1;
      const r = 1.6 + .4 * Math.sin(j);
      c.fillStyle = j % 2 ? "#e1f2e6ed" : "#fff";
      c.beginPath();
      c.arc(x + r * Math.cos(angle), y + r * Math.sin(angle), size * (j % 2 ? .42 : .79), 0, Math.PI * 2);
      c.fill();
    }
  }
  if (pose < 3) {
    c.fillStyle = "#faffff";
    c.beginPath();
    c.ellipse(0, 0, pose === 2 ? 4.7 : 7, [4, 6.5, 5][pose], -.15, 0, 2 * Math.PI);
    c.fill();
  }
}

// 灰烟与五簇余烬分开。原作末帧仍有大片散开的烟迹。
function embers(c: Ctx) {
  const clusters = [[-8.5, -18, 7.5], [-2.5, -11, 7], [5.5, -14.5, 9], [1, -24, 8], [7, -4, 6]];
  for (const [x, y, radius] of clusters) {
    const smoke = c.createRadialGradient(x, y, 0, x, y, radius);
    smoke.addColorStop(0, "#564940c4");
    smoke.addColorStop(.5, "#99908a95");
    smoke.addColorStop(1, "#76767a00");
    c.fillStyle = smoke;
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    for (let i = 0; i < 29; i++) {
      const t = i * 2.4, r = (i % 7 + 1) / 7 * radius;
      c.fillStyle = ["#b0aca68c", "#8d8a86bc", "#81777291"][i % 3];
      c.beginPath();
      c.arc(x + r * Math.cos(t), y + r * Math.sin(t), .48 + .31 * Math.sin(i), 0, 2 * Math.PI);
      c.fill();
    }
  }
}

function streak(c: Ctx, pose: number) {
  c.fillStyle = "#ff1329";
  c.fill(new Path2D(pose ? "M-17 -4L-15 -6H-5V-2H-15Z" : "M-14 -4L-12 -6H-5V-2H-12Z"));
  c.fillStyle = "#ffffdb";
  c.fill(new Path2D(pose ? "M-14 -4L-5 -5V-3Z" : "M-12 -4L-5 -5V-3Z"));
  c.lineWidth = .85;
  c.lineJoin = "round";
  c.strokeStyle = "#15191b";
  c.fillStyle = gloss(c, -8, 7, "#343637", "#faf8ec", "#98afb5", "#222930");
  const body = new Path2D("M-7 -8.5L-4 -6H6L10.5 -4 6 -2H-4L-7 -.5H-9L-7 -4 -9 -8.5Z");
  c.fill(body);
  c.stroke(body);
  c.fillStyle = "#f7faee";
  c.fillRect(-6, -7.5, 3, 1.45);
  c.fillStyle = "#cc3622";
  c.fillRect(3, -5.7, 2, 3.4);
}

// 管道绿液按原包的六组动画从凝结、拉长到飞溅。第 5 组是滴落之间的空帧。
function drip(c: Ctx, pose: number) {
  if (pose === 5) return;
  if (pose === 4) {
    c.fillStyle = "#55d608";
    for (const [x, y] of [[1, 4], [4, 2], [5, 3], [9, 1], [13, 3], [12, 4], [4, 6],
      [7, 6], [2, 8], [6, 8], [11, 8], [12, 7], [1, 9], [2, 10], [15, 9],
      [1, 12], [3, 12], [11, 12], [15, 12]]) {
      c.beginPath();
      c.arc(x + .5, y + .5, .55, 0, Math.PI * 2);
      c.fill();
    }
    return;
  }
  const path = new Path2D([
    "M1 2H5.5L5.2 6Q5 9 3.3 8.8Q.6 8.5 1 5Z",
    "M2 0H3V5Q6.4 14.4 2.6 14.8Q-1.5 14 2 5Z",
    "M2 0H3L3.6 6Q8.2 15.6 2.9 15.8Q-1.2 15.7 1 8Z",
    "M.3 4Q4.2 7.2 3 3L5 5.6 8.5 3.5Q7.4 8 5 7.8Q1 8 .3 4M1 1H2V2H1ZM8 1H9V2H8Z",
  ][pose]);
  const bottom = [9, 15, 16, 8][pose];
  c.fillStyle = gloss(c, 0, bottom, "#236611", "#4bc900", "#85fb18", "#337900");
  c.fill(path);
  c.lineWidth = .48;
  c.strokeStyle = "#194500";
  c.stroke(path);
  c.fillStyle = "#ecffbd";
  c.beginPath();
  c.ellipse([2.2, 1.7, 2.4, 4.4][pose], bottom - 2.1, .69, 1, .5, 0, Math.PI * 2);
  c.fill();
}

const types = new Set([ActorType.AmmoSupplyPickup, ActorType.HealthPickup, ActorType.TreasureChestProp,
  ActorType.ParachuteTrailEffect, ActorType.ExplosiveBarrel, ActorType.GatedTrigger, ActorType.DivingHazard,
  ActorType.ScriptedFuseTrigger, ActorType.ExplosionEffect, ActorType.FallingBombProjectile,
  ActorType.GuidedMissileProjectile, ActorType.GrabAnchorZone, ActorType.PlayerBounceShot,
  ActorType.GrenadeProjectile]);

export async function loadProps(): Promise<typeof drawActor> {
  const [sheet, cargo] = await Promise.all([load("game1-hd/a-supply.webp"), load("game1-hd/a-cargo.webp")]);
  // 箱子可能叠放并镜像。只对画稿采样一次，再按原图块位置翻转，避免左右边缘有取整差异。
  const crate = document.createElement("canvas");
  crate.width = 22 * 4;
  crate.height = 21 * 4;
  const ctx = crate.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sheet, ...cells[4], 0, 0, crate.width, crate.height);
  // 先按原包边界把四帧白烟各画一次。竖向直接旋转同一张图，细小烟点不会重新取样。
  const clouds = new Map<number, HTMLCanvasElement>();
  return (c, actor, x, y) => {
    const { typeId, spriteDef: def, frameIndex, currentFrame } = actor;
    const vertical = typeId === ActorType.PlayerBounceShot && actor.orientation === 270;
    if (!types.has(typeId) || actor.orientation && !vertical) return false;
    const g = def["sequencePoseIndices"][frameIndex & SEQUENCE_MASK]?.[currentFrame];
    if (g === undefined) return false;
    const xs = def.poseModuleOffsetX[g], ys = def.poseModuleOffsetY[g];
    c.save();
    c.translate(x, y);
    const mirror = !!(frameIndex & MIRROR_FLAG), flip = !!(frameIndex & FLIP_VERTICAL_BIT);
    if (vertical && xs.length) {
      // 原作第六关起有竖排白烟。Nokia 的 270 度为顺时针 90 度，
      // 偏移在旋转前取反，小图宽高在旋转后仍按原轴扣除。
      const id = def["poseModuleFrames"][g][0], w = def["atlas"].widths[id], h = def["atlas"].heights[id];
      const left = (flip ? ys[0] : -ys[0]) - h - (mirror ? w : 0);
      const top = (mirror ? -xs[0] : xs[0]) - (flip ? h : 0);
      c.translate(left + (mirror ? 0 : h), top + (flip ? w : 0));
      c.rotate(Math.PI / 2);
      c.scale(flip ? -1 : 1, mirror ? -1 : 1);
      c.translate(-xs[0], -ys[0]);
    } else {
      c.scale(mirror ? -1 : 1, flip ? -1 : 1);
    }
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    switch (typeId) {
      case ActorType.ParachuteTrailEffect:
        c.drawImage(cargo, 90, 115, 625, 601, xs[0], ys[0], 34, 30);
        break;
      case ActorType.ExplosiveBarrel:
        c.drawImage(cargo, 821, 52, 412, 720, xs[0], ys[0], 22, 37);
        break;
      case ActorType.GatedTrigger:
        c.drawImage(cargo, 1328, 204, 414, 421, xs[0], ys[0], 21, 22);
        break;
      case ActorType.DivingHazard:
        if (xs.length) {
          c.translate(xs[0], ys[0]);
          drip(c, g);
        }
        break;
      case ActorType.AmmoSupplyPickup:
        if (!g) {
          c.drawImage(sheet, ...cells[0], -10, -15, 19, 15);
          gold(c);
        } else {
          c.drawImage(sheet, ...cells[g], -10, ys[1], g === 1 ? 19 : 22, -ys[1]);
        }
        break;
      case ActorType.HealthPickup:
        c.drawImage(sheet, ...cells[3], -10, -17, 20, 17);
        break;
      case ActorType.TreasureChestProp:
        c.imageSmoothingEnabled = false;
        for (let i = 0; i < xs.length; i++) c.drawImage(crate, xs[i] + 3, ys[i] + 1, 22, 21);
        break;
      case ActorType.ScriptedFuseTrigger:
        c.drawImage(sheet, ...cells[5], xs[0], ys[0], 15, 11);
        if (g) {
          c.fillStyle = gloss(c, -11, 4, g === 1 ? "#fff773" : "#ff7e4f", "#e20009", "#760d12");
          c.beginPath();
          c.roundRect(xs[1], ys[1], 4, g === 1 ? 4 : 3.5, 1);
          c.fill();
        }
        break;
      case ActorType.ExplosionEffect: {
        if (g === 3) {
          // 烟散后火星分开，不能再画一次完整火团。
          embers(c);
          c.globalAlpha *= .87;
          for (const [x, y, r] of [[-12, -21, 7], [-7, -15, 9], [1, -19, 9], [-2, -27, 6], [3, -8, 8]]) {
            c.drawImage(sheet, ...cells[7], x, y, r, r);
          }
          break;
        }
        const id = def["poseModuleFrames"][g][0];
        c.drawImage(sheet, ...cells[6 + g], xs[0], ys[0],
          def["atlas"].widths[id], def["atlas"].heights[id]);
        break;
      }
      case ActorType.PlayerBounceShot: {
        if (!xs.length) break;
        let image = clouds.get(g);
        if (!image) {
          const id = def["poseModuleFrames"][g][0];
          image = document.createElement("canvas");
          image.width = def["atlas"].widths[id] * 4;
          image.height = def["atlas"].heights[id] * 4;
          const cloud = image.getContext("2d")!;
          cloud.setTransform(4, 0, 0, 4, -xs[0] * 4, -ys[0] * 4);
          plume(cloud, g);
          clouds.set(g, image);
        }
        c.imageSmoothingEnabled = false;
        c.drawImage(image, xs[0], ys[0], image.width / 4, image.height / 4);
        break;
      }
      case ActorType.GrenadeProjectile: streak(c, g); break;
      case ActorType.GrabAnchorZone: arrow(c, g); break;
      case ActorType.FallingBombProjectile:
        c.translate(xs[0] + 5, ys[0] + 5);
        airborne(c, Math.PI * (-.46 - g / 2));
        break;
      case ActorType.GuidedMissileProjectile: sparks(c, g); break;
    }
    c.restore();
    return true;
  };
}
