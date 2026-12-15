import { Tailor } from "../hd/uniform.ts";

type Ctx = CanvasRenderingContext2D;

// 原版 33、34 号片含手指。先画手心，压入道具，再盖上弯曲的指节。
// 敌人袖口在另一侧，沿腕心镜像。飞出去的四帧只画道具。
export function held(c: Ctx, x: number, y: number, up: boolean, enemy = false, size = 1) {
  c.save();
  c.translate(x, y);
  c.scale(enemy ? -size : size, up ? size : -size);
  c.rotate(-.19);
  const p = new Tailor(c, 0);
  p.shape("M-.42 3.2Q-3.6 2.8-2.8 .2L-1-1.7Q2-2.1 3.1-.2L3.2 2.2",
    p.wash(-1, 3.4, "#73361d", "#efa45d", "#bd602e", "#652810"), .48);
  p.shape("M-.49 2.56L2.7 1.3 3.25 3.2 1 3.65Z", p.wash(1.4, 3.6, "#6c2e15", "#c2703b", "#ec985205"), 0);
  shell(c, enemy);
  // 指腹在画面前方留出明暗交界，低姿时反向取光。
  const skin = ["#ffdfa0", "#ec9856", "#b75623", "#6a2b15"];
  if (!up) skin.reverse();
  for (const [x, y, angle] of [[-1.78, .97, -.55], [-.73, 1.26, -.28], [.38, 1.53, -.11]]) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    p.shape("M-.58 .56L-.58-.35Q-.5-1.15 .2-.96Q.66-.91 .58-.12L.5 .74Q.07 1.33-.58 .56Z",
      p.wash(-1, 1, ...skin), .24);
    p.line("M-.28-.31L-.17-.57 .09-.58", "#ffdd9b", .2);
    c.restore();
  }
  p.shape("M2.37 2.3Q1.26 2.2 1.43 1L1.73 .11Q1.84-1.2 2.65-1.18Q3.66-.98 3.42 .51L3.12 1.68",
    p.wash(-1.16, 2.1, ...skin), .3);
  p.line("M2.42 .03L2.63-.55 2.95-.51", "#ffe0a7", .29);
  c.restore();
}

function shell(c: Ctx, enemy: boolean) {
  const p = new Tailor(c, 0);
  // 原作主角为青绿加一点红，敌人和飞行中的图是冷灰蓝。
  const body = "M-2.73-.95Q-2.15-2.85-.12-2.78Q2.76-2.52 2.77-.31Q2.81 2.29 .2 2.49Q-2.56 2.4-2.92 .54Z";
  const light = c.createRadialGradient(-1.18, -1.86, .25, -.16, -.96, 3.3);
  const palette = enemy ? ["#d1eafd", "#7ea6b7", "#3e6073", "#233342", "#12222c"] :
    ["#e1f3d1", "#839f84", "#526f5b", "#344934", "#142322"];
  palette.forEach((color, i) => light.addColorStop(i / 4, color));
  p.shape("M-2.1-1.88L-3.07-2.36-3.86-1.28-2.62-.27Z", p.wash(-2.4, -.3, "#cfdddd", "#405158", "#0d171d"), .45);
  p.shape(body, light, .48);
  p.line("M-2.61-.87Q-.74-1.53 2.31-.58M-2.61 .57Q-.44-.07 2.38 .83M-.2-2.58Q-1.54-.43-1.15 1.84M1.23-2.12Q.42-.3 .61 1.96", "#08191dc9", .3);
  p.line("M-2.11-.61L-1.5-.71M-.79-.81L.37-.7M1.25-.58L1.92-.43M-.35-2.24L-1.36-2.06", "#e2fcf4ad", .23);
  p.line("M1.61 1.64Q2.38 1.21 2.42 .1", "#a3b6a99e", .18);
  if (!enemy) {
    p.line("M-3.88-1.3L-3.27-2.22", "#ff1834", .82);
    p.line("M-3.78-1.45L-3.66-1.66", "#ffe98b", .33);
  }
}

export function airborne(c: Ctx, angle: number) {
  c.save();
  c.rotate(angle);
  c.scale(1.3, 1.3);
  shell(c, true);
  c.restore();
}
