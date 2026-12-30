// Sounds, all made by the page: wind, drops, ice, snow, brass. No recordings and no music.
export function makeSound() {
  let ctx = null;
  let out = null;
  let noise = null;
  let wind = null;
  let scrape = null;

  // For a film, the sounds are written into an offline context, each at its own time
  let film = false;
  let shift = 0;
  const clock = () => ctx.currentTime + shift;
  const live = () => !!ctx && (film || ctx.state === 'running');

  function start(given) {
    if (ctx) { ctx.resume(); return; }
    film = !!given?.startRendering;
    ctx = film ? given : new AudioContext();
    out = ctx.createGain();
    out.gain.value = 0.9;
    out.connect(ctx.destination);
    const n = ctx.sampleRate * 3;
    const soft = ctx.createBuffer(1, n, ctx.sampleRate);
    noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const a = soft.getChannelData(0);
    const c = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = 0.985 * b + 0.015 * w; a[i] = b * 7; c[i] = w; }
    const loop = (buffer, type, freq, q) => {
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(out);
      s.start();
      return g;
    };
    wind = loop(soft, 'bandpass', 420, 0.6);
    scrape = loop(noise, 'bandpass', 5200, 1.1);
  }

  // A short burst of filtered noise
  function burst(type, freq, q, loud, long, to = freq) {
    if (!live()) return;
    const t = clock();
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(to, t + long);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 2, long + 0.05);
  }
  function tone(type, from, to, loud, long, wait = 0) {
    if (!live()) return;
    const t = clock() + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + long * 0.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + long + 0.03);
  }

  return {
    start,
    at(t) { shift = t; },
    get on() { return live(); },
    toggle() { if (!ctx) start(); else if (ctx.state === 'running') ctx.suspend(); else ctx.resume(); },
    wind(v) { if (ctx) wind.gain.setTargetAtTime(v, clock(), 0.1); },
    scrape(v) { if (ctx) scrape.gain.setTargetAtTime(v, clock(), v ? 0.02 : 0.08); },
    drop(near = 1) { tone('sine', 500 + Math.random() * 500, 1200 + Math.random() * 900, 0.09 * near, 0.24); },
    crack(big = 1) { burst('highpass', 1800, 0.7, 0.32 * big, 0.07); burst('bandpass', 900, 2.5, 0.4 * big, 0.12, 400); for (let i = 0; i < 3 * big; i++) tone('sine', 2600 + Math.random() * 2600, 2300 + Math.random() * 2000, 0.03, 0.12 + Math.random() * 0.2, Math.random() * 0.12); },
    throwing() { burst('bandpass', 500, 1.2, 0.07, 0.22, 1300); },
    splat() { burst('lowpass', 1500, 0.6, 0.38, 0.16, 260); },
    splash() { burst('lowpass', 2400, 0.7, 0.3, 0.5, 380); tone('sine', 260, 720, 0.12, 0.3, 0.04); },
    rush(long = 1.4) { burst('bandpass', 260, 0.8, 0.5, long, 1500); },
    creak() { tone('sawtooth', 92, 128, 0.05, 0.3); burst('bandpass', 700, 3, 0.09, 0.24, 1100); },
    beat(loud) { tone('sine', 86, 52, 0.16 * loud, 0.22); burst('lowpass', 420, 0.7, 0.1 * loud, 0.18, 160); },
  };
}
