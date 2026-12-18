/**
 * 多巴胺音效（PRD §4 模块4 / §6.1）。
 * 纯 Web Audio 实时合成，零网络请求、秒开。
 * 设计：低频物理敲击瞬态 + 五声音阶钟声双分音 + 连击高阶琶音 + 通关凯旋和弦。
 */

const PENTATONIC = [1046.5, 1318.51, 1567.98, 1760.0, 2093.0];

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!context) context = new Ctor();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return null;
  }
}

/** 必须在一次用户手势里调用一次，iOS Safari 才允许后续播放。 */
export function unlockAudio(): void {
  const ctx = getContext();
  if (!ctx) return;
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // 忽略：音频不可用时应用其余功能必须照常工作。
  }
}

function tone(
  ctx: AudioContext,
  destination: AudioNode,
  frequency: number,
  start: number,
  duration: number,
  gain: number,
  type: OscillatorType = "sine",
): void {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);

  // 钟声包络：极快起音 + 指数衰减
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(amp).connect(destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** 极短低频物理「咔哒敲击感」：让勾选有真实机械按键的干脆阻尼。 */
function thump(ctx: AudioContext, destination: AudioNode, start: number, gain: number): void {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(168, start);
  osc.frequency.exponentialRampToValueAtTime(56, start + 0.042);

  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.05);

  osc.connect(amp).connect(destination);
  osc.start(start);
  osc.stop(start + 0.06);
}

function transient(ctx: AudioContext, destination: AudioNode, start: number, amount: number): void {
  const length = Math.floor(ctx.sampleRate * 0.012);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 3200;

  const amp = ctx.createGain();
  amp.gain.value = amount;
  source.connect(filter).connect(amp).connect(destination);
  source.start(start);
}

function masterGain(ctx: AudioContext, volume: number): GainNode {
  const master = ctx.createGain();
  master.gain.value = Math.max(0, Math.min(1, volume));
  master.connect(ctx.destination);
  return master;
}

/** 任务完成：物理敲击 + 明亮上扬水晶 Ding。连击越高，音高越亮并叠清脆琶音。 */
export function playChime(volume = 0.6, combo = 1): void {
  const ctx = getContext();
  if (!ctx) return;
  const master = masterGain(ctx, volume);
  const now = ctx.currentTime + 0.005;
  const step = Math.min(Math.max(combo, 1) - 1, PENTATONIC.length - 1);
  const base = PENTATONIC[step];

  thump(ctx, master, now, 0.16);
  tone(ctx, master, base, now, 0.56, 0.34);
  tone(ctx, master, base * 2.01, now, 0.34, 0.1);
  tone(ctx, master, base * 1.5, now + 0.052, 0.42, 0.15);
  transient(ctx, master, now, 0.065);

  if (combo >= 2) {
    // 连击叠高八度清亮尾音，制造层层攀升的爽感
    tone(ctx, master, base * 2, now + 0.105, 0.46, 0.13);
  }
  if (combo >= 3) {
    tone(ctx, master, base * 2.5, now + 0.155, 0.44, 0.09);
  }
  if (combo >= 5) {
    // 狂飙态（Overdrive）：再叠一缕高频银铃尾音
    tone(ctx, master, base * 3, now + 0.21, 0.52, 0.08);
  }

  window.setTimeout(() => master.disconnect(), 1300);
}

/** 极速捕捉任务成功：极轻干脆的木琴触碰音，让“记下来”本身也有爽感。 */
export function playAddPop(volume = 0.6): void {
  const ctx = getContext();
  if (!ctx) return;
  const master = masterGain(ctx, volume * 0.42);
  const now = ctx.currentTime + 0.004;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(784, now + 0.055);
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(0.24, now + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
  osc.connect(amp).connect(master);
  osc.start(now);
  osc.stop(now + 0.1);
  window.setTimeout(() => master.disconnect(), 300);
}

/** 微步骤完成：干脆轻敲 + 迷你晶亮音，利落不抢戏。 */
export function playTick(volume = 0.6): void {
  const ctx = getContext();
  if (!ctx) return;
  const master = masterGain(ctx, volume * 0.72);
  const now = ctx.currentTime + 0.005;
  thump(ctx, master, now, 0.09);
  tone(ctx, master, 1567.98, now, 0.18, 0.17);
  tone(ctx, master, 2093.0, now + 0.035, 0.14, 0.07);
  transient(ctx, master, now, 0.035);
  window.setTimeout(() => master.disconnect(), 650);
}

/** 连击中断 / 撤销：一声朝下的软提示。 */
export function playSoftReset(volume = 0.6): void {
  const ctx = getContext();
  if (!ctx) return;
  const master = masterGain(ctx, volume * 0.55);
  const now = ctx.currentTime + 0.01;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(620, now);
  osc.frequency.exponentialRampToValueAtTime(330, now + 0.22);
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(0.22, now + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
  osc.connect(amp).connect(master);
  osc.start(now);
  osc.stop(now + 0.3);
  window.setTimeout(() => master.disconnect(), 700);
}

/** 专注倒计时通关 / 清台凯旋和弦：温暖明亮的大九和弦上行琶音。 */
export function playVictoryFanfare(volume = 0.6): void {
  const ctx = getContext();
  if (!ctx) return;
  const master = masterGain(ctx, volume);
  const now = ctx.currentTime + 0.01;
  const notes = [
    { f: 523.25, t: 0.0, d: 0.55, g: 0.22 }, // C5
    { f: 659.25, t: 0.08, d: 0.55, g: 0.22 }, // E5
    { f: 783.99, t: 0.16, d: 0.62, g: 0.24 }, // G5
    { f: 987.77, t: 0.24, d: 0.68, g: 0.18 }, // B5
    { f: 1046.5, t: 0.32, d: 0.95, g: 0.3 }, // C6
    { f: 1567.98, t: 0.36, d: 0.85, g: 0.12 }, // G6 shimmer
  ];
  thump(ctx, master, now, 0.14);
  notes.forEach(({ f, t, d, g }) => {
    tone(ctx, master, f, now + t, d, g);
    tone(ctx, master, f * 2.005, now + t, d * 0.55, g * 0.24);
  });
  window.setTimeout(() => master.disconnect(), 2000);
}

/** 番茄钟结束：直接走凯旋和弦，让 25 分钟投入配得上真正的高光回响。 */
export function playTimerEnd(volume = 0.6): void {
  playVictoryFanfare(volume);
}
