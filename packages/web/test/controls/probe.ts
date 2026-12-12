// 仅由测试构建载入。记录真实 Canvas 收到的回调与上屏次数，输入全部来自浏览器。
import { GameScreen } from "../../../game1/src/GameScreen.ts";
import { GameCanvas } from "../../../game2/src/GameCanvas.ts";
import { GameMIDlet as Game2MIDlet } from "../../../game2/src/GameMIDlet.ts";
import { PlayerActor as Game2Player } from "../../../game2/src/PlayerActor.ts";

// 原生整屏对照只跑 1 倍。这里检查正式网页的最后一次上屏，连同四边和透明度逐像素比较。
function checkClassicScreen(source: unknown, screen: HTMLCanvasElement, height: number) {
  const width = 176;
  if (!(source instanceof HTMLCanvasElement) || source.width !== width || source.height !== height) {
    throw new Error(`期望收到 ${width}×${height} 原生画面`);
  }
  if (screen.width !== width * 3 || screen.height !== height * 3) {
    throw new Error(`经典画布应为 ${width * 3}×${height * 3}，实际 ${screen.width}×${screen.height}`);
  }
  const pixels = (c: HTMLCanvasElement) =>
    new Uint32Array(c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data.buffer);
  const original = pixels(source);
  const visible = pixels(screen);
  for (let y = 0; y < screen.height; y++) {
    for (let x = 0; x < screen.width; x++) {
      const sx = Math.floor(x / 3), sy = Math.floor(y / 3);
      if (visible[y * screen.width + x] !== original[sy * width + sx]) {
        throw new Error(`原生像素 (${sx},${sy}) 放大后在 (${x},${y}) 颜色或透明度有差异`);
      }
    }
  }
}

function observe() {
  const game = [GameScreen.instance, GameCanvas.instance].find(Boolean)!;
  const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
  const ctx = canvas.getContext("2d")!;
  let frames = 0;
  let source: unknown;
  const draw = ctx.drawImage;
  ctx.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
    Reflect.apply(draw, this, args);
    source = args[0];
    frames++;
  };
  window.checkClassicScreen = () => checkClassicScreen(source, canvas, game instanceof GameScreen ? 208 : 204);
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
    checkClassicScreen: () => void;
  }
}
window.observeControls = observe;
