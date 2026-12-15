import { wardrobe, type CellArt, type Tailor } from "../hd/uniform.ts";

// t.bin[5] 共 32 片。机舱与快艇共用前窗，水线、旋翼和排气筒的位移由原动作表逐帧给出。
const ink = "#081421";
const silver = "#d9e6ea";
const light = "#f5ffff";

function metal(p: Tailor, y: number, h: number) {
  return p.wash(y, y + h, "#d3dedf", "#849199", "#596570", "#455363", "#273343", "#142132");
}

function sideLight(p: Tailor, x: number, w: number) {
  const g = p.ctx.createLinearGradient(x, 0, x + w, 0);
  ["#313d48", silver, "#768990", "#414f5b", "#253140"].forEach((color, i) => g.addColorStop(i / 4, color));
  return g;
}

function stud(p: Tailor, x: number, y: number) {
  p.box(x - .6, y - .6, 1.36, 1.42, ink);
  p.box(x - .48, y - .45, .94, .86, silver);
  p.box(x - .48, y - .45, .51, .4, light);
}

// 5、7、10、25 在两套拼帧相邻，保持平接处明暗一致。
function cabin(p: Tailor) {
  p.shape("M.4 15L20.9 .6H38.6V17H.6Z", p.wash(1, 17, "#fff", "#bbced4", "#edf8f4", "#a2adad", "#5a636e"), .84);
  p.shape("M17 7.2L22.3 2.2H36.9V5L30 12.4H22.4Z",
    p.wash(1.8, 12.4, "#f5ffff", "#b1f9ff", "#9fe6ff", "#75c2e4"), .83);
  p.shape("M18 7.3L22.8 2.8H31.5L24.3 7.8 19.6 8.6Z", "#ecffffbd", 0);
  p.line("M27.7 10.5L34 3.7M25 10.5L32.6 2.9", "#dcffffb7", .59);
  p.line("M17.1 7L22.3 2.5H32.2M19.3 9.1L22.4 11.7", light, .7);
  p.shape("M32.9 12.3L37 7.6V12.3Z", metal(p, 8, 5), .62);
  p.line("M1.5 15.1L18.3 3.5M14.6 7L19.3 11M9.2 13.7H38.6", light, .82);
  p.line("M.9 16.7H39M17 7L21.9 12.9H37", "#354452", .62);
  p.box(10, 14.36, 29, 2.64, metal(p, 12, 8));
  stud(p, 12.4, 15.5);
  stud(p, 21, 15.5);
}

function plates(p: Tailor, id: number) {
  if (id === 10) {
    p.box(0, 0, 14, 14, metal(p, 1, 14));
    p.box(0, 0, 14, .94, ink);
    p.box(0, 1, 14, 1.03, light);
    p.box(0, 2.16, 14, 1.28, "#899497");
    p.box(0, 12.7, 14, 1.3, ink);
    p.line("M.3 3.5V10.8H13.7M8.8 3.6V11M0 12H14", "#283440", .64);
    p.line("M.8 4V10M9.35 4V8", "#b7cad4", .36);
    stud(p, 2.1, 5.1);
    stud(p, 10.8, 5.1);
    return;
  }
  const bow = id === 25;
  p.shape(bow ? "M.6 .5H19.9V8.6H7.3Z" : "M.4 .4H25.8V7.5H9L.6 4.6Z", metal(p, -2, 11), .8);
  p.line(bow ? "M1 .6H20" : "M.4 .52H26", "#94a6ae", .96);
  p.line(bow ? "M6.5 .8V7.4H19.8M14 1V7" : "M9 .8V6H25M17.6 1V6", "#223443", .7);
  p.line(bow ? "M2.3 1.6L6.3 6.6M7.1 1.1V5.8" : "M1.1 3.9L8.9 6M9.6 1V4", "#92a2ab", .52);
  stud(p, bow ? 8.4 : 10.8, 2.34);
  stud(p, bow ? 15.7 : 19.3, 2.34);
  if (!bow) {
    p.box(24.4, 2.7, 1.6, 3.6, ink);
    p.box(24.85, 3.3, 1.15, 2.3, p.wash(3.3, 5.6, "#fffa67", "#ff9500"));
  }
}

