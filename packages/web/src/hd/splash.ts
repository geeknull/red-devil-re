import { getCachedImage, type Image } from "@red-devil/j2me-shim";

type Ctx = CanvasRenderingContext2D;
type Painter = (c: Ctx) => void;

function fill(c: Ctx, d: string, color: string) {
  c.fillStyle = color;
  c.fill(new Path2D(d), "evenodd");
}

function stroke(c: Ctx, d: string, width: number, color: string) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke(new Path2D(d));
}

// 原图字标直接描笔画，避免缩小后换字体或掉字。坐标单位为原版像素。
function sina(c: Ctx) {
  fill(c, "M20 25.6Q7 24.2 10.3 17L12.5 16 10 6.7 16.8 12.3 19.4 3.3 22.6 9.5 24.7 8.9 28.8 .5 29.4 8.5 31.4 8.5 37.4 3.3 35 10 36.7 11.4 44.5 7.2 39.1 14Q45.4 20 36.2 23.1L23.4 25.4 23.5 22.9Q39.7 21.2 37.8 16.7C35.3 10.2 11.1 12.8 11.9 19.2Q12 22 20.1 22.3L20 26.6Z", "red");
  fill(c, "M16.7 43L20.1 21.4 25.5 21.4 23.8 30.5Z M20.3 17.6C21.7 12.1 30 12 27.9 17.6C26.3 21.6 19 21.9 20.3 17.6Z", "black");
  fill(c, "M15.7 28.5H10.5C10.2 26.8 5.9 27.5 7.4 29.1L12.6 31.6C18.3 35.8 10.2 39.2 5.7 39C1.3 39.1 -.9 37 .6 34H6.2C6.3 36.3 11.3 35.1 9 33.7L4.3 31.4C-.3 28.5 6.4 24.5 10.8 25C14.4 24.7 16.4 26 15.7 28.5Z M23.1 38.7L28 25.8H33.9L33.3 27.3C36.4 24.4 42.7 24.6 40.6 30.4L38 38.7H32.9L35.1 31C36.7 28 32.6 28.5 31.2 31L28.6 38.7Z M44.7 29.2C46.5 24 60.5 23.6 57.8 30.7L56.1 36.4 56.3 38.7H50.8V37.6C46.2 40.5 39.1 38.7 41.5 34.7Q43.1 30.5 52.6 30.8C54.7 27.9 50.5 27.1 49.8 29.2Z M51.6 33.2Q46.3 33 47 35.3Q50.7 36.8 51.6 33.2Z", "black");
  // mobile
  c.save();
  c.translate(63, 0);
  c.transform(1, 0, -.29, 1, 11.2, 0);
  stroke(c, "M2 38.5V25.9M2 30C3 24 10 24 10 29V38.5M10 30C11 24 18 24 18 29V38.5M21 32.2C21 23.8 33 23.8 33 32.2S21 40.8 21 32.2M37 38.6V20.7M37 32C37 23.7 48 23.7 48 32S37 40.3 37 32M52.4 26V38.5M52.4 20.8V23.5M58 20.5V38.5M73.6 35C71.8 40.4 62.2 39.6 62.2 32C62.2 24 74.1 23.2 73.8 31.8H62.5", 2.35, "black");
  c.restore();
  c.save();
  c.translate(85.5, 7.7);
  c.transform(1, 0, -.28, 1, 0, 0);
  stroke(c, "M0 1H6M3 -.8V1M1 1L2 3.7M5 1L4 3.7M0 3.7H6M0 6H6M3 4V10H1M1.6 7L0 9M4 7L5.2 8.7M6 10Q7 8 7 1L11 0M7 4H11M9.5 4V10 M16 0L18 1M15 3L17 4M15 10L17 6M22 -.8L23 .8M19 9V1H25V5H19M19 3H25M19 9.8L22 8.6M21 5L26 10M23 7L26 5.5 M31 .5H41M30 4.5H42M36 .5Q36 7 30 10M36 4V9Q39 11 41.5 8 M47 0L44 4H47L44 7 48 6M44 10L48 8M48 3L55 1M48 5.6L55 3.8M50 0Q51 9 54 10L55 8M54 5Q52 8 48 10M53 0L54 1", 1.32, "black");
  c.restore();
}

