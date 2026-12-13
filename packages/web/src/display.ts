import type { Canvas } from "@red-devil/j2me-shim";
import { GameState } from "../../game1/src/constants.ts";
import { UiState } from "../../game2/src/constants.ts";
import type { OnFailure } from "./hd/view.ts";

type Mode = "classic" | "hd" | "compare";
type Session = Canvas & { levelIndex: number } & (
  { state: number; frameCounter: number } | { uiState: number; globalFrame: number }
);

function setMode(url: URL, mode: Mode) {
  url.searchParams.delete("hd");
  url.searchParams.delete("compare");
  if (mode !== "classic") url.searchParams.set(mode, "1");
  return url.href;
}

// 游戏的绘制计数在 paint 入口就递增，回放和反馈图以第一帧 F0 起算。
function frameInfo(game: Session, id: 1 | 2) {
  const inLevel = "state" in game
    ? [GameState.Playing, GameState.Paused, GameState.MissionBriefing, GameState.LevelScroll,
       GameState.LevelEnter, GameState.GoalCutscene, GameState.CaptureCutscene,
       GameState.MissionComplete, GameState.MissionFailed].includes(game.state)
    : [UiState.InGame, UiState.MissionBrief, UiState.LevelClear, UiState.LevelFailed].includes(game.uiState);
  const level = inLevel ? game.levelIndex + 1 : undefined;
  const frame = ("state" in game ? game.frameCounter : game.globalFrame) - 1;
  return {
    frame,
    label: (id === 1 ? "一代" : "二代") + (level ? " · 第 " + level + " 关" : "") + " · F" + frame,
    name: "game" + id + (level ? "-level" + level : "") + "-F" + frame + "-compare.png",
  };
}

/** 在同一次事件内复制已完成的两屏，保存时不触发新的游戏帧。 */
function savePair(classic: HTMLCanvasElement, hd: HTMLCanvasElement, info: ReturnType<typeof frameInfo>) {
  const pair = document.createElement("canvas");
  const x = hd.width + 16;
  const top = 52;
  pair.width = x + hd.width;
  pair.height = top + hd.height;
  const ctx = pair.getContext("2d")!;
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, pair.width, pair.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(classic, 0, top, hd.width, hd.height);
  ctx.drawImage(hd, x, top);
  ctx.font = "bold 21px sans-serif";
  ctx.fillStyle = "#ddd";
  ctx.fillText("经典画面", 12, 34);
  ctx.fillStyle = "#ffda87";
  ctx.fillText("高清画面", x + 12, 34);
  ctx.font = "20px monospace";
  ctx.fillStyle = "#ddd";
  ctx.textAlign = "right";
  ctx.fillText(info.label, pair.width - 12, 34);
  const link = document.createElement("a");
  link.download = info.name;
  link.href = pair.toDataURL();
  link.click();
}

