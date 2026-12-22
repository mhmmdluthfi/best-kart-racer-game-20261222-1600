// Tiny WebAudio synth: engine hum that follows speed, item chimes,
// countdown beeps and a finish fanfare. No audio files, no network.

export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return false;
    ctx = new Factory();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 720;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start); osc.stop(start + seconds + 0.02);
  }

  return {
    unlock() { if (!muted) ensure(); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    get muted() { return muted; },
    engine(speedRatio, boosting) {
      if (!ctx || muted) return;
      const target = 55 + Math.abs(speedRatio) * 165 + (boosting ? 42 : 0);
      engineOsc.frequency.setTargetAtTime(target, ctx.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(0.028 + Math.abs(speedRatio) * 0.035, ctx.currentTime, 0.09);
    },
    quiet() { if (engineGain) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08); },
    count(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12); },
    coin() { tone(1180, 0.09, 'sine', 0.1, 1560); },
    crate() { tone(660, 0.12, 'triangle', 0.14, 990); },
    itemReady() { tone(784, 0.1, 'triangle', 0.13); tone(1175, 0.14, 'triangle', 0.13, null, 0.09); },
    fizz() { tone(300, 0.55, 'sawtooth', 0.1, 980); },
    pop() { tone(520, 0.16, 'sine', 0.18, 140); },
    spin() { tone(700, 0.5, 'square', 0.08, 180); },
    plane() { tone(980, 0.4, 'sine', 0.09, 1420); },
    lap() { tone(659, 0.14, 'triangle', 0.14); tone(988, 0.2, 'triangle', 0.14, null, 0.12); },
    fanfare() {
      [523, 659, 784, 1047].forEach((freq, i) => tone(freq, 0.34, 'triangle', 0.16, null, i * 0.14));
    },
  };
}
