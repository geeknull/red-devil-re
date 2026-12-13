import type { ActorBase } from "../../../game1/src/ActorBase.ts";
import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";

type Ctx = CanvasRenderingContext2D;
const ink = "#111a1d";

// 每格为原画的半像素。亮边留在左上，避免在深色地形上再加外发光。
function box(c: Ctx, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function rim(c: Ctx, x: number, y: number, w: number, h: number, light: string, face: string, dark: string) {
  box(c, dark, x, y, w, h);
  box(c, light, x, y, w - 1, h - 1);
  box(c, face, x + 1, y + 1, w - 2, h - 2);
}

function bolt(c: Ctx, x: number, y: number) {
  box(c, "#283034", x, y, 2.5, 2.5);
  box(c, "#b8b49b", x, y, 2, 1.5);
  box(c, "#fff0c5", x, y, 1, 0.5);
}

function supply(c: Ctx, pose: number) {
  // 箱内三种补给沿用原作的琥珀色、蓝灰色、军绿色提示。
  const [shine, mid, shade] = [
    ["#fff4b2", "#eca030", "#98461a"],
    ["#deecff", "#8ba8ca", "#435373"],
    ["#d3e6ca", "#80947a", "#374d3e"],
  ][pose];
  box(c, ink, 0, 0, 32, 26);
  box(c, "#462f1d", 2, 2, 32, 4);
  const heights = [[9, 14, 10, 8], [11, 7, 12, 16], [13, 22, 11, 8]][pose];
  for (let i = 0; i < 4; i++) {
    const x = 2 + 8 * i, y = 4 - heights[i];
    box(c, ink, x, y + 2, 9, 10 - y);
    box(c, ink, x + 2, y, 5, 2);
    rim(c, x + 1, y + 3, 7, 6 - y, shine, mid, shade);
    box(c, shine, x + 3, y + 1, 3, 2);
    box(c, shade, x + 1, y + 5, 7, 2);
    if (y < -4) box(c, shade, x + 5, y + 7, 2, -y - 3);
    if (i === 3 && pose !== 1) box(c, "#dd4726", x + 2, y + 4, 4, 2);
  }
  box(c, ink, 4, 5, 34, 25);
  rim(c, 1, 5, 5, 20, "#9cbbc6", "#4c6476", "#243343");
  for (let i = 0; i < 5; i++) {
    rim(c, 7 + 6 * i, 11, 5, 12, "#edac4c", "#a46626", "#58351f");
    box(c, "#703a16", 10 + 6 * i, 13, 1, 7);
  }
  for (const y of [6, 23]) {
    rim(c, 5, y, 32, 5, "#c4d8de", "#698299", "#34475b");
    for (const x of [7, 33]) bolt(c, x, y + 1);
  }
}

function crate(c: Ctx, x: number, y: number) {
  // 43 号木箱模块左、上分别有 3 和 1 个原生透明像素。
  c.save();
  c.translate(x + 6, y + 2);
  const edge = "#2a1b12", light = "#ffe282", wood = "#ae672a", dark = "#603319";
  box(c, edge, 0, 1, 34, 32);
  box(c, edge, 6, 10, 38, 32);
  for (let j = 0; j < 6; j++) {
    box(c, edge, j, 2 * j, 34, 2);
    box(c, j % 2 ? "#a56a32" : "#ce8a44", j + 2, 2 * j + 1, 31, 2);
    for (let k = 0; k < 4; k++) box(c, dark, j + 3 + 8 * k, 2 * j + 1, 1, 2);
    box(c, dark, j + 1, 2 * j + 12, 6 - j, 20);
    box(c, edge, j, 30 + j * 2, 1, 2);
  }
  box(c, "#935423", 1, 12, 2, 17);
  box(c, "#381e15", 3, 13, 1, 18);
  box(c, "#87451d", 4, 15, 2, 18);
  box(c, "#301f14", 6, 12, 1, 27);
  box(c, "#e9a04a", 2, 8, 3, 2);
  for (let i = 0; i < 5; i++) {
    const left = 8 + i * 7;
    rim(c, left, 16, 6, 18, "#8d9843", i % 2 ? "#5f6a2f" : "#686536", "#3c3d1e");
    box(c, "#38451e", left + 2, 18 + i % 3, 1, 6);
  }
  for (const left of [8, 37]) rim(c, left, 15, 5, 21, "#e4a457", wood, dark);
  for (let i = 0; i < 17; i++) {
    const left = 12 + i, top = 33 - i;
    box(c, dark, left, top, 9, 1);
    box(c, wood, left, top, 6, 1);
    box(c, "#edb553", left, top, 1.5, 1);
  }
  for (const top of [11, 34]) {
    rim(c, 7, top, 36, 6, light, wood, dark);
    box(c, "#dc9235", 10, top + 1, 28, 1);
    for (const left of [9, 38]) bolt(c, left, top + 2);
  }
  c.restore();
}

function drum(c: Ctx) {
  box(c, ink, 0, 6, 44, 62);
  box(c, ink, 2, 4, 40, 5);
  box(c, ink, 4, 3, 36, 68);
  box(c, ink, 9, 0, 26, 74);
  const bands = ["#176335", "#449934", "#86c343", "#55ac32", "#48962b", "#368426", "#2a7027", "#1c502a"];
  bands.forEach((color, i) => box(c, color, 2 + 5 * i, 12, 5, 54));
  box(c, "#24672b", 5, 66, 34, 3);
  box(c, "#174425", 10, 69, 24, 3);
  for (const y of [13, 28, 42, 56]) {
    box(c, "#183c22", 1, y, 42, 4);
    box(c, "#204d22", 6, y + 3, 32, 3);
    box(c, "#83cb49", 2, y, 37, 2);
    box(c, "#449632", 6, y + 2, 31, 2);
    box(c, "#bfe478", 8, y + 2, 8, 1);
    box(c, "#abe05f", 10, y + 7, 2, 4);
  }
  box(c, "#6c7d82", 2, 6, 40, 7);
  rim(c, 5, 3, 34, 12, "#dee2d8", "#869b96", "#49545a");
  box(c, "#c1cbc2", 10, 2, 24, 2);
  box(c, "#eff9ee", 13, 2, 12, 1);
  box(c, "#d5e4d9", 8, 12, 13, 1);
  box(c, "#284827", 6, 6, 32, 6);
  box(c, "#599735", 8, 7, 28, 4);
  rim(c, 9, 8, 7, 4, "#f2b27a", "#ad4833", "#532b23");
}

function medical(c: Ctx, pack: boolean) {
  if (pack) {
    rim(c, 1, 23, 40, 16, "#a3b294", "#526453", ink);
    for (const x of [2, 35]) {
      rim(c, x, 26, 5, 11, "#738890", "#374646", ink);
      box(c, "#c9dadc", x, 25, 5, 3);
    }
    rim(c, 8, 1, 26, 40, ink, "#507136", ink);
    rim(c, 10, 3, 22, 13, "#fafdf8", "#acbfce", "#62788a");
    box(c, "#d9e1e4", 12, 4, 15, 8);
    box(c, "#fefdf8", 15, 4, 8, 3);
    box(c, "#62788a", 28, 9, 3, 5);
    for (const x of [12, 26]) rim(c, x, 14, 4, 6, "#abc647", "#697b35", "#26412b");
    rim(c, 9, 20, 24, 20, "#eff8fd", "#bed0d7", "#65747a");
    for (let j = 0; j < 6; j++) box(c, "#bf2733", 15 + j, 27 + j, 12 - j * 2, 1.5);
    for (const left of [15, 22]) box(c, "#ed4250", left, 25, 5, 3);
    return;
  }
  box(c, ink, 1, 0, 33, 29);
  box(c, ink, 6, 4, 34, 30);
  rim(c, 2, 3, 5, 25, "#b2c5c7", "#617676", "#394749");
  rim(c, 8, 10, 30, 22, "#dbe6e6", "#9cb2b4", "#556566");
  box(c, "#698384", 9, 12, 28, 2);
  box(c, "#bacccd", 10, 14, 4, 15);
  box(c, "#708580", 34, 14, 3, 16);
  for (const x of [10, 34]) bolt(c, x, 27);
  rim(c, 6, 3, 33, 9, "#ffffff", "#bccfd1", "#5b6d73");
  box(c, "#f7fbf6", 8, 5, 28, 2);
  for (const x of [11, 32]) rim(c, x, 8, 4, 6, "#ffec94", "#de932a", "#70421f");
  box(c, "#f2f6ec", 16, 14, 15, 15);
  box(c, "#cd2030", 21, 15, 5, 13);
  box(c, "#eb2d39", 17, 19, 13, 5);
  box(c, "#ff7673", 17, 19, 12, 1);
}

function radio(c: Ctx, pose: number) {
  box(c, "#233649", 31, -36, 2, 38);
  box(c, "#a4c3d0", 31, -34, 0.5, 30);
  rim(c, 29, -5, 5, 7, "#a3b4ae", "#556973", ink);
  box(c, "#d4e6eb", 29, -35, 6, 1);
  box(c, "#ecffff", 31, -37, 1, 5);
  rim(c, 1, 13, 48, 16, ink, "#344425", ink);
  box(c, "#14272b", 37, 15, 11, 6);
  box(c, "#527458", 40, 16, 5, 4);
  rim(c, 3, 1, 34, 32, "#182a18", "#396527", ink);
  rim(c, 5, 3, 30, 5, "#adcf60", "#699737", "#294620");
  for (const x of [8, 27]) rim(c, x, 3, 4, 5, "#ecb449", "#b87c29", "#472d17");
  rim(c, 1, 16, 3, 8, "#e8af38", "#b67c25", ink);
  rim(c, 10, 8, 24, 22, "#212d23", "#25333a", "#101719");
  for (const x of [12, 22]) {
    rim(c, x, 11, 9, 7, "#93c4d6", "#47768b", "#192f39");
    box(c, "#c9ebe7", x + 2, 13, 4, 1);
  }
  for (let i = 0; i < 4; i++) box(c, i <= pose ? "#ffc248" : "#754727", 13 + 5 * i, 20, 2, 2);
  box(c, "#e95332", 24, 25, 5, 2);
  for (let j = 0; j < 5; j++) box(c, ink, 5, 13 + j * 3, 4, 1);
  rim(c, 39, 21, 10, 13, ink, "#4a687b", "#102333");
  box(c, "#b9d3e1", 41, 23, 5, 2);
  for (const y of [27, 29, 31]) box(c, "#23374b", 42, y, 5, 1);
  for (let i = 0; i <= pose; i++) {
    const x = 48 + i * 4, y = 34 + i * 4;
    box(c, "#adcde1", x, y + 2, 4, 1);
    box(c, "#e8fbff", x + 3, y, 1, 2);
  }
}

/** 仅描绘本次原画可见的物件，沿用原拼帧偏移及前后顺序，拾取和闪烁由游戏控制。 */
export function drawProp(ctx: Ctx, actor: ActorBase, x: number, y: number): boolean {
  const type = actor.typeId;
  if (actor.orientation || !props.has(type)) return false;
  const def = actor.spriteDef;
  const pose = def["sequencePoseIndices"][actor.frameIndex & SEQUENCE_MASK]?.[actor.currentFrame];
  if (pose === undefined) return false;
  const dx = def.poseModuleOffsetX[pose], dy = def.poseModuleOffsetY[pose];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(actor.frameIndex & MIRROR_FLAG ? -0.5 : 0.5, actor.frameIndex & FLIP_VERTICAL_BIT ? -0.5 : 0.5);
  if (type === ActorType.TreasureChestProp) {
    for (let i = 0; i < dx.length; i++) crate(ctx, dx[i] * 2, dy[i] * 2);
  } else {
    ctx.translate(dx[0] * 2, dy[0] * 2);
    if (type === ActorType.AmmoSupplyPickup) supply(ctx, pose);
    else if (type === ActorType.ExplosiveBarrel) drum(ctx);
    else if (type === ActorType.LevelExitGate) radio(ctx, pose);
    else medical(ctx, type === ActorType.GatedTrigger);
  }
  ctx.restore();
  return true;
}

const props = new Set([ActorType.AmmoSupplyPickup, ActorType.TreasureChestProp,
  ActorType.ExplosiveBarrel, ActorType.HealthPickup, ActorType.GatedTrigger, ActorType.LevelExitGate]);
