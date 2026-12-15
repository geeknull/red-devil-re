import { Graphics } from "@red-devil/j2me-shim";
import { SpriteDef } from "../../../game1/src/SpriteDef.ts";
import { loadArt } from "../../src/game1-hd/index.ts";

// 原始 JAR 的 tjge.d.b(id) 逐序列调用 def.a(g,88,104,序列|翻转,帧,配色,旋转)。
// 取 FreeJ2ME-Plus 里每屏的 RGB 摘要，按下方 CSV 格式合并后再做一次 SHA-256。
async function digest(bytes: Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
}

export async function checkSequences() {
  function surface(scale: number) {
    const canvas = document.createElement("canvas");
    canvas.width = 176 * scale;
    canvas.height = 208 * scale;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.scale(scale, scale);
    return ctx;
  }
  const classic = surface(1), hd = surface(4);
  const { paint } = await loadArt(hd);
  const rgb = new Uint8Array(176 * 208 * 3);
  const groups = new Set<string>();
  const rows: string[] = [];
  for (let typeId = 0; typeId < 23; typeId++) {
    const spriteDef = SpriteDef.loadFromBin(typeId)!;
    const colors = typeId === 1 || typeId === 2 ? 3 : 1;
    const directions = typeId === 10 ? 8 : 4; // 后四种是竖排白烟
    for (const [action, sequence] of spriteDef["sequencePoseIndices"].entries()) {
      for (const [currentFrame, group] of sequence.entries()) {
        groups.add(typeId + "/" + group);
        for (let drawParam = 0; drawParam < colors; drawParam++) {
          for (let i = 0; i < directions; i++) {
            const frameIndex = action | ((i & 3) << 30), orientation = i >= 4 ? 270 : 0;
            const key = [typeId, action, currentFrame, group, drawParam, i].join(",");
            classic.save();
            classic.fillStyle = "#404447";
            classic.fillRect(0, 0, 176, 208);
            spriteDef.paintSequenceFrame(new Graphics(classic, 176, 208), 88, 104, frameIndex, currentFrame, drawParam, orientation);
            classic.restore();
            const rgba = classic.getImageData(0, 0, 176, 208).data;
            for (let j = 0, k = 0; j < rgba.length; j += 4) {
              rgb[k++] = rgba[j];
              rgb[k++] = rgba[j + 1];
              rgb[k++] = rgba[j + 2];
            }
            rows.push(key + "," + await digest(rgb) + "\n");

            hd.clearRect(0, 0, 176, 208);
            if (!paint({ typeId, spriteDef, frameIndex, currentFrame, drawParam, orientation }, 88, 104)) {
              throw new Error("姿势未被高清绘制接管 " + key);
            }
            const pixels = hd.getImageData(0, 0, hd.canvas.width, hd.canvas.height).data;
            const visible = new Uint32Array(pixels.buffer).some(pixel => pixel !== 0);
            if (visible !== (spriteDef["poseModuleFrames"][group].length > 0)) {
              throw new Error("高清可见性与原包空帧不符 " + key);
            }
          }
        }
      }
    }
  }
  if (groups.size !== 153 || rows.length !== 1048) throw new Error("一代动作表覆盖范围改变");
  const actual = await digest(new TextEncoder().encode(rows.join("")));
  if (actual !== "e7542ce12b99e317eac75870feb347483a0db6455c7c8e94d6f3103d49920d39") {
    throw new Error("一代全部拼帧的经典整屏摘要与原始 JAR 不符 " + actual);
  }
}
