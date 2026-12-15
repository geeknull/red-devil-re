import { Graphics } from "@red-devil/j2me-shim";
import { FLIP_VERTICAL_BIT, MIRROR_FLAG } from "../../../game1/src/constants.ts";
import { SpriteDef } from "../../../game1/src/SpriteDef.ts";
import type { drawActor } from "../../src/game1-hd/actors.ts";

// 二、四关的被俘特工和老人，在下一关简报中还会重复登场。正常通关不一定触发受击动作。
export function checkPeople(draw: typeof drawActor) {
  const width = 40, height = 96, x = width / 2, y = height / 2;
  function surface(scale: number) {
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = false;
    return ctx;
  }
  const classic = surface(1), hd = surface(4);
  for (const typeId of [4, 5]) {
    const spriteDef = SpriteDef.loadFromBin(typeId)!;
    const frames: Uint32Array[] = [];
    spriteDef["sequencePoseIndices"].forEach((seq, frameIndex) => seq.forEach((group, currentFrame) => {
      const label = `一代角色 ${typeId} 动作 ${frameIndex} 帧 ${currentFrame}`;
      function render(flags: number) {
        hd.clearRect(0, 0, width, height);
        const actor = { typeId, spriteDef, frameIndex: frameIndex | flags, currentFrame, orientation: 0, drawParam: 0 };
        if (!draw(hd, actor, x, y)) throw new Error(label + " 未接入高清");
        return new Uint32Array(hd.getImageData(0, 0, width * 4, height * 4).data.buffer);
      }
      const pose = render(0);
      classic.clearRect(0, 0, width, height);
      classic.save();
      spriteDef.paintSequenceFrame(new Graphics(classic, width, height), x, y, frameIndex, currentFrame, 0, 0);
      classic.restore();
      const original = classic.getImageData(0, 0, width, height).data;
      let area = 0, common = 0;
      for (let i = 0; i < width * height; i++) {
        const p = (Math.floor(i / width) * 4 + 2) * width * 4 + i % width * 4 + 2;
        const a = original[i * 4 + 3] >= 128, b = pose[p] >>> 31;
        if (a || b) area++;
        if (a && b) common++;
      }
      if (!area || common < area * .8) throw new Error(label + " 轮廓或定位偏离原包");
      if (new Set(pose).size < 4300) throw new Error(label + " 衣服与五官缺少画稿细节");
      if (typeId === 4) {
        // 蓝色镜片随原画转向，脸朝右时镜片不能还留在左边。
        const lens = hd.getImageData((x + (group ? 0 : -8)) * 4, (y - 37) * 4, 32, 20).data;
        let blue = 0;
        for (let i = 0; i < lens.length; i += 4) {
          const r = lens[i];
          if (lens[i + 3] >= 120 && r > 80 && lens[i + 2] > r + 20 && lens[i + 1] > r + 10) blue++;
        }
        if (blue < 12) throw new Error(label + " 眼镜丢失或朝向错误");
      }
      for (const flags of [MIRROR_FLAG, FLIP_VERTICAL_BIT, MIRROR_FLAG | FLIP_VERTICAL_BIT]) {
        const flipped = render(flags);
        for (let i = 0; i < pose.length; i++) {
          const col = i % (width * 4), row = Math.floor(i / (width * 4));
          const u = flags & MIRROR_FLAG ? width * 4 - 1 - col : col;
          const v = flags & FLIP_VERTICAL_BIT ? height * 4 - 1 - row : row;
          if (pose[i] !== flipped[v * width * 4 + u]) throw new Error(label + " 翻转错位");
        }
      }
      if (frames[group]?.some((p, i) => p !== pose[i])) throw new Error(label + " 相同姿势重复绘制不一致");
      frames[group] = pose;
    }));
    const [a, b] = frames;
    if (!a || !b) throw new Error("遗漏老人转头或被俘特工受击");
    // 只允许改变原包中第二张头部或附加效果所在的小图矩形。
    const part = typeId === 4 ? 1 : 2;
    const id = spriteDef["poseModuleFrames"][1][part];
    const left = (x + spriteDef.poseModuleOffsetX[1][part]) * 4, top = (y + spriteDef.poseModuleOffsetY[1][part]) * 4;
    let changed = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] === b[i]) continue;
      const u = i % (width * 4) - left, v = Math.floor(i / (width * 4)) - top;
      if (u < 0 || u >= spriteDef["atlas"].widths[id] * 4 || v < 0 || v >= spriteDef["atlas"].heights[id] * 4) {
        throw new Error("老人转头时身体抖动或特工受击效果错位");
      }
      changed++;
    }
    if (changed < (typeId === 4 ? 800 : 100)) throw new Error("老人转头或特工受击画稿重复");
  }
}
