/* =========================================================
   Sen Jurek — практики: дыхание, медитации, звуки
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, C = SJ.C, A = SJ.art, I = SJ.icon, E = SJ.esc, CFG = window.SJ_CONFIG;
  const APP = CFG.appName;
  const app = () => document.getElementById('app');

  /* =================== ДЫХАНИЕ =================== */
  const cycleLen = (b) => b.phases.reduce((s, p) => s + p[1], 0);
  const durOpts = (b) => { const L = cycleLen(b); return [Math.max(3, Math.round(100 / L)), Math.max(6, Math.round(200 / L))].map((n) => ({ n, sec: n * L })); };
  const exCard = (b) => `<button class="ex-card" data-go="breath/${b.id}"><div class="art">${A.blob(b.seed, b.pal, 92)}${SJ.isFav('breath', b.id) ? `<span class="fav" style="color:var(--brand-deep)">${I('heart', 'xs')}</span>` : ''}</div>${E(b.title)}<small>${Math.round(durOpts(b)[0].sec / 60)} мин</small></button>`;
  SJ.route('breathing', {
    render: () => {
      const feat = ['refocus', 'wake', 'sigh'].map((id) => C.breathing.find((b) => b.id === id));
      return `${SJ.topbar({ right: SJ.infoBtn() })}<h1 class="h1">Дыхание</h1>
        <div class="hscroll mt16">${feat.map((b) => `<button class="ex-feature" data-go="breath/${b.id}" style="background:linear-gradient(135deg,var(--brand-soft),var(--sand))"><div style="position:absolute;right:-10px;top:-14px">${A.blob(b.seed + 'f', b.pal, 150)}</div><div class="lbl">${SJ.toolIcon('breathing', 26)}<div><b>${E(b.title)}</b><small>${Math.round(durOpts(b)[0].sec / 60)} мин</small></div></div></button>`).join('')}</div>
        ${C.breathCats.map((c) => `<div class="section-title">${c.title}</div><div class="hscroll">${C.breathing.filter((b) => b.cat === c.id).map(exCard).join('')}</div>`).join('')}`;
    },
    mount() { SJ.introOnce('breath', SJ.intros.breath); },
    actions: { info: () => SJ.stories(SJ.intros.breath()) },
  });
  const phaseLabel = (p) => C.phaseName[p[0]] + (p[2] ? ` (${p[2]})` : '');
  SJ.route('breath', {
    render: (a) => {
      const b = C.breathing.find((x) => x.id === a[0]); if (!b) return '';
      const opts = durOpts(b), pr = SJ.state.breathPrefs || {}, pref = pr[b.id] || {}, sel = pref.pick || 0, custom = pref.cycles;
      return `<div class="glow"></div><div class="flex-screen">${SJ.topbar({ right: SJ.infoBtn() })}<h1 class="h1">${E(b.title)}</h1>
        <div style="display:grid;place-items:center;flex:1;min-height:200px" class="float">${A.blob(b.seed, b.pal, 210)}</div>
        <p class="muted center-t small">${E(b.text)}</p>
        <div class="card mt16" style="background:var(--surface-2);box-shadow:none;border:1.5px solid var(--line)"><div class="row" style="justify-content:space-around;align-items:flex-start">${b.phases.map((p) => `<div class="center-t small bold" style="flex:1"><div style="display:grid;place-items:center;height:30px">${I(p[0] === 'hold' ? 'circle' : p[0] === 'in' ? 'arrow-up' : 'wind', '', 1.8)}</div>${C.phaseName[p[0]]}${p[2] ? `<div class="xs faint">${E(p[2])}</div>` : ''}<div class="xs faint">${p[1]} с</div></div>`).join('')}</div></div>
        <div class="seg mt12">${opts.map((o, i) => `<button class="${sel === i ? 'on' : ''}" data-act="dur" data-i="${i}">${SJ.mmss(o.sec)}</button>`).join('')}<button class="${sel === 2 ? 'on' : ''}" data-act="custom" style="display:flex;align-items:center;justify-content:center;gap:5px">${custom ? SJ.mmss(custom * cycleLen(b)) : 'Своё время'} ${I('pencil', 'xs')}</button></div>
        <div class="bottom-cta"><div class="row"><button class="round" data-act="share">${I('share')}</button><button class="round" data-act="fav" style="${SJ.isFav('breath', b.id) ? 'background:var(--brand)' : ''}">${I('heart')}</button><button class="btn btn-dark grow" data-act="start">Начать</button></div></div></div>`;
    },
    actions: {
      info: () => SJ.stories(SJ.intros.breath()),
      dur: (t, e, r) => { const pr = (SJ.state.breathPrefs = SJ.state.breathPrefs || {}); pr[r.args[0]] = { ...(pr[r.args[0]] || {}), pick: +t.dataset.i }; SJ.save(); t.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === t)); },
      custom: (t, e, r) => {
        const b = C.breathing.find((x) => x.id === r.args[0]), L = cycleLen(b), pr = (SJ.state.breathPrefs = SJ.state.breathPrefs || {});
        const cur = (pr[b.id] && pr[b.id].cycles) || durOpts(b)[0].n;
        const curMin = Math.max(1, Math.round((cur * L) / 60));
        const label = (m) => { const n = Math.max(1, Math.round((m * 60) / L)); return { n, txt: `${m} ${SJ.plural(m, ['минута', 'минуты', 'минут'])}`, sub: `${n} ${SJ.plural(n, ['цикл', 'цикла', 'циклов'])} · точное время ${SJ.mmss(n * L)}` }; };
        const l0 = label(curMin);
        SJ.sheet(`<h3 class="h3">Своё время</h3><p class="muted small mt4">Выбери, сколько минут ты хочешь выполнять «${E(b.title)}». Время округляется до целых циклов дыхания.</p>
          <div class="center-t mt20"><div class="stat" id="cm">${l0.txt}</div><div class="small muted mt8" id="cs">${l0.sub}</div></div>
          <input type="range" class="range mt20" id="cr" min="1" max="30" step="1" value="${curMin}" style="--p:${((curMin - 1) / 29) * 100}%" aria-label="Минуты">
          <div class="row between xs bold faint mt8"><span>1 мин</span><span>30 мин</span></div>
          <button class="btn btn-dark mt24" data-act="save">Сохранить</button><button class="btn btn-ghost mt8" data-act="close">Отмена</button>`,
          { save: (bt, ev, close, ov) => { const m = +ov.querySelector('#cr').value; pr[b.id] = { pick: 2, cycles: label(m).n }; SJ.save(); close(); SJ.refresh(); } }).el.querySelector('#cr').addEventListener('input', (ev) => {
          const m = +ev.target.value, l = label(m); ev.target.style.setProperty('--p', ((m - 1) / 29) * 100 + '%');
          const ov = ev.target.closest('.sheet'); ov.querySelector('#cm').textContent = l.txt; ov.querySelector('#cs').textContent = l.sub;
        });
      },
      fav: (t, e, r) => { const on = SJ.toggleFav('breath', r.args[0]); t.style.background = on ? 'var(--brand)' : ''; SJ.toast(on ? 'Добавлено в избранное' : 'Удалено из избранного'); },
      share: (t, e, r) => { const b = C.breathing.find((x) => x.id === r.args[0]); SJ.share(`Попробуй дыхательное упражнение «${b.title}» в ${APP}: ${b.phases.map((p) => C.phaseName[p[0]].toLowerCase() + ' ' + p[1] + ' с').join(', ')}.`); },
      start: (t, e, r) => { const b = C.breathing.find((x) => x.id === r.args[0]); const p = (SJ.state.breathPrefs || {})[b.id] || {}; const n = p.pick === 2 && p.cycles ? p.cycles : durOpts(b)[p.pick === 1 ? 1 : 0].n; breathPlayer(b, n); },
    },
  });
  function breathPlayer(b, cycles) {
    const L = cycleLen(b), total = L * cycles;
    const el = document.createElement('div'); el.className = 'player';
    el.innerHTML = `<div class="glow soft"></div><div class="row" style="height:60px;gap:12px;position:relative;z-index:2"><b id="bt" style="width:48px">${SJ.mmss(total)}</b><div class="pbar grow"><i id="bp" style="width:0"></i></div><button class="icon-btn" data-x>${I('x')}</button></div>
      <div class="breath-stage"><div class="breath-ring" id="r1" style="width:300px;height:300px"></div><div class="breath-ring" id="r2" style="width:220px;height:220px;opacity:.25"></div><div class="breath-core" id="core">3</div><div class="breath-label" id="bl">Приготовься</div><div class="breath-sub" id="bs">${E(b.title)}</div></div>
      <div class="ctrl-row" style="position:relative;z-index:2"><button class="round ${SJ.state.settings.sound ? '' : 'off'}" data-snd aria-label="Звук">${I(SJ.state.settings.sound ? 'volume-2' : 'volume-x')}</button><button class="round ${SJ.state.settings.vibration ? '' : 'off'}" data-vib aria-label="Вибрация">${I('vibrate')}</button><span class="spacer"></span><button class="round dark" data-pp aria-label="Пауза">${I('pause')}</button></div>`;
    app().appendChild(el);
    SJ.audio.ensure();
    const core = el.querySelector('#core'), lbl = el.querySelector('#bl'), sub = el.querySelector('#bs'), bt = el.querySelector('#bt'), bp = el.querySelector('#bp'), r1 = el.querySelector('#r1'), r2 = el.querySelector('#r2');
    let paused = false, t0 = performance.now() + 3000, pausedAt = 0, raf = 0, lastPhase = -1, done = false, elapsedSec = 0;
    const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (paused) return;
      const el_ = (now - t0) / 1000;
      if (el_ < 0) { core.textContent = Math.ceil(-el_); core.style.transform = 'scale(1)'; return; }
      elapsedSec = Math.min(total, el_);
      if (el_ >= total) return finish();
      bt.textContent = SJ.mmss(total - el_); bp.style.width = (el_ / total) * 100 + '%';
      let tc = el_ % L, idx = 0; while (tc >= b.phases[idx][1]) { tc -= b.phases[idx][1]; idx++; }
      const p = b.phases[idx], prog = tc / p[1];
      const globalIdx = Math.floor(el_ / L) * 100 + idx;
      if (globalIdx !== lastPhase) { lastPhase = globalIdx; lbl.textContent = phaseLabel(p); SJ.audio.cue(p[0], p[1]); SJ.vibrate(p[0] === 'in' ? 40 : p[0] === 'out' ? [20, 60, 20] : 10); }
      // масштаб круга: вдох — растём, выдох — уменьшаемся, задержка — держим
      let prevScale = 1; for (let k = 0; k < idx; k++) { const q = b.phases[k]; if (q[0] === 'in') prevScale = Math.min(1.95, prevScale + (k === 0 ? 0.75 : 0.15)); if (q[0] === 'out') prevScale = 1; }
      let s = prevScale;
      if (p[0] === 'in') s = prevScale + (idx === 0 ? 0.75 : 0.15) * ease(prog);
      else if (p[0] === 'out') s = prevScale - (prevScale - 1) * ease(prog);
      core.style.transform = `scale(${s.toFixed(3)})`; r1.style.transform = `scale(${(0.7 + s * 0.3).toFixed(3)})`; r2.style.transform = `scale(${(0.6 + s * 0.45).toFixed(3)})`;
      core.textContent = Math.ceil(p[1] - tc);
    };
    raf = requestAnimationFrame(frame);
    const close = () => { cancelAnimationFrame(raf); el.remove(); };
    SJ.onLeave(close);
    const log = () => { if (elapsedSec >= 20) { SJ.state.breathing.push({ id: b.id, ts: Date.now(), seconds: Math.round(elapsedSec) }); SJ.save(); } };
    function finish() {
      if (done) return; done = true; cancelAnimationFrame(raf); elapsedSec = total; log(); SJ.audio.bell(); SJ.vibrate([60, 80, 60]);
      SJ.completeTask('breathing');
      el.innerHTML = `<div class="glow"></div><div class="flex-screen" style="position:relative;z-index:2"><div style="height:50px"></div><h2 class="h2">Молодец 💪</h2><p class="h4 mt8">Чувствуешь себя лучше? Ты только что закончил «${E(b.title)}».</p>
        <div style="flex:1;display:grid;place-items:center"><div style="width:230px;height:230px;border-radius:50%;background:var(--surface);display:grid;place-items:center;box-shadow:var(--shadow)">${A.blob(b.seed, b.pal, 150)}</div></div>
        <div class="row" style="justify-content:center;gap:12px"><button class="round" data-share>${I('share')}</button><button class="round" data-fav style="${SJ.isFav('breath', b.id) ? 'background:var(--brand)' : ''}">${I('heart')}</button></div>
        <button class="btn btn-dark mt20" data-fin>Закончить упражнение</button><button class="btn btn-ghost mt8" data-rep>Повторить упражнение</button></div>`;
    }
    el.addEventListener('click', (e) => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-x')) { if (!done) log(); close(); }
      if (t.hasAttribute('data-pp')) { paused = !paused; if (paused) pausedAt = performance.now(); else t0 += performance.now() - pausedAt; t.innerHTML = I(paused ? 'play' : 'pause'); lbl.textContent = paused ? 'Пауза' : lbl.textContent; }
      if (t.hasAttribute('data-snd')) { const s = (SJ.state.settings.sound = !SJ.state.settings.sound); SJ.save(); t.classList.toggle('off', !s); t.innerHTML = I(s ? 'volume-2' : 'volume-x'); }
      if (t.hasAttribute('data-vib')) { const v = (SJ.state.settings.vibration = !SJ.state.settings.vibration); SJ.save(); t.classList.toggle('off', !v); if (!navigator.vibrate) SJ.toast('Вибрация работает только на телефонах'); }
      if (t.hasAttribute('data-share')) SJ.share(`Я только что сделал дыхательное упражнение «${b.title}» в ${APP} 🌿`);
      if (t.hasAttribute('data-fav')) { const on = SJ.toggleFav('breath', b.id); t.style.background = on ? 'var(--brand)' : ''; }
      if (t.hasAttribute('data-fin')) { close(); SJ.afterActivity('__back'); }
      if (t.hasAttribute('data-rep')) { close(); breathPlayer(b, cycles); }
    });
  }

  /* =================== МЕДИТАЦИИ =================== */
  const medDur = (m) => m.steps.reduce((s, x) => s + x[0], 0);
  SJ.route('meditations', {
    render: () => `${SJ.topbar({ right: SJ.infoBtn() })}<h1 class="h1">Медитации</h1>
      <div class="card row mt16"><span style="font-size:30px">🎧</span><div class="grow"><b class="small">Текст на экране и голос браузера</b><div class="xs muted mt4">Подсказки появляются на экране. Если в системе есть русский голос, их можно слушать — включается на странице медитации.</div></div></div>
      ${C.medCats.map((c) => `<div class="section-title">${c.title}</div><div class="hscroll">${C.meditations.filter((m) => m.cat === c.id).map((m) => `<button class="ex-card" data-go="meditation/${m.id}"><div class="art">${A.swirl(m.id, m.pal, 96)}</div>${E(m.title)}<small>${Math.round(medDur(m) / 60)} мин</small></button>`).join('')}</div>`).join('')}`,
    mount() { SJ.introOnce('med', SJ.intros.med); },
    actions: { info: () => SJ.stories(SJ.intros.med()) },
  });
  const soundSheet = (cur, onPick) => SJ.sheet(`<div class="row between"><h3 class="h3">Звуки</h3><button class="icon-btn" data-act="close">${I('x')}</button></div>
    <div class="row mt12">${I('volume-x', 'sm')}<input type="range" class="range grow" min="0" max="100" value="${Math.round(SJ.audio.volume * 100)}" style="--p:${Math.round(SJ.audio.volume * 100)}%" id="vol">${I('volume-2', 'sm')}</div>
    <div class="list mt12" style="box-shadow:none">${[['', 'Нет', '🔇'], ...C.sounds.filter((s) => s.id !== 'storm').map((s) => [s.id, s.title, s.emo])].map((s) => `<button class="item" data-act="p" data-id="${s[0]}"><span style="font-size:22px">${s[2]}</span><span class="label">${s[1]}</span><span style="width:22px;height:22px;border-radius:50%;border:2px solid var(--line-2);display:grid;place-items:center;${cur === s[0] ? 'background:#1F1F1F;border-color:#1F1F1F;color:var(--brand)' : ''}">${cur === s[0] ? I('check', 'xs', 3) : ''}</span></button>`).join('')}</div>`,
    { p: (t, e, close) => { close(); onPick(t.dataset.id); } }).el.querySelector('#vol').addEventListener('input', (e) => { SJ.audio.setVolume(e.target.value / 100); e.target.style.setProperty('--p', e.target.value + '%'); });
  SJ.route('meditation', {
    render: (a) => {
      const m = C.meditations.find((x) => x.id === a[0]); if (!m) return '';
      const snd = SJ._medSound || '', s = C.sounds.find((x) => x.id === snd);
      const voiceOk = SJ.audio.hasVoice();
      return `<div class="glow"></div><div class="flex-screen">${SJ.topbar({ right: `<button class="icon-btn" data-act="fav" style="${SJ.isFav('med', m.id) ? 'color:var(--brand-deep)' : ''}">${I('heart', '', SJ.isFav('med', m.id) ? 2.6 : 1.9)}</button>` })}<h1 class="h1">${E(m.title)}</h1>
        <div style="display:grid;place-items:center;flex:1;min-height:200px" class="float">${A.swirl(m.id, m.pal, 200)}</div>
        <div class="list" style="background:var(--surface-2);box-shadow:none;border:1.5px solid var(--line)"><div class="item"><span class="label">Длительность</span><span class="val">${SJ.fmtDur(medDur(m))}</span></div>
        <button class="item" data-act="snd"><span class="label">Фоновый звук</span><span class="tag" style="background:var(--surface)">${s ? s.emo + ' ' + s.title : 'Нет'}</span></button>
        <div class="item"><span class="label">Голосовое сопровождение<span class="sub">${voiceOk ? 'Озвучка встроенным голосом браузера' : 'Русский голос не найден в системе — будут подсказки на экране'}</span></span>${SJ.switchHTML('voice', SJ.state.settings.voice && voiceOk, voiceOk ? '' : 'disabled')}</div>
        <div class="item" style="display:block"><b>Узнать больше</b><p class="small muted mt4">${E(m.text)}</p></div></div>
        <div class="bottom-cta"><button class="btn btn-dark" data-act="start">Начать</button></div></div>`;
    },
    actions: {
      fav: (t, e, r) => { const on = SJ.toggleFav('med', r.args[0]); SJ.toast(on ? 'Добавлено в избранное' : 'Удалено из избранного'); SJ.refresh(); },
      snd: () => soundSheet(SJ._medSound || '', (id) => { SJ._medSound = id; SJ.refresh(); }),
      voice: (t) => { SJ.state.settings.voice = t.checked; SJ.save(); },
      start: (t, e, r) => medPlayer(C.meditations.find((x) => x.id === r.args[0])),
    },
  });
  function medPlayer(m) {
    const total = medDur(m), starts = []; let acc = 0; m.steps.forEach((s) => { starts.push(acc); acc += s[0]; });
    const el = document.createElement('div'); el.className = 'player';
    el.style.background = 'linear-gradient(170deg,var(--brand-soft),var(--bg) 55%,var(--sand))';
    el.innerHTML = `<div class="row" style="height:60px"><button class="icon-btn" data-x>${I('x')}</button></div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:26px"><div id="mart" style="transition:transform 6s ease-in-out">${A.swirl(m.id, m.pal, 170)}</div><p class="h3" id="mtxt" style="min-height:96px;max-width:330px;line-height:1.45;transition:opacity .6s">Устройся поудобнее…</p></div>
      <h2 class="h3">${E(m.title)}</h2><div class="pbar mt12"><i id="mp" style="width:0"></i></div><div class="row between small bold faint mt8"><span id="me">00:00</span><span>${SJ.mmss(total)}</span></div>
      <div class="ctrl-row mt16"><button class="center-t small bold faint" data-snd style="width:70px"><div style="display:grid;place-items:center">${I('music')}</div>Звуки</button><span class="spacer"></span><button class="round dark" data-pp>${I('pause')}</button></div>`;
    app().appendChild(el);
    if (SJ._medSound) SJ.audio.play(SJ._medSound, { level: 0.7 });
    const txt = el.querySelector('#mtxt'), mp = el.querySelector('#mp'), me = el.querySelector('#me'), art = el.querySelector('#mart');
    let elapsed = 0, last = -1, paused = false, done = false, prevT = performance.now(), raf = 0;
    const show = (i) => { txt.style.opacity = 0; setTimeout(() => { txt.textContent = m.steps[i][1]; txt.style.opacity = 1; }, 500); SJ.audio.say(m.steps[i][1]); art.style.transform = `scale(${i % 2 ? 1.08 : 0.96}) rotate(${i * 8}deg)`; };
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = (now - prevT) / 1000; prevT = now; if (paused) return;
      elapsed += dt; if (elapsed >= total) return finish();
      mp.style.width = (elapsed / total) * 100 + '%'; me.textContent = SJ.mmss(elapsed);
      let i = 0; while (i < starts.length - 1 && elapsed >= starts[i + 1]) i++;
      if (i !== last) { last = i; show(i); }
    };
    setTimeout(() => (raf = requestAnimationFrame((n) => { prevT = n; frame(n); })), 1200);
    const stop = () => { cancelAnimationFrame(raf); SJ.audio.hush(); if (SJ._medSound && SJ.audio.playing() === SJ._medSound) SJ.audio.stop(1.5); };
    const close = () => { stop(); el.remove(); };
    SJ.onLeave(close);
    const log = () => { if (elapsed >= 30) { SJ.state.meditations.push({ id: m.id, ts: Date.now(), seconds: Math.round(elapsed) }); SJ.save(); } };
    function finish() {
      if (done) return; done = true; elapsed = total; stop(); log(); SJ.audio.bell(); SJ.completeTask('meditation');
      el.innerHTML = `<div class="flex-screen"><div style="height:50px"></div><h2 class="h2">Молодец 💪</h2><p class="h4 mt8">Чувствуешь себя лучше? Ты только что закончил «${E(m.title)}».</p>
        <div style="flex:1;display:grid;place-items:center"><div style="width:230px;height:230px;border-radius:50%;background:var(--surface);display:grid;place-items:center;box-shadow:var(--shadow)">${A.swirl(m.id, m.pal, 150)}</div></div>
        <div class="row" style="justify-content:center;gap:12px"><button class="round" data-share>${I('share')}</button><button class="round" data-fav style="${SJ.isFav('med', m.id) ? 'background:var(--brand)' : ''}">${I('heart')}</button></div>
        <button class="btn btn-dark mt20" data-fin>На сегодня достаточно</button><button class="btn btn-ghost mt8" data-rep>Повторить медитацию</button></div>`;
    }
    el.addEventListener('click', (e) => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-x')) { if (!done) log(); close(); }
      if (t.hasAttribute('data-pp')) { paused = !paused; t.innerHTML = I(paused ? 'play' : 'pause'); if (paused) SJ.audio.hush(); }
      if (t.hasAttribute('data-snd')) soundSheet(SJ.audio.playing() || '', (id) => { SJ._medSound = id; if (id) SJ.audio.play(id, { level: 0.7 }); else SJ.audio.stop(); });
      if (t.hasAttribute('data-share')) SJ.share(`Я только что прошёл медитацию «${m.title}» в ${APP} 🧘`);
      if (t.hasAttribute('data-fav')) { const on = SJ.toggleFav('med', m.id); t.style.background = on ? 'var(--brand)' : ''; }
      if (t.hasAttribute('data-fin')) { close(); SJ.afterActivity('__back'); }
      if (t.hasAttribute('data-rep')) { close(); medPlayer(m); }
    });
  }

  /* =================== ЗВУКИ =================== */
  SJ.route('sounds', {
    render: () => {
      const cur = SJ.audio.playing();
      return `${SJ.topbar({ right: SJ.infoBtn() })}<h1 class="h1">Успокаивающие звуки</h1><p class="muted mt8 small">Звуки создаются прямо в приложении и звучат бесконечно. Поставь таймер сна, чтобы они затихли сами.</p>
        <div class="section-title">Звук</div>
        <div class="pick-grid two" style="gap:12px">${C.sounds.map((s) => `<button class="card tap" style="text-align:left;padding:16px;${cur === s.id ? 'outline:2.5px solid var(--ink)' : ''}" data-act="tog" data-id="${s.id}"><div style="font-size:46px;line-height:1">${s.emo}</div><div class="h4 mt12">${E(s.title)}</div><div class="xs mt4 ${cur === s.id ? 'bold' : 'faint'}">${cur === s.id ? '▮▮▮ Сейчас играет' : s.tags.map((t) => '#' + t).join(', ')}</div></button>`).join('')}</div>
        <div style="height:90px"></div>`;
    },
    mount(el, a, q) {
      SJ.introOnce('sounds', SJ.intros.sounds);
      if (q.play && SJ.audio.playing() !== q.play) { SJ.audio.play(q.play); setTimeout(() => SJ.refresh(), 50); }
    },
    actions: {
      info: () => SJ.stories(SJ.intros.sounds()),
      tog: (t) => { const id = t.dataset.id; if (SJ.audio.playing() === id) SJ.audio.stop(); else { SJ.audio.play(id); SJ.markActive(); SJ.state.sounds.push({ id, ts: Date.now() }); SJ.state.sounds = SJ.state.sounds.slice(-200); SJ.save(); } SJ.refresh(); },
    },
  });
  /* мини-плеер, который виден во всём приложении, пока играет звук */
  SJ.updateMini = () => {
    const root = app(); if (!root) return;
    let mp = root.querySelector('.mini-player');
    const id = SJ.audio.playing(), r = SJ.parse();
    const hide = !id || root.querySelector('.player') || ['meditation', 'breath', 'splash', 'lock', 'chat'].includes(r.name);
    if (hide) { if (mp) mp.remove(); return; }
    const s = C.sounds.find((x) => x.id === id);
    const tab = SJ.current && SJ.current.def.tab;
    const html = `<span style="width:44px;height:44px;border-radius:14px;background:var(--brand-soft);display:grid;place-items:center;font-size:24px">${s.emo}</span><button class="grow" style="text-align:left" data-mini="open"><div class="bold">${E(s.title)}</div><div class="xs faint">${SJ._sleepAt ? 'Затихнет в ' + SJ.fmtTime(SJ._sleepAt) : s.tags.map((t) => '#' + t).join(', ')}</div></button>
      <button class="icon-btn" data-mini="timer" aria-label="Таймер сна">${I('timer')}</button><button class="icon-btn" data-mini="fav" style="${SJ.isFav('sound', id) ? 'color:var(--brand-deep)' : ''}" aria-label="В избранное">${I('heart', '', SJ.isFav('sound', id) ? 2.8 : 1.9)}</button><button class="icon-btn dark" data-mini="stop" aria-label="Остановить">${I('pause')}</button>`;
    if (!mp) { mp = document.createElement('div'); mp.className = 'mini-player'; mp.dataset.keep = '1'; root.appendChild(mp); mp.addEventListener('click', onMini); }
    mp.classList.toggle('above-tabs', !!tab); mp.innerHTML = html;
  };
  function onMini(e) {
    const b = e.target.closest('[data-mini]'); if (!b) return;
    const k = b.dataset.mini, id = SJ.audio.playing();
    if (k === 'open') SJ.go('sounds');
    if (k === 'stop') { SJ.audio.stop(); clearTimeout(SJ._sleepT); SJ._sleepAt = 0; if (SJ.parse().name === 'sounds') SJ.refresh(); }
    if (k === 'fav') { const on = SJ.toggleFav('sound', id); SJ.toast(on ? 'Добавлено в избранное' : 'Удалено из избранного'); SJ.updateMini(); }
    if (k === 'timer') SJ.menu(b, [15, 30, 45, 60, 0].map((m) => ({ label: m ? m + ' минут' : 'Без таймера', icon: 'timer', fn: () => { clearTimeout(SJ._sleepT); SJ._sleepAt = m ? Date.now() + m * 60000 : 0; if (m) SJ._sleepT = setTimeout(() => { SJ.audio.stop(4); SJ._sleepAt = 0; }, m * 60000); SJ.updateMini(); SJ.toast(m ? `Звук затихнет через ${m} минут` : 'Таймер выключен'); } })));
  }
  SJ.audio.onchange = () => setTimeout(SJ.updateMini, 0);
})();
