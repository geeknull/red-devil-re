import type { WorldView } from "../../../game2/src/GameCanvas.ts";
import { LevelSubState, UiState } from "../../../game2/src/constants.ts";
import { PlayerActor } from "../../../game2/src/PlayerActor.ts";
import { context, load, loadCast, protect, type OnFailure } from "../hd/view.ts";
import { drawActor } from "./actors.ts";
import { drawProp } from "./props.ts";
import { drawTerrain } from "./terrain.ts";
import { drawVehicle } from "./vehicle.ts";

/** 二代的可玩区只有 172 行，底部 32 行在战斗面板和任务对话之间切换。 */
export async function createView(canvas: HTMLCanvasElement, onFailure: OnFailure): Promise<WorldView> {
  const panel = import.meta.env.BASE_URL + "deck/panel.js?v=2";
  const [sea, cabin, harbor, navy, people, { drawPanel }] = await Promise.all([
    load("game2-hd/sea.webp"), load("game2-hd/cabin.webp"), load("deck/harbor.png"),
    load("game2-hd/navy.webp"), loadCast(), import(/* @vite-ignore */ panel),
  ]);
  const art = { sea, cabin, harbor, navy, ...people };
  const ctx = context(canvas);
  let scene: number | undefined;
  const renderer: WorldView = {
    terrain(game, map, source) {
      // 简报会先画地图再盖上全文，切场时有原作黑幕，两者都沿用完整原屏。
      if (game.uiState !== UiState.InGame) return;
      const state = game.scene.subState;
      if (state === LevelSubState.TransitionOut || state === LevelSubState.TransitionIn) return;
      scene = state;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 176, 172);
      ctx.clip();
      drawTerrain(ctx, map, source, art);
      return ctx;
    },
    actor(actor, x, y) {
      return drawActor(ctx, actor, x, y, art) || drawProp(ctx, actor, x, y, sea) || drawVehicle(ctx, actor, x, y);
    },
    present(game, source) {
      if (scene === undefined) {
        ctx.drawImage(source, 0, 0);
        return;
      }
      ctx.restore();
      const state = scene;
      scene = undefined;
      if (state === LevelSubState.MissionDialog || state === LevelSubState.BossScript) {
        // 原作逐字推进对话。直接保留文本、头像与页码，避免第二次排字推进剧情。
        ctx.drawImage(source, 0, 170, 176, 34, 0, 170, 176, 34);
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
  return { terrain: isolate(renderer.terrain), actor: isolate(renderer.actor), present: isolate(renderer.present) };
}
