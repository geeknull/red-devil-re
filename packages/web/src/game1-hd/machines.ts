import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";
import { drawUnit, wardrobe, type Tailor } from "../hd/uniform.ts";
import { held } from "./hand.ts";
import { barrier } from "./barrier.ts";
import type { drawVehicle } from "./vehicle.ts";

type Pose = Parameters<typeof drawVehicle>[1];

// 菜单车画稿只提供材质。实际车辆仍用原包的车身、两块半轮或整轮、驾驶员和瞬时特效分别拼帧。
function jeepArt(jeep: HTMLImageElement) {
  return wardrobe((p, id) => {
    const c = p.ctx;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    if (id === 0) {
      // 车尾窄于车头，保留车斗左侧的外挂备胎和乘员脚下的踏板。
      p.shape("M6 3Q.6 3 .6 8V13Q.6 17 6 18Z",
        p.wash(3, 17, "#433b22", "#b4b664", "#413c1b", "#1a1c17", "#36371f", "#171815"));
      for (let y = 7; y <= 15; y += 2.2) p.line("M1 " + y + "l1.5 -.5 2.5 .6", "#090d0ec4", .9);
      p.line("M3 5.3Q1.2 9 3 15", "#bfa565", .48);
      p.shape("M5.5 18V4H24L28 10H40L45 4H66V22.5H6Z", "#100f10");
      // 分段取样，以便两处轮拱正对图集的轮心。车斗顶在锚点上方 33、32、31 像素。
      c.drawImage(jeep, 101, 160, 184, 39, 3, 0, 23.8, 5);
      c.drawImage(jeep, 103, 192, 192, 120, 5, 4.5, 21, 17.5);
      c.drawImage(jeep, 293, 242, 160, 70, 25.5, 9.4, 16, 12.4);
      c.drawImage(jeep, 458, 143, 211, 166, 41, 0, 29, 22);
      p.line("M3.2 5V1.8Q3.2 .4 4.7 .4H25Q26.5 .4 26.5 2L26 8L27 10H39Q41 9.7 42.3 5.2", "#0c140d", .92);
      p.line("M4.8 1.1L9 1M20 1.1L24.4 1", "#c9c882", .46);
      p.line("M4.1 4.4H25.5M27.5 10.5H39", "#f2df9e", .55);
      p.line("M25.8 9.6L27.5 14.7 28.4 17.6H37L41.6 12", "#2b270d", .94);
      p.shape("M30 11.4L36 11.2 34 14.3 31 13.8Z", "#802d17", 0);
      p.line("M30.5 11.7L35 11.6", "#e27432", .46);
      p.shape("M42 11L44 5H48L48.5 8", "#524822", 0);
      p.line("M42 11Q47 6 52 6.5L60 6.6Q64 7.3 66 13", "#d7c876", .55);
      p.shape("M65 5Q68 3.4 69 6L70 10.6 68.8 17.6 66.7 19.1 65.6 11Z",
        p.wash(4, 18, "#ead881", "#92853b", "#4b4b14", "#141617", "#372720"), .73);
      p.shape("M65 10.4Q66 9 67.7 10.4L67.8 14.2Q67 16 65 15Z",
        p.wash(10, 15, "#8a784b", "#fffccd", "#ffdd6d", "#6c480e"), .56);
      p.line("M66 11V13M68 7L68.4 7.7", "#ffffee", .76);
      // 原车的军绿色与菜单插画的旧漆统一明暗，保留车灯、尾部标记和高光原色。
      const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
      const data = pixels.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if (r > g * 1.55 || b > g || g > 198) continue;
        const pigment = Math.min(1, (198 - g) / 50) * (g - b);
        data[i] -= pigment * .65;
        data[i + 1] += pigment * .12;
      }
      c.putImageData(pixels, 0, 0);
      return;
    }
    if (id === 1) {
      c.drawImage(jeep, 434, 86, 69, 95, 0, 0, 6.9, 12.6);
      p.line("M1.7 2.1L4.8 10.3", "#b8ddfb", 1.2);
      p.line("M2.6 3.1L4.1 6.8", "#edf9ff", .54);
      p.shape("M8 6H12.6V11.6H8ZM14.8 12.4L18.4 6.8H20L18.2 10.1L20.6 10.9V12.4Z",
        p.wash(6, 12, "#617179", "#d3edfa", "#5c7487"), .68);
      p.line("M20.4 5.6V3.2", "#151617", .8);
      p.shape("M5.1 4.1H14.5L15.4 5.1H22.5V7.7H14.1L13.4 8.2H6.5Z",
        p.wash(4, 8, "#121524", "#8bacc8", "#cbe3f2", "#4b647a", "#25242a"), .78);
      p.line("M6.3 5.2H11.8M13.8 5.4L14.8 6M19.2 6H21.9", "#e3f7ff", .44);
      p.line("M8 7.3H13M15.6 5.3V7.2M9.2 8V11.4M20.7 5.4V7.3", "#29303b", .52);
      p.line("M10.3 9.1L11.7 8.7M10.4 10L11.6 9.8M17.2 10.7L18 9M16.3 5.8L18.6 5.9", "#e5eff4", .26);
      return;
    }
    if (id === 2) {
      p.shape("M1.7 10.6L1.2 5.8Q4.1 3.8 8.4 5.9L12.4 6.8 15.5 4 17.4 6.7 13.8 10.6Z",
        p.wash(5, 11, "#968675", "#534a42", "#323038", "#171619"), .65);
      p.line("M14.8 1L18.3 8.5", "#15161b", 1.47);
      p.line("M14.8 1L15.5 2.3M17.7 6.4L18.3 7.8", "#a19794", .58);
      p.arm("M12.6 5.8Q13.7 2.7 16 3.8Q18.5 4.6 17.1 6.4L15.3 6.2 14 7.3Z", 3.3, 7.2);
      p.line("M14.2 4.2L15.7 4.3", "#fff0bc", .36);
      p.line("M14.8 4.8L16.8 5.2M15.3 5.6L16.7 5.9", "#94391b", .34);
      p.line("M6.1 6.4L10.1 8.8 9.8 7.6M12.6 7L13.7 8.4", "#e1d3bd74");
      return;
    }
    if (id === 3) {
      // 画在原 13×15 片的右侧，让车斗上伸出的前靴落在头盔后面。
      p.shape("M2 14.6Q1.8 9.4 4.8 8.6L8.2 9.2 11.4 14.6Z", p.wash(9, 15, "#6b5f51", "#372f31", "#18181d"));
      p.line("M3 12.3Q4 10.1 6.1 11L9.5 13.7", "#b4a392", .55);
      c.drawImage(jeep, 295, 43, 119, 111, 2.4, 1.2, 10.6, 11.4);
      p.line("M3.6 6.1Q5.4 1.6 8.9 2.1L10.9 3.1", "#b4d0eea3", .52);
      return;
    }
    if (id === 4 || id === 13) {
      // 两处闪光分别限制在原来的 8×8 和 8×10 裁片内。
      if (id === 4) {
        p.shape("M0 3.6Q2.2 2 5 1L4.6 1.7Q8.8 2 7.4 5.5L5 6.7 5.1 7.8Q1.7 7.2 0 4.9Z",
          p.wash(1, 7, "#ff6937", "#ffe990", "#ffbe34", "#ff6832"), 0);
        p.shape("M1 4.4Q4 3 5 1.9L5 2.8 7.8 2.9 6.7 4 7.9 5.5 5.8 5.1 5.2 6.8Z", "#fffde9", 0);
        p.line("M4.4 4.6L6.6 4.2", "#ffde1c", .75);
      } else {
        p.shape("M0 6L3.4 3.5 5 .6 6.6 2 8 1.9 6.7 6 3.6 9.7Z",
          p.wash(.5, 10, "#efff61", "#ffff98", "#f5c858"), 0);
        p.shape("M1.2 6L6.8 2.1 5.4 5.2 7.6 5 3.9 9.2Z", "#fffef8", 0);
      }
      return;
    }
    if (id === 5 || id === 6 || id === 7 || id === 8 || id === 11) {
      // 间隔帧的上下轮片在原作中重叠一行，轮心沿用上片的高度，车身上下颠簸时轮底不动。
      const phase = id === 6 || id === 7 ? 1 : id === 8 ? 2 : 0;
      c.translate(11, (phase === 1 ? 10.5 : 11) - (id === 7 || id === 11 ? 11 : 0));
      c.scale(1, phase === 1 ? 10.5 / 11 : 1);
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
      c.fillStyle = "#0a0b0e";
      c.fill();
      c.clip();
      c.rotate(phase * Math.PI / 9);
      c.drawImage(jeep, 135, 224, 170, 170, -10.55, -10.55, 21.1, 21.1);
      return;
    }
    sleeve(p, id);
  });
}

