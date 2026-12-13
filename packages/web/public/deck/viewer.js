import { drawScene } from "./stage.js";

const byId = id => document.getElementById(id);
const status = byId("status");
const scrub = byId("scrub");
const play = byId("play");

async function loadImage(name) {
  const img = new Image();
  img.src = "./" + name + ".png";
  await img.decode();
  return [name, img];
}

async function boot() {
  const [trace, assets] = await Promise.all([
    fetch("./trace.json").then(response => response.json()),
    Promise.all(["classic", "cast", "turns", "harbor"].map(loadImage)),
  ]);
  const images = Object.fromEntries(assets);
  const { frames, frameMs, width, height, columns } = trace;
  const classic = byId("classic").getContext("2d");
  const hd = byId("hd").getContext("2d");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const first = frames[0].frame;
  let current = 0, rate = 1, timer = null;

  function draw(index) {
    current = (index + frames.length) % frames.length;
    const data = frames[current];
    classic.drawImage(images.classic, current % columns * width, Math.floor(current / columns) * height,
      width, height, 0, 0, width, height);
    drawScene(hd, images, data);
    scrub.value = data.frame;
    byId("frame").textContent = "F" + data.frame;
  }
  function setPlaying(on) {
    clearInterval(timer);
    timer = on ? setInterval(() => draw(current + 1), frameMs / rate) : null;
    play.classList.toggle("playing", on);
    play.setAttribute("aria-label", on ? "暂停" : "播放");
  }
  function seek(index) {
    setPlaying(false);
    draw(index);
  }
  function choices(group, select) {
    const buttons = document.querySelectorAll("[data-" + group + "]");
    for (const button of buttons) {
      button.onclick = () => {
        for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
        select(button.dataset[group]);
      };
    }
  }
  choices("view", view => { byId("screens").dataset.view = view; });
  choices("rate", value => {
    rate = Number(value);
    if (timer !== null) setPlaying(true);
  });
  play.onclick = () => setPlaying(timer === null);
  byId("next").onclick = () => seek(current + 1);
  byId("prev").onclick = () => seek(current - 1);
  scrub.onpointerdown = () => setPlaying(false);
  scrub.oninput = () => seek(scrub.valueAsNumber - first);
  window.addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === "Space" && !e.target.matches("button, a")) {
      e.preventDefault();
      if (!e.repeat) play.click();
    } else if (e.code === "ArrowRight" || e.code === "ArrowLeft") {
      e.preventDefault();
      seek(current + (e.code === "ArrowRight" ? 1 : -1));
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) setPlaying(false);
  });
  motion.addEventListener("change", () => { if (motion.matches) setPlaying(false); });
  draw(motion.matches ? 562 - first : 0);
  status.hidden = true;
  byId("player").disabled = false;
  setPlaying(!motion.matches && !document.hidden);
}

boot().catch(error => {
  status.hidden = false;
  status.textContent = "样片载入失败，请刷新重试。";
  console.error(error);
});