function body(p: Tailor, id: number) {
  switch (id) {
    case 5: return cabin(p);
    case 7: case 10: case 25: return plates(p, id);
    case 6:
      p.shape("M6.1 .36H17.6V6L16 7.55H11.2L9.3 6V3.9Z", metal(p, 0, 8), .7);
      p.shape("M.42 3.54H14.8V5.8H.42Z", metal(p, 3.6, 2.2), .62);
      p.line("M1 4.1H9.4M11.7 4.4H15.4", silver, .62);
      return;
    case 8:
      p.shape("M.5 .4H26.1L36 7.5 45.7 8.1V15.6H.5Z", metal(p, 0, 16), .77);
      p.shape("M.5 3.6H11.4L13.9 10H3Z", p.wash(4, 11, "#283642", "#879395", "#ebf4f0"), .56);
      p.line("M12 4.1H28.1L36 8.4H45M14.8 6.1H31M23 9.1H42", "#b5c6ce", .48);
      p.line("M16.8 6V12.4H46M23.2 7V13M31.8 9.4V12", "#203143", .66);
      p.line("M0 14H46", "#101a24", 1.38);
      stud(p, 18.4, 7.7);
      stud(p, 25, 10.1);
      stud(p, 33.2, 10.4);
      p.shape("M.6 9.6H17.2V13.6H.7Z", metal(p, 9.6, 4), .85);
      p.box(2, 10.3, 14.9, 2.7, p.wash(10, 13, "#ffc358", "#c43506", "#651d11"));
      p.box(4, 10.3, 9, 2.15, "#28333a");
      p.box(6.3, 10.36, 4.2, 1.33, light);
      return;
    case 9:
      p.shape("M.54 15.36L15.86 .54H21.4L11.2 16.6 14.7 12.5H23L13.1 24.6H8L5.2 22.4H.3Z",
        p.wash(0, 24, "#e2e8ea", "#616e77", "#454f5b", "#687782", "#2c3846"), .8);
      p.line("M1.1 15.76L16.3 1.2H20.4M5.4 19.8L15.1 13.2H21.6", silver, 1.1);
      p.line("M2.7 16L15.6 3.35M.5 17.6H7.3L14.3 12.45M5.4 19L5.4 22.8", "#202b37", .68);
      p.line("M7.4 19.3L15.2 14.1M1.1 18.4H6.2", "#7d8c97", .55);
      return;
    case 11:
      p.shape("M.52 2.16Q1.2 .47 3.8 .45H21.1Q28.3 .84 28.56 6Q28.3 11.3 21.4 11.56H3.9Q.56 11.32 .52 9Z",
        p.wash(.6, 11.3, "#203240", "#c0d2d3", "#8b9897", "#4a545e", "#242f3e", "#0c1620"));
      p.shape("M9.7 .5H16.4Q19.5 6 16.1 11.4H9.7Q13.1 6 9.7 .5Z",
        p.wash(.5, 11.4, "#9f410c", "#ffd54d", "#fc770c", "#9a3d07", "#4c1f07"), .44);
      p.shape("M.64 6Q.74 .66 2.59 .82Q5 1.4 4.64 6T2.34 11Q.76 10.9 .64 6Z", "#0b171c", .53);
      p.line("M3.1 1.22Q6.6 5 3.2 10.54M5.3 4.1H13.1M18.15 4.15H24.5", "#f3ffff", .74);
      p.line("M5.44 5.6H10.4M18.4 5.6H26.6", "#bfcece", .49);
      return;
    case 12:
      p.shape("M.45 2.86L2.15 .38H13.8L15.56 2.86Z", metal(p, 0, 3), .57);
      p.line("M2.65 1.15H12", light, .59);
      return;
    case 13:
      p.shape("M.4 4.99L1.6 .35H4.2L5.6 4.99Z", sideLight(p, 1, 4), .73);
      return;
    case 14:
      p.shape("M.44 10V1.6L1.8 .46H5.4L6.54 1.48V10Z", sideLight(p, .55, 6), .79);
      for (const y of [1.5, 4, 6.7]) {
        p.box(.62, y, 5.82, 1.34, sideLight(p, .55, 5.6));
        p.box(.61, y + .93, 5.76, .47, "#1b2836");
      }
      p.line("M1.7 1H4.65", silver, .45);
      return;
    case 15:
      p.shape("M.45 4L8.47 .42 7 15.53H.42Z", sideLight(p, .5, 6.8), .8);
      p.line("M1 4.2L7.58 1.37M1.1 6.3L7.4 3.58", silver, .65);
      p.line("M1.2 6.8H5.3L4.44 14", "#223544", .74);
      stud(p, 2.5, 7.65);
      return;
  }
}

