// 只由测试页加载。使用正式入口创建的实例，复用按键、状态和经典上屏检查。
import { GameMIDlet as Game1 } from "@red-devil/game1";
import { GameMIDlet as Game2 } from "@red-devil/game2";
import { GameScreen } from "../../../game1/src/GameScreen.ts";
import { GameCanvas } from "../../../game2/src/GameCanvas.ts";
import { UiState } from "../../../game2/src/constants.ts";
import { SEQUENCE_MASK as mask1 } from "../../../game1/src/constants.ts";
import { SEQUENCE_MASK as mask2 } from "../../../game2/src/constants.ts";
import "../controls/probe.ts";
import { checkPanel } from "../game2-hd/panel.ts";
import { checkStory } from "../game1-hd/story.ts";
import type { Scene } from "../pixels/cases.ts";
import type { Script } from "../pixels/fixture.ts";
import { play } from "../pixels/play.ts";
import { contact, troops } from "./contact.ts";
import { switchRecorder } from "./switch-probe.ts";

// 游戏区排除底栏。统计同一格内部的细节，另在角色叠加前核对地图。
function checkDetail(canvas: HTMLCanvasElement, native: CanvasRenderingContext2D, frame: number) {
  const { width, height } = canvas;
  if (width !== 704 || height !== native.canvas.height * 4 || canvas.hidden) throw new Error(`F${frame} 高清画布尺寸或可见性异常`);
  const playHeight = native.canvas.height - 32;
  const pixels = new Uint32Array(canvas.getContext("2d")!.getImageData(0, 0, width, playHeight * 4).data.buffer);
  let detail = 0;
  for (let y = 0; y < playHeight; y++) {
    for (let x = 0; x < 176; x++) {
      const i = 4 * y * width + 4 * x;
      const center = pixels[i + width + 1];
      if (pixels[i] !== center || pixels[i + 3] !== center ||
          pixels[i + 3 * width] !== center || pixels[i + 3 * width + 3] !== center) detail++;
    }
  }
  if (detail < 300) throw new Error(`F${frame} 高清游戏区只有 ${detail} 个像素格含新细节`);
  return pixels;
}

// 按一代半格、二代一格（8×8）比较明暗交界的位置与方向，允许石纹、光照和叶片改变。
// 梯度越强权重越大。新画面多出一条强边或少掉原有的边，两种情况都会降低得分。
function mapEdges(colors: Uint32Array, pixels: Uint32Array, w: number, h: number) {
  const cols = w / 8, rows = Math.ceil(h / 8);
  const low = new Float32Array(cols * rows), high = new Float32Array(low.length);
  const light = (p: number) => ((p & 255) + 2 * (p >>> 8 & 255) + (p >>> 16 & 255)) / 4;
  let textured = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cell = (y >> 3) * cols + (x >> 3);
    const area = 8 * Math.min(8, h - (y & ~7)); // 二代最后一排只有四行。
    low[cell] += light(colors[y * w + x]) / area;
    const p = 4 * y * (4 * w) + 4 * x;
    for (let j = p; j < p + 16 * w; j += w * 4) {
      for (let i = j; i < j + 4; i++) high[cell] += light(pixels[i]) / (area * 16);
    }
    // 在四个同色像素的中心之间检查新增纹理。最近邻、双线性和仅修轮廓的 refine4x 都会保留纯色。
    const i = y * w + x, c = colors[i];
    if (x + 1 >= w || y + 1 >= h || c !== colors[i + 1] || c !== colors[i + w] || c !== colors[i + w + 1]) continue;
    const top = p + 8 * w + 2, bottom = top + 12 * w;
    if (Math.abs(light(pixels[top]) - light(pixels[bottom + 3])) >= 3 ||
        Math.abs(light(pixels[top + 3]) - light(pixels[bottom])) >= 3) textured++;
  }
  function edges(map: Float32Array) {
    const dx = new Float32Array(map.length), dy = new Float32Array(map.length);
    let energy = 0;
    for (let i = 0; i < map.length; i++) {
      if (i % cols) dx[i] = map[i] - map[i - 1];
      if (i >= cols) dy[i] = map[i] - map[i - cols];
      energy += dx[i] ** 2 + dy[i] ** 2;
    }
    return { dx, dy, energy };
  }
  const a = edges(low), b = edges(high);
  function score(x: number, y: number) {
    let dot = 0;
    for (let j = Math.max(0, -y); j < rows - Math.max(0, y); j++) {
      for (let i = Math.max(0, -x); i < cols - Math.max(0, x); i++) {
        const p = j * cols + i, q = p + y * cols + x;
        dot += a.dx[p] * b.dx[q] + a.dy[p] * b.dy[q];
      }
    }
    return dot / Math.sqrt(a.energy * b.energy);
  }
  // 甲板和砖墙有长水平边，即使整幅横移一个瓦片也可能得高分。另查错位后能否显著改善。
  const alignment = score(0, 0);
  let best = alignment + 0.05, offset = "";
  for (const n of [-2, -1, 1, 2]) {
    const x = score(n, 0), y = score(0, n);
    if (Math.max(x, y) <= best) continue;
    best = Math.max(x, y);
    offset = `${x > y ? "横" : "纵"}向偏移 ${8 * n} 像素`;
  }
  return { textured, alignment, offset };
}

