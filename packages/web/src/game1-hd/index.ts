import { GameScreen, type WorldView } from "../../../game1/src/GameScreen.ts";
import { GameState } from "../../../game1/src/constants.ts";
import { drawActor } from "./actors.ts";
import { loadPlayer } from "./painted-player.ts";
import { paintedProps } from "./painted-props.ts";
import { loadFoes } from "./foes.ts";
import { loadLandscape } from "./landscape.ts";
import { loadStory } from "./story.ts";
import { originalView } from "../hd/original.ts";
import { drawHud } from "./hud.ts";
import { Hud } from "../hd/hud.ts";
import { drawProp } from "./props.ts";
import { drawVehicle } from "./vehicle.ts";
import { terrain } from "./terrain.ts";
import { context, load, protect, type OnFailure } from "../hd/view.ts";

/** 一代 176×208 的逻辑坐标保持不变，只有第二块画布使用四倍采样。 */
export async function createView(canvas: HTMLCanvasElement, onFailure: OnFailure): Promise<WorldView> {
  const hero = load("game1-hd/a-hero.webp");
  const grain = load("game1-hd/cave.webp"), peaks = load("game1-hd/valley.webp");
  const [jeep, drawMap, valley, player, foes, story, props] = await Promise.all([
    load("game1-hd/jeep.webp"),
    Promise.all([grain, peaks]).then(([g, p]) => terrain(g, p)),
    Promise.all([grain, peaks]).then(([g, p]) => loadLandscape(g, p)),
    hero.then(loadPlayer), loadFoes(), hero.then(loadStory),
    load("game1-hd/a-supply.webp").then(paintedProps),
  ]);
  const ctx = context(canvas);
  const original = originalView(ctx, onFailure, 1, story.title);
  let level: number | undefined;
  const renderer: WorldView = {
    story: original.layer,
    illustration(typeId, spriteDef, x, y, frameIndex, currentFrame) {
      const pose = { typeId, spriteDef, frameIndex, currentFrame, orientation: 0, drawParam: 0 };
      const screen = GameScreen.instance;
      const menu = screen.state === GameState.MainMenu;
      if (menu || screen.levelIndex === 0) {
        // 车斗上的前靴避开驾驶员的头盔，实际关卡沿用原坐标。
        if (player(ctx, pose, menu ? x + 2.5 : x, y) || story.illustration(ctx, pose, x, y)) return true;
      }
      return drawActor(ctx, pose, x, y) || drawProp(ctx, pose, x, y) || drawVehicle(ctx, pose, x, y, jeep);
    },
    terrain(screen) {
      level = screen.levelIndex;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 176, 176);
      ctx.clip();
      (level === 0 ? valley : drawMap)(ctx, screen.tileMap);
    },
    actor(actor, x, y) {
      // 未替换的角色按原队列顺序接收 drawRegion，保留原作的透明度、旋转和遮挡。
      if (level === undefined) return;
      if (level === 0 && (player(ctx, actor, x, y) || foes(ctx, actor, x, y) ||
        props(ctx, actor, x, y) || story.illustration(ctx, actor, x, y))) return;
      if (drawActor(ctx, actor, x, y) || drawProp(ctx, actor, x, y)) return;
      if (level === 4 && drawVehicle(ctx, actor, x, y, jeep)) return;
      return original.layer;
    },
    number(_image, value, x, y, alternate, plus) {
      if (level === undefined) return;
      ctx.save();
      const hud = new Hud(ctx, false);
      if (plus) hud.glyph(x - 10, y, 12);
      for (const digit of String(Math.max(0, value))) {
        hud.glyph(x, y, Number(digit), alternate);
        x += 8;
      }
      ctx.restore();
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
      drawHud(ctx, screen, source, screen.levelIndex === 0 ? story.panel : undefined);
    },
  };
  const isolate = protect(onFailure);
  return {
    story: renderer.story, illustration: isolate(renderer.illustration),
    terrain: isolate(renderer.terrain), actor: isolate(renderer.actor), rain: isolate(renderer.rain),
    number: isolate(renderer.number), present: isolate(renderer.present),
  };
}