function tgs(c: Ctx) {
  c.lineJoin = "round";
  const letters = "M3.5 10Q3.6 4 7 4H20V9L14.3 10.3 12.6 24 4 23.1 7.2 11Z M39.7 9C27 6.3 23 21.8 32 17.8L32.7 16.3H30.7L32.4 13.5H38L39.5 15C38.4 23 32.9 27.5 24.7 22.5C13.9 16 26 2.2 33.1 4Q41.5 2.9 39.7 9Z M57.1 9.2Q51.6 9 55.8 11.8C65 18 53 26.5 42.8 24L42.8 20.3Q54 18.5 47.6 14.4C40.4 10.2 52.1 .7 57.3 5L58.2 8Z";
  stroke(c, letters, 7, "blue");
  fill(c, letters, "yellow");
  stroke(c, letters, 1.4, "#ffd600");
}

function box(c: Ctx) {
  const blue = "#085aad";
  fill(c, "M16.7 25L33 34 32.4 49.7 19.1 43Z", blue);
  stroke(c, "M32 49L44 41 45 26 33 34M17 26L23 24 40 23 46 26", 1.1, blue);
  stroke(c, "M25 19C21 16 37 15 43 23M40 21C51 9 35 25 26 19M43 10C51 15 36 24 23 18M3 22Q6 19 11 18", 1, blue);
  stroke(c, "M11 18L19 15M41 8L43 6M31 32L37 27 32.4 26", 1, "#f7636b");
  stroke(c, "M26 23L36 26 39 23M18 22H20", 1.4, "#e5ef31");
  c.save();
  c.translate(2, 7);
  c.rotate(-.2);
  stroke(c, "M0 1H12M6 1L5 4M2 12V4H11V12M2 8H11M2 11H11", 1.66, blue);
  c.restore();
  stroke(c, "M21.5 4V6M17 8V6H26V8M17 9H26M18 11.8H25M16.5 14H26.5M21.5 9V14M24 12L25 13", 1.47, blue);
  c.save();
  c.translate(29, 6);
  c.rotate(.13);
  stroke(c, "M1 0L0 3M1 1H5M3 1L4 3M7 0L5 3M6 1H11M8 1L9 3M0 5H5M3 3V11M3 5L0 9M3 5L5 8M6 11V4H10V11M6 6H10M6 8H10M6 10H10", 1.2, blue);
  c.restore();
}

function monternet(c: Ctx) {
  const blue = "#086bb5";
  fill(c, "M33 17A17.3 17.3 0 1 0 67.6 17A17.3 17.3 0 1 0 33 17M44.7 23C44.7 9 55.3 9 55.3 23S44.7 37 44.7 23", "red");
  fill(c, "M0 60Q0 37 12.8 15C18 6.7 24 5 24.9 17Q25.1 37 29 37Q32 37 29.7 22C29 6 44.4 31 48 48C42 42 38 30 32 40Q28 51 25.6 41C23 22 16 22 3.4 60Z", blue);
  stroke(c, "M58.8 47.4V33.3M58.8 37.8C58.8 32 64.2 31.7 64.2 37V47.4M61.9 25.6H115M69 26V47M80.7 44Q80 47 77 46C72.2 46 72 34 77 34Q81 34 81 40H74M84.1 47.4V33.8M84.1 38Q85 34 89 34M91.3 47.4V33.3M91.3 37.8C91.3 32 96.6 31.7 96.6 37V47.4M106.8 44Q106 47 103 46C98.2 46 98 34 103 34Q107 34 107 40H100M112 29V43Q112 46 115 46M109 35H115", 2.76, blue);
  c.fillStyle = "#52add6";
  c.fillRect(8, 50.5, 108, 9.5);
  c.save();
  c.translate(9, 51.5);
  stroke(c, "M0 1L4 0M0 3H4M2 .8V8M2 3L0 7M2 3L4 5M6 0L4 2M6 .6H9L4 4M5 2L7 3M7 3L4 6M7 4H9L4 8M5 5L7 6 M32 1H36M31 3H36M33 3L31 7 35 6 34 4M38 0Q38 6 36 8M36 2H40L39.5 7.5H38 M64 1H73M66 0V3M70 0V3M66 1L64 3M66 1L68 2.5M70 1L73 3M70 1L68 2.5M68 3L64 6M67 4H72L69 6 65 8M66 5L69 7 M96 8V.5H105V8H103M97 2L100 6M100 2L97 6M101 2L104 6M104 2L101 6", .88, "white");
  c.restore();
}

