// 网页可在最终输出前加总音量节点。原作的音轨、单声道占用和播放进度独立运行。
let context: AudioContext | undefined;
let output: AudioNode | undefined;

export function setAudioContext(ctx: AudioContext, destination: AudioNode = ctx.destination): void {
  context = ctx;
  output = destination;
}

export function getAudioContext(): AudioContext | undefined {
  return context;
}

export function audioOutput(ctx: AudioContext): AudioNode {
  return ctx === context && output ? output : ctx.destination;
}
