export interface Scene {
  game: 1 | 2;
  title: string;
  width: number;
  height: number;
  jar: string;
  jarHash: string;
  frames: number[];
  rgbHash: string;
}

// 帧号从 0 开始。指纹来自 FreeJ2ME 实测，按顺序拼接所有整屏 RGB24 字节。
export const scenes: Scene[] = [
  {
    game: 1, title: "一代任务六开场", width: 176, height: 208,
    jar: "红魔特种兵.jar",
    jarHash: "337bf1dacbc6a8c0a4992932ea731e04127d6d9719330412d82b83002fe59d63",
    frames: Array.from({ length: 47 }, (_, i) => 213 + i),
    rgbHash: "8a7f1a9143a7352113c038678df8d15107b0ebc9a3eac0134e2d945320d74aac",
  },
  {
    game: 2, title: "二代飞扬标志与加载进度", width: 176, height: 204,
    jar: "红魔特种兵2-深海战舰.jar",
    jarHash: "c15d83c787713b4b195174906a29bd7e75f8569f28cd46f931832923df179b21",
    // F46–63 为同一幅静止图。F64 无进度条，F65–87 每帧有变化。
    frames: [46, ...Array.from({ length: 24 }, (_, i) => 64 + i)],
    rgbHash: "61a8d64eaa323407f0cff5270fc74f51ccc6929efdca1259bdaa259df40d2edf",
  },
];

export const save = [5, 5, 1];
