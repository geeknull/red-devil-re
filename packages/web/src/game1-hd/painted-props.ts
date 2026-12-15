import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";
import type { drawActor } from "./actors.ts";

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

export function ball(c: Ctx, angle: number) {
  c.save();
  c.rotate(angle);
  c.lineWidth = .8;
  c.strokeStyle = "#100e0c";
  c.fillStyle = "#788082";
  c.fillRect(-1.4, 2.5, 2.6, 2);
  c.strokeRect(-1.4, 2.5, 2.6, 2);
  c.beginPath();
  c.arc(0, -.7, 3.6, 0, 2 * Math.PI);
  const metal = c.createRadialGradient(-1, -2.5, .15, 0, -.7, 4);
  metal.addColorStop(0, "#e4faff");
  metal.addColorStop(.4, "#617783");
  metal.addColorStop(.8, "#1b2427");
  metal.addColorStop(1, "#475055");
  c.fillStyle = metal;
  c.fill();
  c.stroke();
  c.restore();
}

function sparks(c: Ctx, pose: number) {
  if (pose === 0) {
    c.fillStyle = gloss(c, -3, 5, "#fd5213", "#fff8ad", "#f1110d");
    c.fill(new Path2D("M-5 0L1 -3Q5 -3 3 2Z"));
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
  if (pose === 4) return;
  if (pose < 2) {
    c.fillStyle = gloss(c, -2, 4, "#ffb62b", "#fffee8", "#ff9e07");
    c.fill(new Path2D(pose === 0 ? "M-14 0L9 -3 16 0 8 2Z" : "M-19 0L-8 -3 9 0 -10 2Z"));
  }
  if (pose === 3) c.globalAlpha *= .65;
  c.translate([0, -10, -18, -23][pose], 0);
  // 取不规则的烟缕，固定各缕的走向，暂停和重绘时不消耗游戏随机数。
  const wisps = [
    [-.95, -.4, .42], [.94, .08, .5], [.16, -1, .52], [-.23, .95, .71], [-.96, .51, .25],
    [.69, -.68, .7], [.72, .72, .34], [-.56, -.81, .84], [.28, .4, 1.15], [-.56, .24, 1], [.1, -.19, 1],
  ];
  for (const [u, v, size] of wisps) {
    const x = u * [8, 7, 8, 10][pose], y = v * [3, 6, 8, 10][pose];
    const r = [3.8, 5.4, 4.8, 1.7][pose] * size;
    const light = c.createRadialGradient(x - r / 3, y, 0, x, y, r);
    light.addColorStop(0, "#fffffa");
    light.addColorStop(.5, "#fffbe9");
    light.addColorStop(.81, "#ffe891de");
    light.addColorStop(1, "#ffab1c00");
    c.fillStyle = light;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
}

function streak(c: Ctx, pose: number) {
  c.fillStyle = gloss(c, -6, 4, "#ff2614", "#ffed9a", "#ff2018");
  c.fill(new Path2D(pose ? "M-16 -4L-5 -6V-2Z" : "M-13 -4L-5 -6V-2Z"));
  c.lineWidth = .85;
  c.lineJoin = "round";
  c.strokeStyle = "#15191b";
  c.fillStyle = gloss(c, -8, 7, "#343637", "#faf8ec", "#98afb5", "#222930");
  const body = new Path2D("M-7 -8.5L-4 -6H6L10.5 -4 6 -2H-4L-7 -.5H-9L-7 -4 -9 -8.5Z");
  c.fill(body);
  c.stroke(body);
  c.fillStyle = "#cc3622";
  c.fillRect(3, -5.7, 2, 3.4);
}

const types = new Set([ActorType.AmmoSupplyPickup, ActorType.HealthPickup, ActorType.TreasureChestProp,
  ActorType.ScriptedFuseTrigger, ActorType.ExplosionEffect, ActorType.FallingBombProjectile,
  ActorType.GuidedMissileProjectile, ActorType.GrabAnchorZone, ActorType.PlayerBounceShot,
  ActorType.GrenadeProjectile]);

export function paintedProps(sheet: HTMLImageElement): typeof drawActor {
  // 箱子可能叠放并镜像。只对画稿采样一次，再按原图块位置翻转，避免左右边缘有取整差异。
  const crate = document.createElement("canvas");
  crate.width = 22 * 4;
  crate.height = 21 * 4;
  const ctx = crate.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sheet, ...cells[4], 0, 0, crate.width, crate.height);
  return (c, actor, x, y) => {
    const { typeId, spriteDef: def, frameIndex, currentFrame } = actor;
    if (!types.has(typeId) || actor.orientation) return false;
    const g = def["sequencePoseIndices"][frameIndex & SEQUENCE_MASK]?.[currentFrame];
    if (g === undefined) return false;
    const xs = def.poseModuleOffsetX[g], ys = def.poseModuleOffsetY[g];
    c.save();
    c.translate(x, y);
    c.scale(frameIndex & MIRROR_FLAG ? -1 : 1, frameIndex & FLIP_VERTICAL_BIT ? -1 : 1);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    switch (typeId) {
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
          c.globalAlpha *= .62;
          for (const [x, y, r] of [[-14, -23, 9], [-8, -9, 8], [2, -18, 10], [-4, -33, 8], [10, -8, 7]]) {
            c.drawImage(sheet, ...cells[7], x, y, r, r);
          }
          break;
        }
        const id = def["poseModuleFrames"][g][0];
        c.drawImage(sheet, ...cells[6 + g], xs[0], ys[0],
          def["atlas"].widths[id], def["atlas"].heights[id]);
        break;
      }
      case ActorType.PlayerBounceShot: plume(c, g); break;
      case ActorType.GrenadeProjectile: streak(c, g); break;
      case ActorType.GrabAnchorZone: arrow(c, g); break;
      case ActorType.FallingBombProjectile:
        c.translate(xs[0] + 5, ys[0] + 5);
        ball(c, Math.PI * (.25 - g / 2));
        break;
      case ActorType.GuidedMissileProjectile: sparks(c, g); break;
    }
    c.restore();
    return true;
  };
}
