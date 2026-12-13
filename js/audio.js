/* =========================================================
   Sen Jurek — звуковой движок (Web Audio, без аудиофайлов)
   Все звуки природы и музыка синтезируются в браузере.
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ;
  const AU = (SJ.audio = { ctx: null, master: null, cur: null, buffers: {}, volume: 0.8 });

  AU.ensure = () => {
    if (!AU.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      AU.ctx = new AC();
      AU.master = AU.ctx.createGain(); AU.master.gain.value = AU.volume; AU.master.connect(AU.ctx.destination);
    }
    if (AU.ctx.state === 'suspended') AU.ctx.resume();
    return AU.ctx;
  };
  AU.noise = (type) => {
    if (AU.buffers[type]) return AU.buffers[type];
    const ctx = AU.ctx, len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'white') d[i] = w * 0.5;
      else if (type === 'pink') { b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
      else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
    // плавная склейка петли
    const f = 2000; for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[len - f + i] * (1 - k); }
    return (AU.buffers[type] = buf);
  };
  function src(h, type) { const s = AU.ctx.createBufferSource(); s.buffer = AU.noise(type); s.loop = true; s.loopStart = 0.05; s.start(0, Math.random() * 3); h.nodes.push(s); return s; }
  function filt(type, f, q = 0.7) { const x = AU.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
  function gain(v) { const g = AU.ctx.createGain(); g.gain.value = v; return g; }
  function lfo(h, rate, depth, target) { const o = AU.ctx.createOscillator(); o.frequency.value = rate; const g = gain(depth); o.connect(g); g.connect(target); o.start(); h.nodes.push(o); }
  function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
  function every(h, minMs, maxMs, fn) { const loop = () => { if (h.stopped) return; try { fn(); } catch (e) {} h.timers.push(setTimeout(loop, minMs + Math.random() * (maxMs - minMs))); }; h.timers.push(setTimeout(loop, minMs * Math.random())); }
  let reverbBuf = null;
  function reverb() {
    const ctx = AU.ctx;
    if (!reverbBuf) { const len = ctx.sampleRate * 2.8; reverbBuf = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = reverbBuf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); } }
    const cv = ctx.createConvolver(); cv.buffer = reverbBuf; return cv;
  }
  function burst(out, dur, f, vol, type = 'highpass') { const ctx = AU.ctx, s = ctx.createBufferSource(); s.buffer = AU.noise('white'); const fl = filt(type, f, 1); const g = gain(0); const t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); chain(s, fl, g, out); s.start(t, Math.random() * 3); s.stop(t + dur + 0.05); }
  function tone(out, freq, dur, vol, type = 'sine', when = 0) { const ctx = AU.ctx, o = ctx.createOscillator(), g = gain(0), t = ctx.currentTime + when; o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); chain(o, g, out); o.start(t); o.stop(t + dur + 0.05); return o; }

  const BUILD = {
    white(h, out) { chain(src(h, 'white'), filt('lowpass', 7000), gain(0.3), out); },
    rain(h, out) { chain(src(h, 'pink'), filt('highpass', 450), filt('lowpass', 7500), gain(0.75), out); chain(src(h, 'brown'), filt('lowpass', 600), gain(0.18), out); every(h, 40, 160, () => burst(out, 0.03, 3000 + Math.random() * 3000, 0.05 + Math.random() * 0.06)); },
    storm(h, out) { BUILD.rain(h, out); every(h, 9000, 22000, () => { const ctx = AU.ctx, s = ctx.createBufferSource(); s.buffer = AU.noise('brown'); const g = gain(0), t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1, t + 1.2); g.gain.exponentialRampToValueAtTime(0.001, t + 7); chain(s, filt('lowpass', 140), g, out); s.start(t, Math.random() * 3); s.stop(t + 7.2); }); },
    ocean(h, out) { const g = gain(0.42); chain(src(h, 'brown'), filt('lowpass', 900), g, out); lfo(h, 0.085, 0.34, g.gain); const g2 = gain(0.04); chain(src(h, 'pink'), filt('highpass', 2500), g2, out); lfo(h, 0.085, 0.035, g2.gain); },
    river(h, out) { const g = gain(0.5); chain(src(h, 'pink'), filt('bandpass', 900, 0.6), g, out); lfo(h, 0.3, 0.06, g.gain); chain(src(h, 'white'), filt('highpass', 3200), gain(0.05), out); every(h, 90, 400, () => burst(out, 0.05, 1500 + Math.random() * 2500, 0.03, 'bandpass')); },
    fire(h, out) { chain(src(h, 'brown'), filt('lowpass', 420), gain(0.42), out); every(h, 35, 260, () => burst(out, 0.012 + Math.random() * 0.03, 1400 + Math.random() * 2000, 0.06 + Math.random() * 0.32)); every(h, 1500, 5000, () => { for (let i = 0; i < 4; i++) setTimeout(() => !h.stopped && burst(out, 0.02, 2500, 0.25), i * 40); }); },
    forest(h, out) { const g = gain(0.22); const f = filt('lowpass', 700); chain(src(h, 'pink'), f, g, out); lfo(h, 0.05, 0.12, g.gain); every(h, 1200, 5200, () => { const base = 2400 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const o = tone(out, base, 0.09, 0.05, 'sine', i * 0.13); o.frequency.setValueAtTime(base, AU.ctx.currentTime + i * 0.13); o.frequency.linearRampToValueAtTime(base * (1.25 + Math.random() * 0.3), AU.ctx.currentTime + i * 0.13 + 0.08); } }); },
    cafe(h, out) { chain(src(h, 'brown'), filt('bandpass', 450, 0.8), gain(0.5), out); const g = gain(0.08); chain(src(h, 'pink'), filt('bandpass', 1400, 2.5), g, out); lfo(h, 2.3, 0.05, g.gain); every(h, 1800, 7000, () => { tone(out, 2300 + Math.random() * 1400, 0.5, 0.035, 'sine'); }); },
    wind(h, out) { const f = filt('bandpass', 420, 0.5), g = gain(0.55); chain(src(h, 'pink'), f, g, out); lfo(h, 0.07, 220, f.frequency); lfo(h, 0.05, 0.3, g.gain); },
    piano(h, out) {
      const rv = reverb(), wet = gain(0.38), dry = gain(0.6); rv.connect(wet); wet.connect(out); dry.connect(out);
      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
      const play = (f, v) => { const bus = gain(1); bus.connect(dry); bus.connect(rv); tone(bus, f, 3.6, v, 'sine'); tone(bus, f * 2, 1.4, v * 0.18, 'triangle'); };
      every(h, 900, 2300, () => { const i = Math.floor(Math.random() * scale.length); play(scale[i], 0.16); if (Math.random() < 0.35) play(scale[Math.max(0, i - 2)] / 2, 0.1); });
    },
  };

  AU.play = (id, o = {}) => {
    if (!AU.ensure()) { SJ.toast('Этот браузер не поддерживает звук'); return null; }
    AU.stop(0.6);
    const h = { id, nodes: [], timers: [], stopped: false, out: gain(0) };
    h.out.connect(AU.master);
    BUILD[id] && BUILD[id](h, h.out);
    const t = AU.ctx.currentTime; h.out.gain.setValueAtTime(0, t); h.out.gain.linearRampToValueAtTime(o.level ?? 1, t + 1.6);
    AU.cur = h; AU.onchange && AU.onchange();
    if (o.timerMin) h.timers.push(setTimeout(() => AU.stop(3), o.timerMin * 60000));
    return h;
  };
  AU.stop = (fade = 1) => {
    const h = AU.cur; if (!h) return;
    AU.cur = null; h.stopped = true; h.timers.forEach(clearTimeout);
    try { const t = AU.ctx.currentTime; h.out.gain.cancelScheduledValues(t); h.out.gain.setValueAtTime(h.out.gain.value, t); h.out.gain.linearRampToValueAtTime(0, t + fade); } catch (e) {}
    setTimeout(() => { h.nodes.forEach((n) => { try { n.stop(); } catch (e) {} }); try { h.out.disconnect(); } catch (e) {} }, fade * 1000 + 100);
    AU.onchange && AU.onchange();
  };
  AU.setVolume = (v) => { AU.volume = v; if (AU.master) AU.master.gain.value = v; };
  AU.playing = () => (AU.cur ? AU.cur.id : null);

  /* звуковые подсказки для дыхания */
  AU.cue = (phase, dur) => {
    if (!SJ.state.settings.sound || !AU.ensure()) return;
    const ctx = AU.ctx, o = ctx.createOscillator(), g = gain(0), t = ctx.currentTime;
    o.type = 'sine';
    const a = phase === 'in' ? 196 : phase === 'out' ? 294 : 247, b = phase === 'in' ? 294 : phase === 'out' ? 196 : 247;
    o.frequency.setValueAtTime(a, t); o.frequency.linearRampToValueAtTime(b, t + dur);
    const v = phase === 'hold' ? 0.02 : 0.07;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.6, dur / 3)); g.gain.linearRampToValueAtTime(v * 0.6, t + dur * 0.8); g.gain.linearRampToValueAtTime(0, t + dur);
    chain(o, g, AU.master); o.start(t); o.stop(t + dur + 0.05);
  };
  AU.bell = () => {
    if (!AU.ensure()) return;
    const bus = gain(1); bus.connect(AU.master);
    [[528, 0.12, 4], [1056, 0.04, 2.5], [792, 0.05, 3]].forEach(([f, v, d]) => tone(bus, f, d, v, 'sine'));
  };

  /* озвучка медитаций встроенным синтезом речи браузера */
  AU.voice = null;
  AU.pickVoice = () => {
    if (!('speechSynthesis' in window)) return null;
    const vs = speechSynthesis.getVoices();
    const l = SJ.lang ? SJ.lang() : 'ru', re = new RegExp('^' + l, 'i');
    AU.voiceLang = l;
    return (AU.voice = vs.find((v) => re.test(v.lang) && /google|natural|online/i.test(v.name)) || vs.find((v) => re.test(v.lang)) || null);
  };
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = AU.pickVoice;
  AU.say = (text) => {
    if (!SJ.state.settings.voice || !('speechSynthesis' in window)) return false;
    const v = (AU.voice && AU.voiceLang === SJ.lang() ? AU.voice : AU.pickVoice()); if (!v) return false;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(SJ.t ? SJ.t(text) : text); u.voice = v; u.lang = v.lang; u.rate = 0.88; u.pitch = 0.95; u.volume = 0.95;
    speechSynthesis.speak(u); return true;
  };
  AU.hush = () => { try { speechSynthesis.cancel(); } catch (e) {} };
  AU.hasVoice = () => !!(AU.voice && AU.voiceLang === SJ.lang() ? AU.voice : AU.pickVoice());
})();
