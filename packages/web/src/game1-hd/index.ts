import type { WorldView } from "../../../game1/src/GameScreen.ts";
import { GameState } from "../../../game1/src/constants.ts";
import { drawActor } from "./actors.ts";
import { drawTerrain } from "./terrain.ts";
import { drawHud } from "./hud.ts";
import { drawProp } from "./props.ts";
import { drawVehicle } from "./vehicle.ts";

async function load(path: string) {
  const image = new Image();
  image.src = import.meta.env.BASE_URL + path;
  await image.decode();
  return image;
}

/** 一代 176×208 的逻辑坐标保持不变，只有第二块画布使用四倍采样。 */
export async function createView(canvas: HTMLCanvasElement, onFailure: (error: unknown) => void): Promise<WorldView> {
  const [valley, cave, rock, steel, cast, turns, extra, motion, jeep] = await Promise.all([
    load("game1-hd/valley.webp"), load("game1-hd/cave.webp"), load("game1-hd/rock.webp"), load("game1-hd/steel.webp"),
    load("deck/cast.png"), load("deck/turns.png"), load("game1-hd/extra.webp"), load("game1-hd/motion.webp"),
    load("game1-hd/jeep.webp"),
  ]);
  const art = { valley, cave, rock, steel, cast, turns, extra, motion };
  // 绘制中断后重试，清空前一轮可能未恢复的变换和裁剪。
  canvas.width = 704;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(4, 0, 0, 4, 0, 0);
  ctx.imageSmoothingEnabled = false;
  let level: number | undefined;
  const renderer: WorldView = {
    terrain(screen, source) {
      level = screen.levelIndex;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 176, 176);
      ctx.clip();
      drawTerrain(ctx, screen, source, art);
    },
    actor(actor, x, y) {
      // 未替换的角色按原队列顺序接收 drawRegion，保留原作的透明度、旋转和遮挡。
      if (level === undefined || drawActor(ctx, actor, x, y, art) || drawProp(ctx, actor, x, y)) return;
      if (level === 4 && drawVehicle(ctx, actor, x, y, jeep)) return;
      return ctx;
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
      // 菜单、简报和结算页保留整张原画，暂停时只取原屏菜单区。
      if (level === undefined) {
        ctx.drawImage(source, 0, 0);
        return;
      }
      ctx.restore();
      level = undefined;
      if (screen.state === GameState.Paused) ctx.drawImage(source, 44, 45, 89, 79, 44, 45, 89, 79);
      drawHud(ctx, screen, source, cast);
    },
  };
  // 原作的 paint 会吞掉异常并跳过余下逻辑。第二屏出错时隔离该错误，
  // 让本帧仍能完成 HUD、雨线随机数和其余角色的处理。
  function isolate<A extends unknown[], R>(draw: (...args: A) => R) {
    return (...args: A) => {
      try {
        return draw(...args);
      } catch (error) {
        onFailure(error);
      }
    };
  }
  return {
    terrain: isolate(renderer.terrain), actor: isolate(renderer.actor), rain: isolate(renderer.rain),
    number: isolate(renderer.number), present: isolate(renderer.present),
  };
}
