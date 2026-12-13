import type { WorldView } from "../../../game1/src/GameScreen.ts";
import { drawActor } from "./actors.ts";
import { originalView } from "../hd/original.ts";
import { drawHud } from "./hud.ts";
import { drawProp } from "./props.ts";
import { drawVehicle } from "./vehicle.ts";
import { terrain } from "./terrain.ts";
import { context, load, loadCast, protect, type OnFailure } from "../hd/view.ts";

/** 一代 176×208 的逻辑坐标保持不变，只有第二块画布使用四倍采样。 */
export async function createView(canvas: HTMLCanvasElement, onFailure: OnFailure): Promise<WorldView> {
  const [art, jeep, grain, peaks] = await Promise.all([
    loadCast(), load("game1-hd/jeep.webp"), load("game1-hd/cave.webp"), load("game1-hd/valley.webp"),
  ]);
  const drawMap = terrain(grain, peaks);
  const ctx = context(canvas);
  const original = originalView(ctx, onFailure);
  let level: number | undefined;
  const renderer: WorldView = {
    story: original.layer,
    illustration(typeId, spriteDef, x, y, frameIndex, currentFrame) {
      const pose = { typeId, spriteDef, frameIndex, currentFrame, orientation: 0, drawParam: 0 };
      return drawActor(ctx, pose, x, y, art) || drawVehicle(ctx, pose, x, y, jeep);
    },
    terrain(screen) {
      level = screen.levelIndex;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 176, 176);
      ctx.clip();
      drawMap(ctx, screen.tileMap);
    },
    actor(actor, x, y) {
      // 未替换的角色按原队列顺序接收 drawRegion，保留原作的透明度、旋转和遮挡。
      if (level === undefined || drawActor(ctx, actor, x, y, art) || drawProp(ctx, actor, x, y)) return;
      if (level === 4 && drawVehicle(ctx, actor, x, y, jeep)) return;
      return original.layer;
    },
    number(image, value, x, y, alternate, plus) {
      if (level === undefined) return;
      const src = image.source();
      if (plus) ctx.drawImage(src, 180, 32, 8, 8, x - 10, y, 8, 8);
      for (const digit of String(Math.max(0, value))) {
        ctx.drawImage(src, (alternate ? 99 : 0) + Number(digit) * 8, 32, 8, 8, x, y, 8, 8);
        x += 8;
      }
    },
    rain(x, y, long) {
      ctx.lineWidth = 0.45;
      ctx.strokeStyle = "rgba(218,237,248,.64)";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (long ? 5 : 3), y + (long ? 11 : 6));
      ctx.stroke();
    },
    present(screen, source) {
      if (level === undefined) return;
      ctx.restore();
      level = undefined;
      drawHud(ctx, screen, source, art.cast);
    },
  };
  const isolate = protect(onFailure);
  return {
    story: renderer.story, illustration: isolate(renderer.illustration),
    terrain: isolate(renderer.terrain), actor: isolate(renderer.actor), rain: isolate(renderer.rain),
    number: isolate(renderer.number), present: isolate(renderer.present),
  };
}