// 直接观察正式页面的绘制，避免测试只证明算法可用，却没发现某关仍用了其他底图。
function observeMap(game: GameScreen | GameCanvas, hd: HTMLCanvasElement, frames: number[]) {
  const pending = new Set(frames);
  const failures: string[] = [];
  const ctx = hd.getContext("2d")!;
  // 在角色、雨线、云和海鸥叠加之前，相同世界位置的底图应在卷屏前后逐像素一致。
  const [from, to] = "state" in game ? [254, 261] : [562, 566];
  let last: { x: number; y: number; pixels: Uint32Array } | undefined;
  function check(source: HTMLCanvasElement, frame: number, x: number, y: number) {
    if (!pending.has(frame)) return;
    const w = source.width, h = source.height - 32;
    const colors = new Uint32Array(source.getContext("2d")!.getImageData(0, 0, w, h).data.buffer);
    const pixels = new Uint32Array(ctx.getImageData(0, 0, hd.width, h * 4).data.buffer);
    const { alignment, textured, offset } = mapEdges(colors, pixels, w, h);
    const fail = (reason: string) => failures.push(`第${game.levelIndex + 1}关 F${frame} ${reason}`);
    if (frame === from) last = { x, y, pixels };
    if (frame === to && last) {
      const dx = (x - last.x) * 4, dy = (y - last.y) * 4;
      if ((!dx && !dy) || Math.abs(dx) >= hd.width || Math.abs(dy) >= h * 4) fail("卷屏未产生有效对照区域");
      let changed = 0;
      for (let j = Math.max(0, -dy); j < h * 4 - Math.max(dy, 0); j++) {
        for (let i = Math.max(0, -dx); i < hd.width - Math.max(dx, 0); i++) {
          if (pixels[j * hd.width + i] !== last.pixels[(j + dy) * hd.width + i + dx]) changed++;
        }
      }
      if (changed) fail(`F${from} 至 F${to} 卷屏后有 ${changed} 个高清背景像素变化`);
      last = undefined;
    }
    if (offset || !(alignment >= 0.55)) fail(`地图明暗边缘错位，${offset || "整体布局异常"}，相似度 ${alignment.toFixed(3)}`);
    if (textured < 100) fail(`仅 ${textured} 处原图纯色区含新纹理，疑似只做放大或轮廓修饰`);

    // 独立检查容易被大面积背景掩盖的地标。比较同一窗口里的有效面积，允许重绘轮廓。
    function spot(name: string, x: number, y: number, width: number, height: number,
      test: (r: number, g: number, b: number) => boolean, min = 0.25) {
      function area(data: Uint32Array, scale: number) {
        let hits = 0;
        for (let j = y * scale; j < (y + height) * scale; j++) {
          for (let i = x * scale; i < (x + width) * scale; i++) {
            const c = data[j * w * scale + i];
            if (test(c & 255, c >>> 8 & 255, c >>> 16 & 255)) hits++;
          }
        }
        return hits / (scale * scale);
      }
      const before = area(colors, 1), after = area(pixels, 4);
      if (!before || after < before * min || after > before * 4) {
        fail(`${name} (${x},${y}) 面积异常，原作 ${before}，高清 ${after.toFixed(1)}`);
      }
    }
    if ("state" in game) {
      const green = (r: number, g: number, b: number) => g > Math.max(r, b) + 35;
      if (frame === 201) {
        spot("树冠", 52, 64, 32, 16, green);
        spot("右枝", 84, 64, 16, 16, green);
        spot("树干", 66, 80, 16, 14, (r, g, b) => r > b + 20 && g > b);
      }
      if (frame === 254) for (const y of [80, 96, 112, 128]) {
        spot("藤梯", 150, y, 16, 16, (r, g, b) => g > b + 35 && g > 0.9 * r);
      }
      if (frame === 308) spot("树冠", 110, 4, 32, 26, green);
      if (frame === 369) spot("洞顶植被", 72, 24, 40, 32, green);
      if (frame === 254 || frame === 369 || frame === 379 || frame === 395) {
        const x = (frame === 395 ? 144 : 320) - (game.cameraX >> 10);
        const y = (frame === 395 ? 320 : 192) - (game.cameraY >> 10);
        spot("洞口暗部", x - 16, y - 48, 32, 32, (r, g, b) => Math.max(r, g, b) < 48, 0.85);
        if (y < h) spot("洞口平台", x - 16, y, 32, 12, (r, g, b) => r + g + b > 180);
      }
    } else {
      const red = (r: number, g: number, b: number) => r > Math.max(g, b) + 35;
      if (frame === 1090) spot("舱壁红标", 27, 9, 16, 10, red);
      if (frame === 2840) spot("舱壁红标", 51, 60, 16, 10, red);
      if (frame === 4530) for (const x of [0, 30]) spot("并排红标", x, 73, 16, 10, red);
    }
    pending.delete(frame);
  }
  if ("state" in game) {
    const view = game.worldView!, draw = view.terrain;
    view.terrain = (screen, src) => {
      draw(screen, src);
      check(src, screen.frameCounter - 1, screen.tileMap["viewportOriginX"], screen.tileMap["viewportOriginY"]);
    };
  } else {
    const view = game.worldView!, draw = view.terrain;
    view.terrain = (canvas, map, src) => {
      const layer = draw(canvas, map, src);
      if (layer) check(src, canvas.globalFrame - 1, map.cameraX, map.cameraY);
      return layer;
    };
  }
  return () => {
    // 在绘制结束后统一报告，避免原版 paint 的异常处理吞掉检查结果。
    if (pending.size) failures.push("未采样的高清地图帧 " + [...pending].join(", "));
    if (failures.length) throw new Error(failures.join("\n"));
  };
}

