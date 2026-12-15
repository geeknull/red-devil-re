import { GameScreen, type WorldView } from "../../../game1/src/GameScreen.ts";
import { ActorType, GameState } from "../../../game1/src/constants.ts";
import type { drawActor } from "./actors.ts";
import { loadPlayer } from "./painted-player.ts";
import { loadProps } from "./painted-props.ts";
import { loadPeople } from "./painted-people.ts";
import { loadMachines } from "./machines.ts";
import { loadFoes } from "./foes.ts";
import { loadLandscape } from "./landscape.ts";
import { loadStory } from "./story.ts";
import { originalView } from "../hd/original.ts";
import { drawHud } from "./hud.ts";
import { Hud } from "../hd/hud.ts";
import { context, load, protect, type OnFailure } from "../hd/view.ts";

export async function loadArt(ctx: CanvasRenderingContext2D) {
  const hero = load("game1-hd/a-hero.webp");
  const jeep = load("game1-hd/a-story-jeep.webp");
  const [player, foes, people, machines, story, props] = await Promise.all([
    hero.then(loadPlayer), loadFoes(), loadPeople(), jeep.then(loadMachines),
    Promise.all([hero, jeep]).then(([hero, jeep]) => loadStory(hero, jeep)), loadProps(),
  ]);
  // 简报、实战、结算和片尾共用同一套拼帧。菜单车有独立的踏板和朝向。
  function paint(pose: Parameters<typeof drawActor>[1], x: number, y: number) {
    return player(ctx, pose, x, y) || foes(ctx, pose, x, y) || people(ctx, pose, x, y)
      || props(ctx, pose, x, y) || story.illustration(ctx, pose, x, y) || machines(ctx, pose, x, y);
  }
  return { paint, story };
}

/** 一代 176×208 的逻辑坐标保持不变，只有第二块画布使用四倍采样。 */
export async function createView(canvas: HTMLCanvasElement, onFailure: OnFailure): Promise<WorldView> {
  const ctx = context(canvas);
  const [drawMap, { paint, story }] = await Promise.all([loadLandscape(), loadArt(ctx)]);
  const original = originalView(ctx, onFailure, 1, story.title);
  let inWorld = false;
  const renderer: WorldView = {
    story: original.layer,
    illustration(typeId, spriteDef, x, y, frameIndex, currentFrame) {
      const pose = { typeId, spriteDef, frameIndex, currentFrame, orientation: 0, drawParam: 0 };
      // 菜单车斗上的前靴避开驾驶员的头盔，实际关卡沿用原坐标。
      const menuHero = typeId === ActorType.Player && GameScreen.instance.state === GameState.MainMenu;
      return paint(pose, menuHero ? x + 2.5 : x, y);
    },
    terrain(screen) {
      inWorld = true;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 176, 176);
      ctx.clip();
      drawMap(ctx, screen.tileMap);
    },
    actor(actor, x, y) {
      // 未替换的角色按原队列顺序接收 drawRegion，保留原作的透明度、旋转和遮挡。
      if (!inWorld || paint(actor, x, y)) return;
      return original.layer;
    },
    number(_image, value, x, y, alternate, plus) {
      if (!inWorld) return;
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
      if (!inWorld) return;
      ctx.restore();
      inWorld = false;
      drawHud(ctx, screen, source, story.panel);
    },
  };
  const isolate = protect(onFailure);
  return {
    story: renderer.story, illustration: isolate(renderer.illustration),
    terrain: isolate(renderer.terrain), actor: isolate(renderer.actor), rain: isolate(renderer.rain),
    number: isolate(renderer.number), present: isolate(renderer.present),
  };
}
