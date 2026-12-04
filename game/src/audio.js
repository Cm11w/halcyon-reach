// WebAudio synth: no audio files. A soft two-oscillator pad under the
// expedition, and short blips for scans, samples, charts and alarms.
// Everything is created on the first user gesture; V mutes.
export function createAudio() {
  let ctx = null, master = null, padOn = false, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function startPad() {
    if (!ensure() || padOn) return;
    padOn = true;
    const gain = ctx.createGain(); gain.gain.value = muted ? 0 : 0.035; gain.connect(master);
    for (const f of [110, 164.8, 220]) {
      const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = f;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + f * 0.0002;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 3;
      lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
      osc.connect(gain); osc.start(); lfo.start();
    }
    startPad.gain = gain;
  }
  return {
    unlock() { ensure(); startPad(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    scan() { tone(520, 0.5, 'sine', 0.14, 980); },
    sample() { tone(660, 0.16, 'triangle', 0.18); setTimeout(() => tone(880, 0.22, 'triangle', 0.16), 90); },
    chart() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.16), i * 95)); },
    hit() { tone(140, 0.25, 'sawtooth', 0.2, 70); },
    slingshot() { tone(300, 0.45, 'sine', 0.15, 900); },
    dock() { tone(392, 0.2, 'triangle', 0.15); setTimeout(() => tone(523, 0.28, 'triangle', 0.15), 110); },
    alarm() { tone(880, 0.14, 'square', 0.1); setTimeout(() => tone(880, 0.14, 'square', 0.1), 190); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.16), i * 130)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'sine', 0.16), i * 160)); },
    click() { tone(740, 0.07, 'triangle', 0.12); },
  };
}