// 系统字形依赖设备，核对两边实际排出的字符、字距、坐标和缩放倍率。
function observeText(ctx: CanvasRenderingContext2D, scale: number) {
  const text = ctx.fillText;
  const chars: string[] = [];
  ctx.fillText = function (str, x, y) {
    const m = ctx.getTransform();
    chars.push(`${str} ${x},${y} ${m.a / scale},${m.d / scale}`);
    text.call(ctx, str, x, y);
  };
  return () => chars.splice(0).join("|");
}

// 画廊能发现漏图，实战还要确认渲染器确实接管了每次绘制。只观察游戏已有的调用。
function observeHero(game: GameScreen | GameCanvas, onPose?: (frame: number, pose: number, left: boolean) => void) {
  const poses = new Set<number>();
  const actors: Record<number, number> = {}, illustrations: Record<number, number> = {};
  const misses = new Map<string, { first: number; count: number }>();
  function miss(label: string, frame: number) {
    const stats = misses.get(label) ?? { first: frame, count: 0 };
    stats.count++;
    misses.set(label, stats);
  }
  let calls = 0, briefings = 0, fallback = 0;
  if ("state" in game) {
    // 一代场景和实战各有独立入口。实战返回画布时由原包继续画部件，过场则以 true 表示已接管。
    const view = game.worldView!, draw = view.actor, illustrate = view.illustration;
    view.illustration = (id, ...args) => {
      const replaced = illustrate(id, ...args);
      illustrations[id] = (illustrations[id] ?? 0) + 1;
      if (!replaced) miss(`过场类型 ${id}`, game.frameCounter - 1);
      return replaced;
    };
    view.actor = (actor, x, y) => {
      const layer = draw(actor, x, y);
      const id = actor.typeId;
      actors[id] = (actors[id] ?? 0) + 1;
      if (layer) miss(`实战类型 ${id} 方向 ${actor.orientation}°`, game.frameCounter - 1);
      if (actor === game.player) {
        calls++;
        if (layer) fallback++;
        const pose = actor.spriteDef["sequencePoseIndices"][actor.frameIndex & mask1][actor.currentFrame];
        poses.add(pose);
        onPose?.(game.frameCounter - 1, pose, actor.frameIndex < 0);
      }
      return layer;
    };
  } else {
    const view = game.worldView!, draw = view.actor, illustrate = view.illustration;
    view.illustration = (...args) => {
      const replaced = illustrate(...args);
      illustrations[0] = (illustrations[0] ?? 0) + 1;
      if (!replaced) miss("二代结算主角", game.globalFrame - 1);
      return replaced;
    };
    view.actor = (actor, x, y) => {
      const replaced = draw(actor, x, y);
      actors[actor.typeId] = (actors[actor.typeId] ?? 0) + 1;
      if (!replaced) miss(`实战类型 ${actor.typeId}`, game.globalFrame - 1);
      if (actor === game.player) {
        if (game.uiState === UiState.MissionBrief) briefings++;
        else calls++;
        if (!replaced) fallback++;
        poses.add(actor.spriteDef["actionFrameGroups"][actor.actionCode & mask2][actor.frameIndex]);
      }
      return replaced;
    };
  }
  return () => ({ calls, briefings, fallback, groups: poses.size, actors, illustrations, missing: Object.fromEntries(misses) });
}