// 旋翼 16、17 与 21、22 的白色弧线在相邻两帧交替，弧内保持透明。
function spin(p: Tailor, id: number) {
  const c = p.ctx;
  if (id < 18) {
    c.translate(9.5, 8.5);
    c.scale(9.5, 8.5);
    c.rotate(id === 16 ? -.62 : .39);
    for (let i = 0; i < 4; i++) {
      p.line("M-.8-.5Q-.51-1.04 .14-.93", light, .1);
      p.line("M-.77-.34Q-.55-.77-.02-.79", "#baccd5bd", .055);
      p.shape("M0 .1Q-.12-.61 .34-.93Q.08-.41 .13-.04Z", "#eeffffbf", 0);
      p.line("M-.09 .06Q-.15-.62 .3-.86", light, .055);
      c.rotate(Math.PI / 2);
    }
    return;
  }
  if (id === 22) {
    c.translate(104, 0);
    c.scale(-1, 1);
  }
  p.shape("M.5 6.5Q1.2 1.4 42 .5Q10 3.3 12 6.5Q10 9.8 42 12.4Q1.2 11.6 .5 6.5Z", "#bfcecdd3", 0);
  p.shape("M103.5 6.5Q101 1.5 74 1Q97 4.5 94 6.5Q95 10 66 12.3Q101 11.8 103.5 6.5Z", "#bfcac9ba", 0);
  p.line("M.53 6.5Q.83 1.84 37.3 .52M42 .5H48M56 .5H65M69.4 .82Q103.5 2.18 103.5 6.5Q102.7 11.26 69 12.44M65.3 12.44H55.9M51 12.44H44.9M39 12.45Q1.26 11.6 .53 6.5", light, .93);
  p.line(id === 22 ? "M6 6.3H34M22 4H47M29 10H56M68 6.6H95M58 8H72" :
    "M9.4 6.6H36M30 4.3H56M17 8H37M61 3H82M69 7.9H96", "#e5f2f0bc", .62);
}

function noise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// 只在原有金属面上加细碎的笔触。固定每片的取样，避免移动中纹理抖动。
function brush(p: Tailor, id: number) {
  const c = p.ctx;
  const w = c.canvas.width / 4, h = c.canvas.height / 4;
  const jitter = noise(id);
  c.save();
  c.globalCompositeOperation = "source-atop";
  for (let i = 0; i < w * h * 1.65; i++) {
    const x = jitter() * w, y = jitter() * h;
    // 前窗的透明反光独立于舱壁笔触。
    if (id === 5 && x > 15 && y < 13) continue;
    p.box(x, y, .16 + jitter() ** 3 * 1.42, .17 + jitter() * .38,
      i % 2 ? "#fff4de20" : "#18151520");
  }
  c.restore();
}

// 23、24 是不同水位的尾浪。泡沫由实心波峰、透明的分叉和独立的小水滴叠成。
function spray(p: Tailor, id: number) {
  const c = p.ctx;
  const w = c.canvas.width / 4, h = c.canvas.height / 4;
  const jitter = noise(id);
  if (id === 26 || id === 27) {
    p.shape(id === 26 ? "M.3 4Q2.4 4 3.2 4.6Q.2 .2 6 3.2Q7-1.9 10.8 2.1Q14.1 .66 13.5 3Q17.3 1.7 15.3 4Q13.8 5.6 14.8 7Q11.6 10.2 9 8.2Q3.2 10.1 2 6Z" :
      "M.4 9.4Q1.6 7 .77 4.6L4.4 6Q4.4 3 6 3.6Q4 .3 7.4 0Q7.5 2 8.8 2.9Q10.4 3.6 10 6Q12 3 13.6 3.47Q12.2 5.64 13.6 9.5Z",
      p.wash(1, h, "#fff", "#edffff", "#8ceaff", "#49a4cf"), 0);
    if (id === 27) {
      p.shape("M1 8Q1.6 6 .6 4.2Q2.4 4.5 3.7 8Q4.4 4.8 5.8 3.9L6.1 2.1Q8.4 1.4 9 4L9 7L11.6 4.9L10.2 8.1Z",
        p.wash(2, 8, light, "#e6ffff", "#94e1fc"), 0);
      p.line("M.6 4.2Q2 4.3 2 5.7M5.8 .48L6 1.75M13.5 5.5L12.8 6.6", light, .74);
    }
    for (let i = 0; i < 144; i++) {
      const x = jitter() * w, y = 1 + jitter() * (h - 2);
      if (id === 27 && Math.abs(x - 7) > y + .5) continue;
      const r = .1 + jitter() * .68;
      c.save();
      c.translate(x, y);
      c.scale(r, r);
      p.shape("M-1 .25Q-.93-1 .27-1Q1.66-.75 .58 .35Q-.44 1.75-1 .25Z",
        y < h * .52 ? light : i % 4 ? "#cffaffb7" : "#54c4fc9e", 0);
      c.restore();
    }
    return;
  }
  const rise = (x: number) => (h - 3) * (.15 + .81 * Math.max(0, x / w) ** 1.3);
  p.shape(id === 23 ? "M0 16Q18 14.5 43 13Q70 8 97 5L101 17H0Z" :
    "M0 20Q26 18 71 13Q83 7 104 4L106 21H0Z", p.wash(6, h, "#a4efffe0", "#e7ffffaa", "#a6e8fadb"), 0);
  for (let n = 0; n < 3; n++) {
    for (let x = 0; x < w; x += .38 + jitter() * 1.58) {
      const depth = rise(x);
      const y = h - depth * (.9 - .28 * n) + (jitter() - .69) * 2;
      c.save();
      c.translate(x, y);
      c.scale(.46 + jitter(), .32 + jitter());
      p.shape("M-1 .4Q1-1.4 5.2-1.4Q3.1-.96 1.3 .5Q.2 1.21-1 .4Z", n === 1 ? "#95eaff" : "#f3ffff", 0);
      c.restore();
    }
  }
  for (let i = 0; i < 1050; i++) {
    const x = jitter() * w, y = h - (rise(x) + 3.1) * jitter();
    const r = .14 + jitter() ** 2 * .85;
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    p.shape("M-.84 .34Q-.82-.83 .56-.9Q1.55-.72 .7 .43Q-.48 1.56-.84 .34Z", i % 7 ? light : "#a9f4ff", 0);
    c.restore();
  }
}

