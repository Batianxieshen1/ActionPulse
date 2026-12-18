/**
 * 专注声景实时合成引擎（零外部音频文件、零网络请求、100% 离线 PWA 可用）。
 * 支持：细雨（rain）、暖噪（brown）、海浪（waves）、α脑波（alpha）。
 */

export type AmbienceMode = "off" | "rain" | "brown" | "waves" | "alpha";

interface ActiveGraph {
  mode: AmbienceMode;
  gain: GainNode;
  stop: () => void;
}

let audioCtx: AudioContext | null = null;
let active: ActiveGraph | null = null;

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioCtx) audioCtx = new Ctor();
    if (audioCtx.state === "suspended") void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

/** 生成立体声无缝循环噪声缓冲（pink 或 brown）。 */
function createNoiseBuffer(ctx: AudioContext, kind: "pink" | "brown", seconds = 4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const out = buffer.getChannelData(ch);
    if (kind === "brown") {
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.024 * white) / 1.024;
        out[i] = Math.max(-1, Math.min(1, last * 3.1));
      }
    } else {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        b6 = white * 0.115926;
        out[i] = Math.max(-1, Math.min(1, pink * 0.11));
      }
    }

    // 首尾 80ms 交叉淡化，确保 4 秒循环零接缝咔哒声
    const fade = Math.min(Math.floor(ctx.sampleRate * 0.08), Math.floor(length / 8));
    for (let i = 0; i < fade; i += 1) {
      const k = i / fade;
      out[i] = out[i] * k + out[length - fade + i] * (1 - k);
    }
  }
  return buffer;
}

function targetGainFor(mode: AmbienceMode, volume: number): number {
  const clamped = Math.max(0, Math.min(1, volume));
  if (mode === "alpha") return clamped * 0.13;
  if (mode === "rain") return clamped * 0.28;
  if (mode === "waves") return clamped * 0.34;
  return clamped * 0.32;
}

function buildGraph(ctx: AudioContext, mode: Exclude<AmbienceMode, "off">, volume: number): ActiveGraph {
  const master = ctx.createGain();
  const now = ctx.currentTime;
  const target = Math.max(0.0001, targetGainFor(mode, volume));
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(target, now + 0.55);
  master.connect(ctx.destination);

  const stops: (() => void)[] = [];

  if (mode === "rain") {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, "pink", 4);
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 380;

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 4600;

    // 缓慢微幅起伏，模拟真实窗外雨势呼吸感
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const modGain = ctx.createGain();
    modGain.gain.value = 0.88;
    lfo.frequency.value = 0.17;
    lfoGain.gain.value = 0.12;
    lfo.connect(lfoGain).connect(modGain.gain);

    src.connect(hp).connect(lp).connect(modGain).connect(master);
    src.start(now);
    lfo.start(now);
    stops.push(() => {
      try { src.stop(); } catch { /* noop */ }
      try { lfo.stop(); } catch { /* noop */ }
      src.disconnect();
      lfo.disconnect();
    });
  } else if (mode === "brown") {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, "brown", 4);
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 440;
    lp.Q.value = 0.7;

    src.connect(lp).connect(master);
    src.start(now);
    stops.push(() => {
      try { src.stop(); } catch { /* noop */ }
      src.disconnect();
    });
  } else if (mode === "waves") {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, "pink", 4);
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 920;

    const swell = ctx.createGain();
    swell.gain.value = 0.58;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filterLfoGain = ctx.createGain();
    lfo.frequency.value = 0.11; // ~9 秒一次潮起潮落
    lfoGain.gain.value = 0.36;
    filterLfoGain.gain.value = 540;

    lfo.connect(lfoGain).connect(swell.gain);
    lfo.connect(filterLfoGain).connect(lp.frequency);

    src.connect(lp).connect(swell).connect(master);
    src.start(now);
    lfo.start(now);
    stops.push(() => {
      try { src.stop(); } catch { /* noop */ }
      try { lfo.stop(); } catch { /* noop */ }
      src.disconnect();
      lfo.disconnect();
    });
  } else {
    // α 脑波：左右耳 196Hz / 206Hz（10Hz 差频）+ 温和低频衬底
    const left = ctx.createOscillator();
    const right = ctx.createOscillator();
    const sub = ctx.createOscillator();
    left.type = "sine";
    right.type = "sine";
    sub.type = "sine";
    left.frequency.value = 196;
    right.frequency.value = 206;
    sub.frequency.value = 98;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.35;

    if (typeof ctx.createStereoPanner === "function") {
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      panL.pan.value = -0.82;
      panR.pan.value = 0.82;
      left.connect(panL).connect(master);
      right.connect(panR).connect(master);
    } else {
      left.connect(master);
      right.connect(master);
    }
    sub.connect(subGain).connect(master);

    left.start(now);
    right.start(now);
    sub.start(now);
    stops.push(() => {
      try { left.stop(); } catch { /* noop */ }
      try { right.stop(); } catch { /* noop */ }
      try { sub.stop(); } catch { /* noop */ }
      left.disconnect();
      right.disconnect();
      sub.disconnect();
    });
  }

  let disposed = false;
  return {
    mode,
    gain: master,
    stop: () => {
      if (disposed) return;
      disposed = true;
      const t = ctx.currentTime;
      try {
        master.gain.cancelScheduledValues(t);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
        master.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      } catch {
        // noop
      }
      window.setTimeout(() => {
        for (const fn of stops) fn();
        try { master.disconnect(); } catch { /* noop */ }
      }, 300);
    },
  };
}

/** 切换专注声景模式；传 "off" 平滑淡出静音。 */
export function setAmbience(mode: AmbienceMode, volume = 0.45): void {
  if (active && active.mode === mode) {
    setAmbienceVolume(volume);
    return;
  }
  if (active) {
    active.stop();
    active = null;
  }
  if (mode === "off") return;
  const ctx = ensureContext();
  if (!ctx) return;
  active = buildGraph(ctx, mode, volume);
}

/** 平滑调节当前声景音量。 */
export function setAmbienceVolume(volume: number): void {
  if (!active || !audioCtx) return;
  const target = Math.max(0.0001, targetGainFor(active.mode, volume));
  try {
    active.gain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.08);
  } catch {
    // noop
  }
}

/** 退出聚焦模式时彻底淡出并回收音频节点。 */
export function stopAmbience(): void {
  if (!active) return;
  active.stop();
  active = null;
}