async function playActions(scene: Scene, script: Script, capture: boolean) {
  const game = GameScreen.instance;
  const classic = game["bufferCtx"]!;
  const hd = document.querySelector<HTMLCanvasElement>("#hd-screen")!;
  const captures: Record<string, string> = {};
  const poses: [number, number, boolean][] = [];
  const hero = observeHero(game, (frame, pose, left) => {
    if (frame >= scene.frames[0]) poses.push([frame, pose, left]);
  });
  Game1.random.setSeed(script.seed);
  const trace = await play(game, scene, script, classic, window.sendFrames, frame => {
    window.checkClassicScreen();
    if (hd.hidden) throw new Error(`F${frame} 高清屏已回退`);
    if (!capture || ![209, 210, 211, 217, 218, 219, 220, 230, 231, 232, 240, 241, 242, 243].includes(frame)) return;
    captures[`F${frame}-classic.png`] = classic.canvas.toDataURL();
    captures[`F${frame}-hd.png`] = hd.toDataURL();
  });
  return { states: trace.states, poses, missing: hero().missing, captures };
}

async function playHD(scene: Scene, script: Script, samples: number[], capture: boolean) {
  const game = scene.game === 1 ? GameScreen.instance : GameCanvas.instance;
  const native = game["bufferCtx"]!;
  const hd = document.querySelector<HTMLCanvasElement>("#hd-screen")!;
  const counter = "state" in game ? game.frameCounter : game.globalFrame;
  const key = scene.game === 1 ? "TGS_CT" : "REDDEVIL2";
  if (counter !== 0 || localStorage.getItem(key) !== null) throw new Error("须从空存档和首帧开始");
  const midlet = scene.game === 1 ? Game1 : Game2;
  midlet.random.setSeed(script.seed);
  const hero = observeHero(game);
  const checkMaps = observeMap(game, hd, [...samples, ...("state" in game ? [201, 254, 261, 369, 379, 395] : [501, 562])]);
  const classicText = observeText(native, 1);
  const hdText = observeText(hd.getContext("2d")!, 4);
  const textFrames = "state" in game
    ? [99, 121, 700, 1768, 2592, 3366, 4146, 4790, 6195, 663, 1731, 2538, 3304, 4099, 4744, 6153, 6980]
    : [99, 114, 673, 6461];
  let levels = 0;
  let first: Uint32Array | undefined;
  const captures: Record<string, string> = {};
  // 时钟在导航前已暂停。每次只触发一次 repaint，直接读取原生缓冲，跳过网页的三倍放大。
  const trace = await play(game, scene, script, native, window.sendFrames, undefined, frame => {
    const original = classicText(), enlarged = hdText();
    if (textFrames.includes(frame) && (!original || enlarged !== original)) {
      throw new Error(`F${frame} 菜单或剧情没有按原排版在四倍画布绘制文字`);
    }
    if (frame === 99 || (scene.game === 1 && frame === 7050)) checkDetail(hd, native, frame);
    if (scene.game === 2) checkPanel(hd, frame);
    else checkStory(hd, frame);
    if (frame === samples[levels] - 5) first = checkDetail(hd, native, frame);
    if (frame === samples[levels]) {
      const controls = window.controls();
      if (controls.level !== levels || controls.state !== 10 || controls.frames !== frame + 1) {
        throw new Error(`F${frame} 未按时进入第${levels + 1}关实战`);
      }
      const pixels = checkDetail(hd, native, frame);
      if (!first || first.every((p, i) => p === pixels[i])) throw new Error(`第${levels + 1}关高清游戏区未更新`);
      window.checkClassicScreen();
      if (capture) {
        const prefix = `game${scene.game}-level${levels + 1}-F${frame}`;
        captures[prefix + "-classic.png"] = native.canvas.toDataURL();
        captures[prefix + "-hd.png"] = hd.toDataURL();
      }
      first = undefined;
      levels++;
    }
  });
  checkMaps();
  return { ...trace, captures, levels, hero: hero() };
}

declare global {
  interface Window {
    startSwitch: typeof startSwitch;
    switchFrame: ReturnType<typeof switchRecorder>;
    contact: typeof contact;
    troops: typeof troops;
    playHD: typeof playHD;
    playActions: typeof playActions;
    gameTime: () => number;
    sendFrames: (batch: string[]) => Promise<void>;
  }
}
function startSwitch() {
  const game = GameScreen.instance ?? GameCanvas.instance;
  const first = "state" in game;
  (first ? Game1 : Game2).random.setSeed(first ? 12345 : 54321);
  window.switchFrame = switchRecorder(game, observeHero(game));
}
window.startSwitch = startSwitch;
window.playHD = playHD;
window.playActions = playActions;
window.contact = contact;
window.troops = troops;
window.gameTime = () => (GameScreen.instance ?? GameCanvas.instance)["gameTimeMs"]();