function streak(p: Tailor, id: number) {
  const blue = p.wash(0, 11, "#094d75", "#0b8cbc", "#0a6e9e", "#03345c");
  const sheen = "#a4e1ff";
  switch (id) {
    case 0:
      p.shape("M.6 1.5L6 1.35 6.4 .4 23.5 .47 37.9 3V9.6L23 4.6Z", blue, .51);
      p.line("M12 1.6L27.4 2.36 37.4 4.3M31 4.8L36 6.2", sheen, .67);
      break;
    case 1:
      p.shape("M0 .32Q10.3 1.53 16 5V16Q12 18.7 0 18.67V14.05L6 10.35 0 7.43Z", blue, .45);
      p.line("M.2 1.64Q7 1.9 15.85 6M3 4.1L8.6 6.44M2 17.4L12 15.9", sheen, .62);
      p.box(0, 9, 16, 2.82, p.wash(9, 12, "#5c848e", "#dcebee", "#758991"));
      break;
    case 2:
      p.shape("M3.7 4.7Q19 4.5 38 .44V4.75Q13.4 6.6 3.7 4.7Z", blue, .55);
      p.line("M15 4.25Q24.6 3.92 37.9 1.76", "#238fba", .65);
      break;
    case 3: case 4: {
      const w = id === 3 ? 38 : 13;
      p.box(0, 0, w, id === 3 ? 3 : 1.76, p.wash(0, 2.75, "#879fa9", "#f5ffff", "#81949e"));
      p.box(3, .82, w * .45, .64, light);
      break;
    }
    case 31:
      p.shape("M.3 .4Q10.1 1.4 13.57 7.5L.2 13.6V9L4 7.9 .1 6.3Z", blue, .56);
      p.line("M.2 1.9Q6 2.55 11.7 7.5L5 10.4M.1 6.2L6.6 7.7 2.8 8.3", sheen, .73);
      break;
  }
}

// 上行和斜行是一对独立原图，焰色只占独立的两帧小片。
function trail(p: Tailor, id: number) {
  const c = p.ctx;
  const angled = id >= 28;
  if (angled) {
    c.translate(1, 1);
    c.rotate(-Math.PI / 4);
    c.translate(id === 28 ? -3.5 : -2.5, 0);
  }
  if (id === 18 || id === 28) {
    p.shape("M2.9 .43L4.4 1.1 6.5 8.75 5.1 10.6 4.2 12.5 5.5 15.5H1.4L2.65 12.5 .42 9Z",
      sideLight(p, 1, 5.5), .75);
    p.box(1.26, 7.19, 4.5, 2.06, p.wash(7.1, 9.4, "#ffd145", "#ff8332", "#dd2c00"));
    p.line("M2.8 3.1L1.96 6.8M2.6 9.9L4.55 10", light, .71);
    p.box(2.6, 12.3, 1.82, 1.2, "#ff5800");
    return;
  }
  const h = id === 29 || id === 20 ? 7 : 10;
  p.shape("M.1 0H4.9L4.6 6 2.5 " + h + " .35 5Z", p.wash(0, h, "#ff2911", "#ff7f00", "#ffd12a"), 0);
  p.shape("M1.24 0H3.9L2.78 " + h + "Z", p.wash(0, h, "#ffe240", "#ffffe4", "#fff"), 0);
}

export const fleet: CellArt = wardrobe((p, id) => {
  if (id < 5 || id === 31) return streak(p, id);
  if (id < 16 || id === 25) {
    body(p, id);
    brush(p, id);
    return;
  }
  if (id < 18 || id === 21 || id === 22) return spin(p, id);
  if (id >= 23 && id <= 27) return spray(p, id);
  trail(p, id);
});
