import type { WorldView } from "../../../game2/src/GameCanvas.ts";
import { LevelSubState, UiState } from "../../../game2/src/constants.ts";
import { PlayerActor } from "../../../game2/src/PlayerActor.ts";
import { context, load, loadCast, protect, type OnFailure } from "../hd/view.ts";
import { drawActor } from "./actors.ts";
import { drawProp } from "./props.ts";
import { originalView } from "../hd/original.ts";
import { drawVehicle } from "./vehicle.ts";
import { drawTerrain } from "./terrain.ts";

/** 二代的可玩区只有 172 行，底部 32 行在战斗面板和任务对话之间切换。 */
export async function createView(canvas: HTMLCanvasElement, onFailure: OnFailure): Promise<WorldView> {
  const panel = import.meta.env.BASE_URL + "deck/panel.js?v=2";
  const [navy, people, { drawPanel }] = await Promise.all([
    load("game2-hd/navy.webp"), loadCast(), import(/* @vite-ignore */ panel),
  ]);
  const art = { navy, ...people };
  const ctx = context(canvas);
  const original = originalView(ctx, onFailure);
  let scene: number | undefined;
  const renderer: WorldView = {
    story: original.layer,
    illustration(spriteDef, x, y, actionCode, frameIndex) {
      return drawActor(ctx, { typeId: 0, spriteDef, actionCode, frameIndex, palette: 0 }, x, y, art);
    },
    backdrop(source) {
      // 简报展开前也能看到甲板。先结束游戏区裁剪，供后续对白和边框覆盖。
      if (scene === undefined) return original.frame(source);
      ctx.restore();
      scene = undefined;
      original.frame(source, 0, 172, 176, 32);
    },
    dialogue() {
      if (scene === undefined) return;
      ctx.restore();
      scene = undefined;
      return original.layer;
    },
    terrain(game, map) {
      if (game.uiState !== UiState.InGame && game.uiState !== UiState.MissionBrief) return;
      scene = game.scene.subState;
      if (scene === LevelSubState.TransitionOut || scene === LevelSubState.TransitionIn) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 176, 172);
      ctx.clip();
      drawTerrain(ctx, map);
      return original.layer;
    },
    actor(actor, x, y) {
      return drawActor(ctx, actor, x, y, art) || drawProp(ctx, actor, x, y) || drawVehicle(ctx, actor, x, y);
    },
    present(game, source) {
      if (scene === undefined) return;
      const state = scene;
      scene = undefined;
      if (state === LevelSubState.TransitionOut || state === LevelSubState.TransitionIn) {
        original.frame(source);
        return;
      }
      ctx.restore();
      if (state === LevelSubState.BossScript) {
        original.frame(source, 0, 170, 176, 34);
        return;
      }
      const weapon = game.player.currentWeaponIndex;
      ctx.save();
      ctx.resetTransform();
      ctx.imageSmoothingEnabled = true;
      drawPanel(ctx, people.cast, {
        weapon, health: game.player.health, hudFlash: game.globalFrame % 4 > 1,
        magazineAmmo: Math.max(0, PlayerActor.ammoCurrent[weapon]),
        reserve: Math.max(0, PlayerActor.ammoReserve[weapon]),
        grenadeCount: PlayerActor.ammoCurrent[2],
      });
      ctx.restore();
    },
  };
  const isolate = protect(onFailure);
  return {
    story: renderer.story, illustration: isolate(renderer.illustration),
    backdrop: isolate(renderer.backdrop), dialogue: isolate(renderer.dialogue),
    terrain: isolate(renderer.terrain), actor: isolate(renderer.actor), present: isolate(renderer.present),
  };
}
