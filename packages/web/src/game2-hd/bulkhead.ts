import { wardrobe } from "../hd/uniform.ts";

const ink = "#0a1933";
const ice = "#c9f2ff";

// t.bin[3] 的接缝贯穿三个状态，裂缝、破片和残柱的帧数以原拼图为准。
export const bulkhead = wardrobe((p, id) => {
  const c = p.ctx, w = c.canvas.width / 4, h = c.canvas.height / 4;
  const metal = c.createLinearGradient(0, 0, w, 0);
  ["#0c2346", "#31588a", "#80b4e5", "#bfe8ff", "#5891c5", "#20396c"].forEach((v, i) => metal.addColorStop(i / 5, v));
  if (id === 0) {
    p.shape("M0 .5L8 2H24L32 .5V15.5H0Z", p.wash(0, 16, "#7291bd", "#f0ffff", "#57b0e8", "#175ba8", "#122646"));
    p.line("M0 8H32M11 9V12H21V9", ink, .78);
    p.line("M0 7.2H32", "#fff", 1.1);
    for (let x = 1; x < 32; x += 2) p.line(`M${x} 4l.9 1`, "#719fc9");
  } else if (id === 1 || id === 2) {
    p.shape(id === 1 ? "M0 0H11V8H0Z" : "M0 0H11V8H3L0 2Z", metal, 0);
    p.box(4, 0, 6.7, 8, p.wash(0, 8, "#4465af", "#486cb5", "#4465af"));
    p.box(10.5, 0, .5, 8, "#142647");
    p.box(0, 0, .52, id === 1 ? 8 : 2, "#16274d");
    if (id === 2) p.line("M0 2L3 8", ink, .78);
    p.shape("M6 3.7L7.2 3.4 8 4.2 7.4 5.3H6.3Z", p.wash(3.3, 5.3, ice, "#14295a"), .44);
    p.line("M6 3.6L7.1 3.4", ice);
  } else if (id === 15) {
    p.shape("M.4 6L3 2 7 .4 12 1.7 15.5 6 14 12 10 14.6 4 14 .55 10Z",
      p.wash(0, 15, "#103170", "#3f91c7", "#0c4774", "#001731", "#1d4773"));
    p.shape("M2 5Q5 1.7 9 2L13 5Z", "#192844", .45);
    p.line("M7 2.2L10.5 4.7", "#ef390a", 1.1);
    p.line("M1.2 6H14.9M2 11.9H13.4", ink, .8);
    p.line("M2 5.4L6.9 5.1M8 13H12", "#71b8df");
    p.shape("M4 4Q9 2 8 11L5 13 2 11V6Z", metal);
  } else if (id === 16) {
    p.shape("M1 1L7 .5 9.5 2V5L7 6.5H1Z", p.wash(0, 7, "#0d3d71", "#71c5eb", "#12659e", "#071132"));
    p.shape("M.5 2.2L1.7 .8 3.4 1.8 3.8 4.5 2.1 6 .6 5Z", ink, .62);
    p.line("M1.1 4.35L1 2.1 2 1.3M4.7 2L7.4 1.7", ice);
  } else if (id >= 17) {
    const chips = ["M0 2L6 0 4 7 .5 9Z", "M0 0L6 2 8 8 2 6Z", "M0 1L5 4 6 8 3 10 1 7Z",
      "M1 0L5 4 4 6 8 12 4.5 16 1 11Z", "M.4 0L3.9 3.3 1.8 5.9 1 3Z"];
    p.shape(chips[id - 17], p.wash(0, h, "#061b55", "#4265a3", "#1b3364", "#5384ac"), .36);
    p.line(`M1 1.4L${w * .5} ${h * .48}l-.4 1`, "#79b7d8", .74);
  } else {
    const cut = id === 6 || id === 8 ? "M.35 5V.4L6.7 5" :
      id === 4 || id === 12 ? "M.4 0L7.5 0V10L4 7Z" : `M0 0H${w}V${h}H0Z`;
    p.shape(cut, metal, 0);
    c.clip(new Path2D(cut));
    p.line(`M.36 0V${h} M${w - .35} 0V${h}`, ink, .72);
    if (id === 5 || id === 13) {
      p.shape("M1 1L5 2 5 13 1 9Z", "#0a2446", .5);
      p.line("M2 2L4 3V10L2 8", "#079cb2", .7);
      p.line("M1 10L6 15", ice, .78);
    }
    if (id >= 8) {
      p.shape(`M1 0L5 ${h * .33} 3 ${h * .55} 6 ${h} 3.8 ${h} 1 ${h * .57} 2.6 ${h * .32}Z`, "#0c2558", .43);
      p.line(`M4 .2L5.8 ${h * .43} 4.1 ${h * .48}`, "#4281be", .96);
    }
  }
});

// 云按头、身、尾三片拼接，同一片会在同帧重复。海鸟有独立的收翅帧。
export const sky = wardrobe((p, id) => {
  if (id >= 3) {
    p.shape(id === 3 ? "M0 4Q2.6 .7 6.4 3Q9 -.8 13 .5Q9.5 1 6.5 5Q2.5 2.6 0 4Z" :
      "M0 .7Q3.2 2 6.3 1.2Q9 2 13 .2Q11 3 8 3L6.4 5 5 3Q2.4 3 0 .7Z",
      p.wash(0, 5, "#fff", "#f5ffff", "#77dbff", "#279cce"), 0);
    return;
  }
  const cloud = [
    "M7 11.6H3Q-.8 11.6 .3 8Q.8 5 3.5 5Q4 2 7 2Z",
    "M0 3Q3 -2.4 7.5 2Q9.2 5.3 11 4Q13 3 15 3V11Q12 11.1 11 12.7H0Z",
    "M0 2Q4 2 4.6 4Q12 4.9 7 6Q6.6 8.3 3 8.3Q2.4 10 0 10Z",
  ][id];
  p.shape(cloud, p.wash(0, 12, "#fff", "#f7ffff", "#d8f6ff", "#afe0fa", "#b9ddf1"), 0);
  p.ctx.clip(new Path2D(cloud));
  p.shape("M0 9Q3 5 5.6 7.5Q8.2 5.6 12 9L17 9V14H0Z", p.wash(6, 12, "#a5dbefaa", "#b4d8f400"), 0);
  p.line("M0 3Q3 -.5 6 2 M6.7 2.7Q8 5 9.5 4.8", "#ffffffbb", .88);
});