function sleeve(p: Tailor, id: number) {
  const fabric = p.wash(1, id === 10 ? 4.8 : 16, "#383339", "#918879", "#5f5b5c", "#242126", "#493d36");
  if (id === 10) {
    p.shape("M1 1.2Q2.2 -.4 4.8 1L7 2.1 12.3 1.6 13.5 3.7 8.8 4.6H2.5Z", fabric, .62);
    p.line("M3.4 1L3.7 3M8.2 2.5L10.7 2.4", "#cab8a4", .51);
    p.line("M5.4 2.2L5.7 3.2M10.7 1.9L11.3 3.7", "#221e20");
    p.arm("M12 1.4Q13.8 -.1 16 .9Q17.6 2.5 15.4 3.9L12.5 3.6Z", 0, 4);
    p.line("M14.6 1.6L16 1.8M14.4 2.5L15.9 2.7", "#94411d", .35);
  } else if (id === 9) {
    p.shape("M2 6L6.9 4.8 8.5 8.7 8.2 11.5Q12 12 13.3 14.8L13 16.4H9L6 15 4.2 12.1Z", fabric);
    p.line("M2.7 7.6L5 6.5 7.7 7.9M5.2 10.1L6.4 11.9M9.4 12.3L11.8 13.7", "#c4b7a6", .52);
    p.line("M4.2 8.7L6.9 8 5.9 9.3M5.8 13L7.6 11.9 7 13.6", "#292023", .68);
    held(p.ctx, 2.95, 3.32, true, true, .79);
  } else if (id === 12) {
    p.shape("M.6 14.8Q5.6 8.2 10.6 7L14.6 6.8 16 10.6 13.6 12.9 10.4 13.3 4 17.4H2Z", fabric);
    p.line("M2.8 13Q6.1 9.5 10.1 8.3L11.7 8.6M13.3 7.9L14.5 10.1", "#c9b8a1", .72);
    p.line("M6 13.8L9.1 11.1 8.4 13.4M11.6 9.7L10.1 12.4 12.7 11.2", "#262126", .63);
    p.arm("M13.6 6.9L14.8 5.2 17.3 5.7 18.9 7.5 20.4 8.4 19.8 9.4 17.2 9.2 14.5 10.1Z", 5, 10);
    p.line("M14.7 7L16.2 7.5 17.3 7.2", "#a44922", .48);
    p.shape("M3 .3Q11.8 -1 17.8 4.6Q12.9 1.7 8.6 1.2Z", p.wash(0, 5, "#7e9aba", "#f0ffff", "#9cbed7"), 0);
  }
}

export function loadMachines(jeep: HTMLImageElement) {
  const car = jeepArt(jeep);
  return (ctx: CanvasRenderingContext2D, actor: Pose, x: number, y: number) => {
    const art = actor.typeId === ActorType.AtvVehicleBoss ? car :
      actor.typeId === ActorType.RegeneratingBarrier ? barrier : undefined;
    if (!art || actor.orientation || actor.drawParam) return false;
    const def = actor.spriteDef;
    const group = def["sequencePoseIndices"][actor.frameIndex & SEQUENCE_MASK]?.[actor.currentFrame];
    if (group === undefined) return false;
    const atlas = def["atlas"];
    return drawUnit(ctx, x, y, !!(actor.frameIndex & MIRROR_FLAG), !!(actor.frameIndex & FLIP_VERTICAL_BIT),
      def["poseModuleFrames"][group], def.poseModuleOffsetX[group], def.poseModuleOffsetY[group],
      atlas.widths, atlas.heights, 0, art);
  };
}
