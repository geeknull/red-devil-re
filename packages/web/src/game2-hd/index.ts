import type { WorldView } from "../../../game2/src/GameCanvas.ts";
import { LevelSubState } from "../../../game2/src/constants.ts";
import { drawHud } from "./hud.ts";
import { context, protect, type OnFailure } from "../hd/view.ts";
import { loadPlayer } from "./painted-player.ts";
import { loadTroops } from "./painted-troops.ts";
import { loadProps } from "./painted-props.ts";
import { originalView } from "../hd/original.ts";
import type { drawActor } from "./actors.ts";
import { loadStory } from "./story.ts";
import { loadTerrain } from "./terrain.ts";

export async function loadArt(ctx: CanvasRenderingContext2D) {
  const [player, troops, props] = await Promise.all([loadPlayer(), loadTroops(), loadProps()]);
  return (actor: Parameters<typeof drawActor>[1], x: number, y: number) =>
    player(ctx, actor, x, y) || troops(ctx, actor, x, y) || props(ctx, actor, x, y);
}

/** 二代的可玩区只有 172 行，底部 32 行在战斗面板和任务对话之间切换。 */
export async function createView(canvas: HTMLCanvasElement, onFailure: OnFailure): Promise<WorldView> {
  const ctx = context(canvas);
  const [drawTerrain, story, paint] = await Promise.all([loadTerrain(), loadStory(), loadArt(ctx)]);
  const original = originalView(ctx, onFailure, 2, undefined, story.art);
  let scene: number | "briefing" | undefined;
  const transition = () => scene === LevelSubState.TransitionOut || scene === LevelSubState.TransitionIn;
  function finishTerrain() {
    if (transition()) {
      // 原包 fillBlackBand 在这两个状态填满 0–171 行。直接填黑，避免把原头像留在高清头像背后。
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 176, 172);
    } else {
      ctx.restore();
    }
  }
  const renderer: WorldView = {
    story: {
      ...original.layer,
      clipped(clip, paint) {
        if (scene !== "briefing") return original.layer.clipped(clip, paint);
        // 简报展开时原包还会调用一次 renderHud。跳过面板和越出面板的第 14 格头像，
        // 让简报边框、文字和路线图照常绘制。全屏裁剪的闪烁选框也统一交给 present。
        if (clip.y >= 172 || (clip.x === 12 && clip.y === 164 && clip.w === 21 && clip.h === 31)) return;
        original.layer.clipped({ ...clip, h: Math.min(clip.h, 172 - clip.y) }, paint);
      },
    },
    illustration(spriteDef, x, y, actionCode, frameIndex) {
      return paint({ typeId: 0, spriteDef, actionCode, frameIndex, palette: 0 }, x, y);
    },
    backdrop(source) {
      if (scene === undefined) original.frame(source, 0, 0, 176, 172);
      else finishTerrain();
      scene = "briefing";
    },
    dialogue() {
      if (scene === undefined) return;
      ctx.restore();
      scene = undefined;
      return original.layer;
    },
    terrain(game, map) {
      // tick 可提前切到结算状态，这一帧仍会进入 scene.render 并画完最后一次场景和底栏。
      scene = game.scene.subState;
      if (transition()) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 176, 172);
      ctx.clip();
      drawTerrain(ctx, map);
      return original.layer;
    },
    actor: paint,
    present(game, source) {
      if (scene === undefined) return;
      if (scene !== "briefing") finishTerrain();
      const state = scene;
      scene = undefined;
      // 剧情切入沿用上帧底部的对话或面板。
      if (state === LevelSubState.BossScript) return;
      drawHud(ctx, game, source, story.plate);
    },
  };
  const isolate = protect(onFailure);
  return {
    story: renderer.story, illustration: isolate(renderer.illustration),
    backdrop: isolate(renderer.backdrop), dialogue: isolate(renderer.dialogue),
    terrain: isolate(renderer.terrain), actor: isolate(renderer.actor), present: isolate(renderer.present),
  };
}
