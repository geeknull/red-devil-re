// 仅由测试构建载入。记录真实 Canvas 收到的回调与上屏次数，输入全部来自浏览器。
import { GameScreen } from "../../../game1/src/GameScreen.ts";
import { GameCanvas } from "../../../game2/src/GameCanvas.ts";
import { GameMIDlet as Game2MIDlet } from "../../../game2/src/GameMIDlet.ts";
import { PlayerActor as Game2Player } from "../../../game2/src/PlayerActor.ts";

function observe() {
  const game = [GameScreen.instance, GameCanvas.instance].find(Boolean)!;
  const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
  const ctx = canvas.getContext("2d")!;
  let frames = 0;
  const draw = ctx.drawImage;
  ctx.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
    Reflect.apply(draw, this, args);
    frames++;
  };
  const events: string[] = [];
  for (const method of ["keyPressed", "keyRepeated", "keyReleased"] as const) {
    const original = game[method].bind(game);
    game[method] = code => {
      events.push(`${method}(${code})`);
      original(code);
    };
  }
  return () => ({
    frames, events: events.splice(0),
    state: game instanceof GameScreen ? game.state : game.uiState,
    input: game instanceof GameScreen ? game.heldKeyAction : game.inputAction,
    menu: game.menuSelection, level: game.levelIndex,
    record: Array.from(game instanceof GameScreen ? GameScreen.saveData : Game2MIDlet.saveRecord).join(","),
    reserve: game instanceof GameCanvas ? Game2Player.ammoReserve[1] : undefined,
    ammo: game instanceof GameScreen ? game.player.magazineAmmo : Game2Player.ammoCurrent[0],
    x: game.player.posX / 1024, y: game.player.posY / 1024,
  });
}

declare global {
  interface Window {
    observeControls: typeof observe;
    controls: ReturnType<typeof observe>;
  }
}
window.observeControls = observe;