export async function prepareDisplay<View>(classic: HTMLCanvasElement, id: 1 | 2, scale: number, loadView: () => Promise<{
  createView(canvas: HTMLCanvasElement, onFailure: OnFailure): Promise<View>;
}>) {
  const app = document.querySelector<HTMLElement>("#app")!;
  const hd = document.querySelector<HTMLCanvasElement>("#hd-screen")!;
  const options = document.querySelector<HTMLElement>("#hd-options")!;
  const toggle = document.querySelector<HTMLButtonElement>("#hd-toggle")!;
  const compare = document.querySelector<HTMLButtonElement>("#compare-toggle")!;
  const freeze = document.querySelector<HTMLButtonElement>("#freeze")!;
  const save = document.querySelector<HTMLButtonElement>("#save-pair")!;
  const status = document.querySelector<HTMLElement>("#hd-status")!;
  const height = classic.height / scale;
  hd.height = height * 4;
  document.querySelector("#classic-size")!.textContent = "176 × " + height;
  document.querySelector("#hd-size")!.textContent = hd.width + " × " + hd.height;

  const params = new URLSearchParams(location.search);
  let single: "classic" | "hd" = params.get("hd") === "1" ? "hd" : "classic";
  const requested = params.get("compare") === "1" ? "compare" : single;
  let view: View | undefined;
  let fallback: () => void;

  async function load() {
    toggle.disabled = compare.disabled = true;
    status.textContent = "正在载入高清画面…";
    try {
      const { createView } = await loadView();
      view = await createView(hd, error => {
        console.warn("高清绘制中断，恢复经典画面", error);
        view = undefined;
        fallback();
      });
    } catch (error) {
      console.warn("高清资源未就绪", error);
    } finally {
      toggle.disabled = compare.disabled = false;
    }
  }
  if (requested !== "classic") await load();
  return (game: Session & { worldView?: View }) => {
    let comparing = false;
    const live = "两屏同步 · 原地图布局，高清重绘";
    function setFrozen(value: boolean) {
      if (value && frameInfo(game, id).frame < 0) return;
      game.setFrameFrozen(value);
      freeze.setAttribute("aria-pressed", String(value));
      freeze.querySelector("span")!.textContent = value ? "继续" : "定格";
      status.textContent = value ? "已定格 · " + frameInfo(game, id).label : live;
    }

    function activate(mode: Mode, failed = mode !== "classic" && !view) {
      if (failed) mode = "classic";
      const active = mode !== "classic";
      if (active && !game.worldView) {
        // 首次启用时等下一次正常重绘更新高清。两屏已就绪时必须保留当前帧。
        const ctx = hd.getContext("2d")!;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(classic, 0, 0, 176, height);
      }
      game.worldView = active ? view : undefined;
      comparing = mode === "compare";
      if (mode !== "compare") {
        single = mode;
        if (game.frameFrozen) setFrozen(false);
      }
      app.classList.toggle("comparing", comparing);
      hd.hidden = !active;
      classic.hidden = mode === "hd";
      toggle.setAttribute("aria-pressed", String(active));
      compare.setAttribute("aria-pressed", String(comparing));
      // 从哪一档进来，按原对比按钮即可退回。两枚按钮的顺序始终与左右画面一致。
      const modes = document.querySelector("#modes")!;
      if (comparing) {
        const [left, right] = single === "classic" ? [compare, toggle] : [toggle, compare];
        left.textContent = "只看经典";
        right.textContent = "只看高清";
        modes.prepend(left);
        status.textContent = live;
      } else {
        modes.prepend(toggle);
        toggle.textContent = active ? "切回经典画面" : "开启高清画面";
        compare.textContent = "左右对比";
        const label = id === 1 ? "一代全 8 关" : "二代全 7 关";
        status.textContent = active ? "高清画面 · 含开场与过场" : label + " · 可随时切换";
        if (failed) status.textContent = "高清暂不可用，已保留经典画面。可重试。";
      }
      const href = setMode(new URL(location.href), mode);
      if (href !== location.href) history.replaceState(history.state, "", href);
      document.querySelectorAll<HTMLAnchorElement>(".hint a").forEach(link => {
        const target = new URL(link.href);
        if (target.searchParams.get("game") === String(id)) link.setAttribute("aria-current", "page");
        link.href = setMode(target, mode);
      });
    }
    async function choose(mode: Mode) {
      if (mode !== "classic" && !view) await load();
      activate(mode);
    }
    // 按钮聚焦时的回车和空格只操作按钮，避免同时触发游戏内的确认。
    for (const button of [toggle, compare, freeze, save]) {
      const confirm = (event: KeyboardEvent) => {
        if (event.code !== "Space" && event.code !== "Enter") return;
        event.stopPropagation();
        event.preventDefault();
        if (event.type === "keyup") button.click();
      };
      button.addEventListener("keydown", confirm);
      button.addEventListener("keyup", confirm);
      button.addEventListener("click", () => button.blur());
    }
    toggle.onclick = () => choose(single === "hd" ? "classic" : "hd");
    compare.onclick = () => choose(comparing ? single : "compare");
    freeze.onclick = () => setFrozen(!game.frameFrozen);
    window.addEventListener("keydown", event => {
      if (!comparing || event.code !== "KeyF" || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      event.preventDefault();
      setFrozen(!game.frameFrozen);
    });
    save.onclick = () => {
      const info = frameInfo(game, id);
      if (info.frame >= 0) savePair(classic, hd, info);
    };
    options.hidden = false;
    fallback = () => activate("classic", true);
    activate(requested);
  };
}