function flying(c: Ctx) {
  fill(c, "M25 0C37 4 43 3 50 8Q60 14 54 23L66 19Q72 19 68 25L54 30Q58 34 58 42L67 41 73 50 78 51 72 57Q68 47 63 47L54 49Q46 60 37 53L31 54Q33 47 38 48L45 51Q51 45 45 34L40 34 30 40Q19 36 39 30C30 27 29 17 20 20Q19 16 28 17Q21 13 19 16Q19 11 28 12Q22 8 17 11Q20 5 30 8Q24 4 22 5Q27 1 35 4L25 2Z", "black");
  fill(c, "M36 16C36 8 53 4 55 13S38 28 36 16M45 15A3.9 4 0 1 0 52.8 15A3.9 4 0 1 0 45 15", "red");
  // SINA'S FLYING
  stroke(c, "M6.7 67.6C6.3 65 1 65.8 1.4 67.9S7.1 69 6.7 71.7 1.5 74 1.2 71.5 M11.5 65V74 M16 74V66.1H16.4L21.3 72.9H21.7V65 M24.6 74L27.4 66H28.2L31.1 74 M26 71.1H30 M32.7 65V68 M41.6 67.6C41.2 65 35.9 65.8 36.3 67.9S42 69 41.6 71.7 36.4 74 36.1 71.5 M49 74V66H55 M49 69.5H54 M57.4 65V73H63.6 M63.7 65.4L67 70 70.2 65.4 M67 69V74 M73.2 65V74 M77.3 74V66.1H77.7L82.6 72.9H83V65 M93.6 67.6C91 64 86.5 66.4 86.6 69.6S89.3 74.2 93.5 72.1V69.8H90.6", 2.15, "black");
  c.translate(5, 80);
  c.lineJoin = "round";
  stroke(c, "M0 1H9Q7 10 12 14L15 12M10 6L14 3M10 6L15 10 M23 3H29M26 0V14H23M23 10L29 7M30 1H37L30 6H38L37 14H34M33 6Q32 11 29 12M36 6Q35 11 31 14 M45 2H52M49 0L46 7H52M50 5V15M45 12L52 10M55 0L53 6M55 3H60L59 6M56 5Q57 12 52 14M56 8L61 14 M72 0L68 8M71 5V15M76 0L74 7M75 4H83M73 9H84M79 0V15", 2.6, "black");
}

const first = new Map<string, [number, Painter]>([
  ["0,0,142,43", [0, sina]], ["0,0,62,28", [1, tgs]],
  ["0,0,48,50", [7, box]], ["0,0,116,60", [8, monternet]],
]);
const second = new Map<string, [number, Painter]>([
  ["0,0,111,57", [1, monternet]], ["0,0,43,45", [2, box]],
  ["0,0,122,38", [3, sina]], ["0,0,95,96", [4, flying]],
]);

export function matchSplash(game: 1 | 2, image: Image, key: string): Painter | undefined {
  const hit = (game === 1 ? first : second).get(key);
  if (!hit || image !== getCachedImage(game === 1 ? "/res/image.bin" : "/res/logo.bin", hit[0])) return;
  const paint = hit[1];
  return c => {
    c.save();
    const [, , w, h] = key.split(",").map(Number);
    c.fillStyle = paint === tgs ? "black" : "white";
    c.fillRect(0, 0, w, h);
    if (game === 2 && paint !== flying) {
      const native = paint === box ? [48, 50] : paint === sina ? [142, 43] : [116, 60];
      c.scale(w / native[0], h / native[1]);
    }
    paint(c);
    c.restore();
  };
}
