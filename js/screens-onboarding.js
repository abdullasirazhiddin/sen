/* =========================================================
   Sen — онбординг: заставка, дыхание, знакомство, квиз, отчёт, вход через Google
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, C = SJ.C, A = SJ.art, I = SJ.icon, E = SJ.esc, CFG = window.SJ_CONFIG;
  const APP = CFG.appName;

  /* ---------- охранник маршрутов ---------- */
  const OPEN = ['splash', 'breathe', 'welcome', 'ob-intro', 'ob-name', 'ob-birth', 'ob-hello', 'quiz', 'ob-loading', 'ob-report', 'ob-account', 'legal', 'notice'];
  SJ.guard = (r) => {
    const st = SJ.state;
    if (r.name === 'lock' || r.name === 'splash') return null;
    if (st.settings.pinEnabled && st.settings.pinHash && !SJ._unlocked) return 'lock?next=' + encodeURIComponent(r.path || 'plan');
    if (!st.onboarded && !OPEN.includes(r.name)) return 'splash';
    // режима без входа нет: записи хранятся только в Google Диске пользователя
    if (st.onboarded && !OPEN.includes(r.name) && !FREE.includes(r.name) && SJ.needAccount()) return SJ.signedIn() ? 'connect' : 'ob-account';
    return null;
  };
  const FREE = ['connect', 'notice'];
  /* нужен вход через Google с доступом к Google Диску? (открытый двойным щелчком файл — без проверки) */
  SJ.needAccount = () => /^https?:$/.test(location.protocol) && !(SJ.signedIn() && (SJ.state.client || {}).provider === 'google' && SJ.syncOn && SJ.syncOn());

  const progress = (i) => {
    const total = C.quiz.length + 5;
    return `<div class="ob-top"><button class="icon-btn" data-back>${I('chevron-left', '', 2.2)}</button><div class="ob-progress"><div class="bar"><i style="width:${Math.round((i / total) * 100)}%"></i></div></div>${SJ.langPill()}</div>`;
  };

  /* ---------- Заставка ---------- */
  SJ.route('splash', {
    cls: 'center flush',
    render: () => `<div class="glow soft"></div><div>${A.logo(96)}</div><div class="logo-word mt16" style="font-size:26px">${E(APP.toLowerCase())}</div>`,
    mount() {
      const t = setTimeout(() => {
        const st = SJ.state;
        if (CFG.notice && CFG.notice.enabled && !SJ._noticeShown) return SJ.reset('notice');
        if (st.settings.pinEnabled && st.settings.pinHash && !SJ._unlocked) return SJ.reset('lock?next=plan');
        SJ.reset(st.onboarded ? 'plan' : 'breathe');
      }, 1300);
      SJ.onLeave(() => clearTimeout(t));
    },
  });

  /* ---------- Служебное уведомление ---------- */
  SJ.route('notice', {
    cls: 'flush',
    render: () => {
      const n = CFG.notice;
      return `<div class="flex-screen"><div style="height:300px;background:linear-gradient(160deg,var(--brand),#DDECC8);display:grid;place-items:center;border-radius:0 0 36px 36px">${A.mascot(n.kind === 'closing' ? 0.4 : 0.75, 190)}</div>
      <div style="padding:26px 22px 0"><div class="row">${A.logo(24)}<b>${E(APP)}</b></div><h1 class="h1 mt16">${E(n.title)}</h1><p class="h4 mt12">${E(n.subtitle || '')}</p><p class="lead mt8">${E(n.text)}</p></div>
      <div class="bottom-cta" style="padding:20px 22px 26px"><button class="btn btn-dark" data-act="exp">Экспорт всех данных</button><button class="btn btn-ghost mt8" data-act="later">Экспортирую позже</button></div></div>`;
    },
    actions: {
      exp: async () => { await SJ.exportAll(); SJ.toast('Файл с данными сохранён'); },
      later: () => { SJ._noticeShown = true; SJ.reset('splash'); },
    },
  });

  /* ---------- «Сделай глубокий вдох» ---------- */
  SJ.route('breathe', {
    cls: 'flush',
    render: () => `<div class="br-stage"><div class="glow"></div>
      <div class="br-orb" id="bc"></div>
      <div class="br-text"><h1 class="br-h" id="bi">Сделай глубокий вдох.</h1><h1 class="br-h br-word" id="bw"></h1></div>
      <button class="btn btn-ghost sm br-skip" data-act="skip">Пропустить</button></div>`,
    mount(el) {
      const bi = el.querySelector('#bi'), bc = el.querySelector('#bc'), bw = el.querySelector('#bw');
      // единая временная шкала: текст → вдох (4 с) → выдох (4 с); на вдохе круг, как лёгкие, расправляется
      // и слегка выходит за края экрана, на выдохе сжимается
      const IN0 = 3000, IN = 4000, OUT = 4000, MIN = 0.2, END = IN0 + IN + OUT;
      const ease = (x) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;
      const fade = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
      const size = () => { const d = Math.round(Math.min(innerWidth, innerHeight) * 1.16); bc.style.width = bc.style.height = d + 'px'; };
      size(); addEventListener('resize', size);
      let raf = 0, done = false, word = '';
      const t0 = performance.now();
      const frame = (now) => {
        const t = now - t0;
        // 1) «Сделай глубокий вдох.»
        const io = t < 2300 ? fade(t, 0, 700) : 1 - fade(t, 2300, 2800);
        bi.style.opacity = io; bi.style.transform = `translate3d(0, ${(1 - ease(t / 700)) * 12}px, 0)`;
        // 2) круг: появляется, растёт на вдохе, уменьшается на выдохе
        let sc = MIN, co = 0;
        if (t >= IN0 - 400) {
          co = t < IN0 ? fade(t, IN0 - 400, IN0) : t < END ? 1 : 1 - fade(t, END, END + 500);
          if (t >= IN0 && t < IN0 + IN) sc = MIN + (1 - MIN) * ease((t - IN0) / IN);
          else if (t >= IN0 + IN && t < END) sc = 1 - (1 - MIN) * ease((t - IN0 - IN) / OUT);
        }
        bc.style.opacity = co; bc.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(4)})`;
        // 3) слово «Вдохни» / «Выдохни» с мягкой сменой
        const w = t < IN0 + IN ? 'Вдохни' : 'Выдохни';
        if (w !== word) { word = w; bw.textContent = w; }
        const MID = IN0 + IN;
        const wo = t < MID ? fade(t, IN0 - 200, IN0 + 300) * (1 - fade(t, MID - 300, MID)) : fade(t, MID, MID + 300) * (1 - fade(t, END - 300, END));
        bw.style.opacity = wo;
        if (t >= END + 550) { if (!done) { done = true; SJ.go('welcome', { replace: true }); } return; }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      SJ.onLeave(() => { cancelAnimationFrame(raf); removeEventListener('resize', size); });
    },
    actions: { skip: () => SJ.go('welcome', { replace: true }) },
  });
  /* ---------- Добро пожаловать ---------- */
  SJ.route('welcome', {
    cls: 'flush',
    render: () => `<div class="glow"></div><div class="flex-screen" style="padding:0 22px">
      <div class="row between" style="height:60px">${A.wordmark(26, true)}<div class="row" style="gap:4px"><button class="link bold" style="padding:8px" data-act="restore">Войти</button>${SJ.langPill(true)}</div></div>
      <div style="display:flex;justify-content:center;align-items:flex-end;gap:0;margin-top:10px;position:relative;height:250px">
        <div style="position:absolute;left:6px;top:20px">${A.blob('w1', 'sand', 84)}</div>
        <div style="position:absolute;right:4px;top:50px">${A.blob('w2', 'olive', 70)}</div>
        ${A.mascot(0.9, 230)}</div>
      <h1 class="h1 xl center-t mt16">Добро пожаловать в ${E(APP)}</h1>
      <p class="lead center-t mt12">Место, где можно выдохнуть: дыхание, дневник, медитации и поддержка — в одном приложении.</p>
      <div class="bottom-cta" style="padding-bottom:22px"><button class="btn btn-dark" data-go="ob-intro">Начать</button><button class="btn btn-ghost mt8" data-act="restore">У меня уже есть аккаунт</button>
      <p class="xs faint center-t mt12">Нажимая «Начать», ты принимаешь условия: <a href="#/legal/terms">Правила</a> и <a href="#/legal/privacy">Политика конфиденциальности</a>.</p></div></div>`,
    actions: {
      restore: () => {
        SJ.authPrepare();
        SJ.sheet(`<h3 class="h3">Вход в ${E(APP)}</h3><p class="muted mt8">Войди через тот же аккаунт Google — записи загрузятся из твоего Google Диска.</p>
          <div class="mt20">${SJ.authButtons('login')}</div>
          <p class="xs faint center-t mt12">Входя, ты принимаешь условия: <a href="#/legal/terms" data-act="doc" data-doc="terms">Правила</a> и <a href="#/legal/privacy" data-act="doc" data-doc="privacy">Политика конфиденциальности</a>.</p>`,
          {
            login: async (b, e, close) => { const who = await SJ.authWith(b.dataset.p, b, { ctx: 'login' }); if (!who) return; close(); await SJ.loginDone(who); },
            doc: (b, e, close) => { e.preventDefault(); close(); SJ.showLegal(b.dataset.doc); },
          });
      },
    },
  });

  /* ---------- Давай настроим ---------- */
  SJ.route('ob-intro', {
    render: () => `<div class="glow"></div><div class="flex-screen">${progress(1)}
      <div style="display:grid;place-items:center;position:relative;height:300px">
        <div class="card" style="position:absolute;left:0;top:30px;width:150px;transform:rotate(-6deg)"><div class="xs faint bold">Сегодня</div><div class="bold mt4" style="font-size:14px">Отпустить заботы</div><div class="xs brand-t bold">Дыхание · 2 мин</div></div>
        <div class="card" style="position:absolute;right:0;top:150px;width:160px;transform:rotate(5deg)"><div class="xs faint bold">Настроение</div><div class="mood-bar mt8"><i style="width:72%"></i></div><div class="xs mt8 bold">Хорошо 😊</div></div>
        ${A.mascot(0.78, 200)}</div>
      <h1 class="h1 center-t mt8">Давай настроим ${E(APP)} специально для тебя</h1>
      <p class="lead center-t mt12">Каждый человек уникален — приложение подстроится под твои цели и задачи.</p>
      <div class="bottom-cta"><button class="btn btn-dark" data-go="ob-name">Создать мою программу</button></div></div>`,
  });

  /* ---------- Имя ---------- */
  SJ.route('ob-name', {
    render: () => `<div class="glow soft"></div><div class="flex-screen">${progress(2)}
      <h1 class="h1 mt16">Как к тебе обращаться?</h1>
      <input class="text-input mt24" id="nm" maxlength="40" placeholder="Твоё имя" autocomplete="given-name" value="${E(SJ.state.profile.name)}">
      <div class="bottom-cta"><button class="btn btn-dark" id="save" data-act="save" ${SJ.state.profile.name ? '' : 'disabled'}>Сохранить</button></div></div>`,
    mount(el) {
      const i = el.querySelector('#nm'), b = el.querySelector('#save');
      i.addEventListener('input', () => (b.disabled = !i.value.trim()));
      i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && i.value.trim()) b.click(); });
      setTimeout(() => i.focus(), 300);
    },
    actions: { save: () => { const v = document.getElementById('nm').value.trim(); if (!v) return; SJ.state.profile.name = v; SJ.save(); SJ.go('ob-birth'); } },
  });

  /* ---------- Год рождения ---------- */
  SJ.yearWheel = {
    html: () => {
      const y = new Date().getFullYear(), years = []; for (let i = y - 12; i >= y - 90; i--) years.push(i);
      return `<div class="year-wheel"><div class="yw-band"></div><div class="yw-list" id="wheel">${years.map((v) => `<div class="yw-item" data-y="${v}">${v}</div>`).join('')}</div></div>`;
    },
    mount(el, cur, onPick) {
      const w = el.querySelector('#wheel'), items = [...w.children];
      const idx = Math.max(0, items.findIndex((x) => +x.dataset.y === +cur));
      w.scrollTop = idx * 50;
      const paint = () => { const i = SJ.clamp(Math.round(w.scrollTop / 50), 0, items.length - 1); items.forEach((x, k) => x.classList.toggle('on', k === i)); el._y = items[i] && items[i].dataset.y; if (onPick) onPick(el._y); };
      w.addEventListener('scroll', paint, { passive: true });
      items.forEach((x, k) => x.addEventListener('click', () => w.scrollTo({ top: k * 50, behavior: 'smooth' })));
      paint();
    },
  };
  SJ.age = () => { const b = +SJ.state.profile.birthYear; return b ? new Date().getFullYear() - b : null; };
  SJ.isMinor = () => { const a = SJ.age(); return a != null && a < 18; };
  SJ.route('ob-birth', {
    render: () => `<div class="glow soft"></div><div class="flex-screen">${progress(3)}
      <h1 class="h1 mt16">В каком году ты родился?</h1>
      <p class="muted mt8">Так мы подберём подходящие практики и правильно оформим согласия. Год рождения виден только тебе.</p>
      <div class="mt16">${SJ.yearWheel.html()}</div>
      <p class="small muted mt8 center-t" id="ageNote"></p>
      <div class="bottom-cta"><button class="btn btn-dark" data-act="save">Сохранить</button></div></div>`,
    mount(el) {
      const cur = +SJ.state.profile.birthYear || new Date().getFullYear() - 20;
      const note = el.querySelector('#ageNote');
      SJ.yearWheel.mount(el, cur, (y) => { const a = new Date().getFullYear() - +y; note.textContent = a < 18 ? 'Тебе меньше 18 лет — дальше понадобится согласие родителя или законного представителя.' : ''; });
    },
    actions: { save: () => { SJ.state.profile.birthYear = SJ.current.el._y; SJ.save(); SJ.go('ob-hello'); } },
  });

  SJ.route('ob-hello', {
    render: () => `<div class="glow"></div><div class="flex-screen">${progress(4)}
      <div style="display:grid;place-items:center;margin-top:10px" class="rise">${A.mascot(0.95, 230)}</div>
      <h1 class="h1 center-t mt16">Рады, что ты здесь, ${E(SJ.firstName())}!</h1>
      <p class="lead center-t mt12">Мы поможем тебе позаботиться о самочувствии. Ответь на несколько вопросов — так мы соберём программу, которая подойдёт именно тебе.</p>
      <div class="bottom-cta"><button class="btn btn-dark" data-go="quiz/0">Продолжить</button></div></div>`,
  });

  /* ---------- Квиз ---------- */
  const next = (i) => {
    let n = i + 1;
    if (n >= C.quiz.length) return SJ.go('ob-loading');
    SJ.go('quiz/' + n);
  };
  const toneBg = { soft: 'var(--brand-soft)', brand: 'var(--brand)', sand: 'var(--sand)' };
  SJ.route('quiz', {
    render: (args) => {
      const i = +args[0] || 0, q = C.quiz[i], ans = SJ.state.quiz[q.id];
      if (!q) return '';
      const top = progress(5 + i);
      if (q.type === 'single' || q.type === 'multi') {
        const multi = q.type === 'multi', sel = multi ? ans || [] : ans;
        return `<div class="glow soft"></div><div class="flex-screen">${top}<h1 class="h2 mt8">${E(q.title)}</h1>${q.sub ? `<p class="muted mt8">${E(q.sub)}</p>` : ''}
          <div class="options mt24">${q.opts.map((o) => `<button class="option ${multi ? (sel.includes(o[0]) ? 'sel' : '') : sel === o[0] ? 'sel' : ''}" data-act="opt" data-v="${E(o[0])}"><span class="emo">${o[1]}</span><span class="grow">${E(o[2])}</span>${multi ? `<span class="check">${I('check', 'xs', 3)}</span>` : ''}</button>`).join('')}</div>
          ${multi ? `<div class="bottom-cta"><button class="btn btn-dark" data-act="cont" ${sel.length ? '' : 'disabled'} id="cont">Продолжить</button></div>` : ''}</div>`;
      }
      if (q.type === 'empathy') {
        const e = C.empathy[SJ.state.quiz.feel] || C.empathy.ok;
        return `<div class="glow"></div><div class="flex-screen">${top}<div style="display:grid;place-items:center" class="rise">${A.mascot(e.mood, 210)}</div>
          <h1 class="h1 center-t mt16">${E(e.title)}</h1><p class="lead center-t mt12">${E(e.text)}</p>
          <div class="bottom-cta"><button class="btn btn-dark" data-act="cont">Продолжить</button></div></div>`;
      }
      if (q.type === 'beforeafter') {
        const li = (arr, ok) => arr.map((t) => `<div class="row mt8 small bold" style="gap:8px">${ok ? `<span style="color:var(--brand-deep)">${I('circle-check', 'sm')}</span>` : `<span class="faint">${I('x', 'sm')}</span>`}<span class="${ok ? '' : 'muted'}">${t}</span></div>`).join('');
        return `<div class="glow"></div><div class="flex-screen">${top}
          <div style="position:relative;height:330px;margin-top:6px">
            <div class="card" style="position:absolute;left:0;top:34px;width:49%;padding:14px;background:var(--surface-2);box-shadow:none;border:1.5px solid var(--line);transform:rotate(-3deg)"><div class="h4">Сейчас</div>${A.mascot(0.5, 72)}${li(['Хаос в делах', 'Цели в долгий ящик', 'Вредные привычки', 'Тревога, усталость'])}</div>
            <div class="card" style="position:absolute;right:0;top:0;width:49%;padding:14px;z-index:2;transform:rotate(2deg)"><div class="h4">Через пару недель</div>${A.mascot(0.95, 72)}${li(['Понятный день', 'Цели в работе', 'Полезные ритуалы', 'Больше покоя', 'Время для себя'], true)}</div>
          </div>
          <h1 class="h1 center-t">Мы тебя слышим! Давай сделаем жизнь легче</h1>
          <div class="bottom-cta"><button class="btn btn-dark" data-act="cont">Продолжить</button></div></div>`;
      }
      if (q.type === 'features') {
        const f = [['sparkles', 'Персональная программа', 'Задания на каждый день по твоим целям'], ['wind', 'Больше 50 практик', 'Дыхание, медитации, звуки, аффирмации'], ['chart-no-axes-column', 'Инсайты о настроении', 'Графики и еженедельные обзоры'], ['mind', 'ИИ-собеседник ' + CFG.assistantName, 'Выслушает и подскажет практику · с 18 лет'], ['life-buoy', 'Первая помощь', 'Быстрые техники для трудных моментов'], ['lock', 'Приватно', 'Дневник, заметки и ответы на тесты хранятся только на твоём устройстве']];
        return `<div class="glow"></div><div class="flex-screen">${top}<h1 class="h1 center-t mt8">Что тебя ждёт в ${E(APP)}</h1>
          <div class="card mt24">${f.map((x, k) => `<div class="row ${k ? 'mt16' : ''}">${A.dotIcon(x[0])}<div class="grow"><div class="bold">${x[1]}</div><div class="small muted">${x[2]}</div></div></div>`).join('')}</div>
          <div class="bottom-cta"><button class="btn btn-dark" data-act="cont">Продолжить</button></div></div>`;
      }
      if (q.type === 'statement') {
        const art = { s1: A.calendar(130), s2: A.blob('st2', 'ink', 120), s3: A.clipboard(120), s4: A.moon(120) }[q.id];
        return `<div class="glow soft"></div><div class="flex-screen">${top}<h1 class="h2 center-t mt8">Ты согласен с утверждением?</h1>
          <div class="card mt24" style="background:${toneBg[q.tone]};box-shadow:none;padding:28px 22px;text-align:center"><div class="h3" style="font-size:20px;line-height:1.4;color:#1F1F1F">${E(q.text)}</div><div style="display:grid;place-items:center;margin-top:24px">${art}</div></div>
          <div class="bottom-cta"><div class="btn-pair"><button class="btn btn-dark" data-act="yn" data-v="no">Нет</button><button class="btn btn-dark" data-act="yn" data-v="yes">Да</button></div></div></div>`;
      }
      if (q.type === 'goodbye') {
        const tiles = [['Беспорядок', 'layout-grid'], ['Нехватка времени', 'clock'], ['Рассеянность', 'sparkles'], ['Подавленность', 'cloud-rain']];
        return `<div class="glow"></div><div class="flex-screen">${top}<div class="pick-grid two mt16">${tiles.map((t) => `<div class="card flat" style="position:relative;text-align:center;padding:16px 10px"><div class="xs bold faint">${t[0]}</div><div style="display:grid;place-items:center;height:92px;color:var(--ink-3)">${I(t[1], 'xl')}</div><span style="position:absolute;right:10px;bottom:10px;width:28px;height:28px;border-radius:50%;background:#1F1F1F;color:var(--brand);display:grid;place-items:center">${I('x', 'xs', 3)}</span></div>`).join('')}</div>
          <h1 class="h1 center-t mt32">Скажи «пока» стрессу — ${E(APP)} поможет</h1>
          <div class="bottom-cta"><button class="btn btn-dark" data-act="cont">Продолжить</button></div></div>`;
      }
      return '';
    },
    mount(el) {
      // обработчики живут в actions
    },
    actions: {
      opt: (t, e, r) => {
        const i = +r.args[0], q = C.quiz[i], v = t.dataset.v;
        if (q.type === 'multi') {
          let a = SJ.state.quiz[q.id] || [];
          if (v === 'none') a = a.includes('none') ? [] : ['none'];
          else { a = a.filter((x) => x !== 'none'); a = a.includes(v) ? a.filter((x) => x !== v) : [...a, v]; }
          SJ.state.quiz[q.id] = a; SJ.save();
          t.parentElement.querySelectorAll('.option').forEach((o) => o.classList.toggle('sel', a.includes(o.dataset.v)));
          document.getElementById('cont').disabled = !a.length;
          return;
        }
        SJ.state.quiz[q.id] = v; if (q.id === 'gender') SJ.state.profile.gender = v; SJ.save();
        t.parentElement.querySelectorAll('.option').forEach((o) => o.classList.toggle('sel', o === t));
        SJ.vibrate(8);
        setTimeout(() => next(i), 260);
      },
      cont: (t, e, r) => next(+r.args[0]),
      yn: (t, e, r) => { const i = +r.args[0]; SJ.state.quiz[C.quiz[i].id] = t.dataset.v; SJ.save(); next(i); },
    },
  });

  /* ---------- Профиль по ответам ---------- */
  SJ.quizProfile = (answers) => {
    const a = answers || SJ.state.quiz, dims = { stress: [], sleep: [], activity: [], relations: [], focus: [], resilience: [] };
    C.quiz.forEach((q) => {
      if (!q.dim || a[q.id] == null) return;
      if (q.type === 'statement') dims[q.dim].push(a[q.id] === 'yes' ? 3 : 0);
      else { const o = q.opts.find((x) => x[0] === a[q.id]); if (o && o[3] != null) dims[q.dim].push(o[3]); }
    });
    const well = {};
    for (const k in dims) { const v = dims[k]; well[k] = v.length ? 1 - v.reduce((s, x) => s + x, 0) / v.length / 3 : 0.6; }
    const stressIdx = 1 - (well.stress * 0.6 + well.resilience * 0.4);
    const level = stressIdx >= 0.6 ? 'Высокий' : stressIdx >= 0.35 ? 'Средний' : 'Низкий';
    const goals = new Set();
    if (well.sleep < 0.55) goals.add('sleep');
    if (well.activity < 0.55) goals.add('activity');
    if (well.relations < 0.55) goals.add('relations');
    if (well.focus < 0.55) goals.add('productivity');
    if (well.stress < 0.6 || well.resilience < 0.55) goals.add('stress');
    (a.improve || []).forEach((x) => { if (x === 'productive' || x === 'discipline') goals.add('productivity'); if (x === 'active') goals.add('activity'); if (x === 'mindful') goals.add('stress'); });
    if (!goals.size) goals.add('stress');
    return {
      well, stressIdx, level, goals: [...goals].slice(0, 4),
      radar: [{ label: 'Фокус', value: well.focus }, { label: 'Активность', value: well.activity }, { label: 'Отношения', value: well.relations }, { label: 'Стойкость', value: well.resilience }, { label: 'Сон', value: well.sleep }],
    };
  };

  /* ---------- Загрузка ---------- */
  SJ.route('ob-loading', {
    cls: 'center',
    render: () => `<div class="glow"></div><div style="position:relative;width:180px;height:180px"><svg viewBox="0 0 100 100" width="180" height="180" style="transform:rotate(-90deg)"><circle cx="50" cy="50" r="44" fill="none" stroke="var(--line-2)" stroke-width="6"/><circle id="ring" cx="50" cy="50" r="44" fill="none" stroke="#1F1F1F" stroke-width="6" stroke-linecap="round" stroke-dasharray="276.5" stroke-dashoffset="276.5"/></svg><div style="position:absolute;inset:0;display:grid;place-items:center">${A.logo(64)}</div></div>
      <div class="stat mt24" id="pct">0%</div><p class="lead mt8" id="stage">Анализируем твои ответы…</p>`,
    mount(el) {
      const ring = el.querySelector('#ring'), pct = el.querySelector('#pct'), stage = el.querySelector('#stage');
      if (document.documentElement.dataset.theme === 'dark') ring.setAttribute('stroke', '#B0D382');
      let p = 0;
      const iv = setInterval(() => {
        p = Math.min(100, p + 1 + Math.random() * 2.2);
        ring.style.strokeDashoffset = 276.5 * (1 - p / 100); pct.textContent = Math.round(p) + '%';
        stage.textContent = p < 34 ? 'Анализируем твои ответы…' : p < 70 ? 'Подготавливаем персональное пространство…' : 'Создаём твой профиль…';
        if (p >= 100) { clearInterval(iv); setTimeout(() => SJ.go('ob-report', { replace: true }), 500); }
      }, 70);
      SJ.onLeave(() => clearInterval(iv));
    },
  });

  /* ---------- Личный отчёт ---------- */
  // кривая напряжения: геометрия в пикселях как у остальных графиков, подписи — HTML-плашки единого размера
  const stressCurve = (level) => {
    const W = SJ.chartW(), H = W > 320 ? 160 : 150, k = W / 300;
    const s = level === 'Высокий' ? 22 : level === 'Средний' ? 48 : 72, gy = H - 34, x0 = 12, x1 = W - 12;
    const d = `M${x0} ${s} C ${Math.round(90 * k)} ${s + 10}, ${Math.round(150 * k)} ${gy - 8}, ${x1} ${gy}`;
    const pc = (v, of) => ((v / of) * 100).toFixed(2) + '%';
    return `<div class="stress-chart"><svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block"><defs><linearGradient id="scg" x1="0" x2="1"><stop offset="0" stop-color="#E8B9A3"/><stop offset=".55" stop-color="#E9E1D2"/><stop offset="1" stop-color="#B0D382"/></linearGradient></defs>
      <path d="${d} L${x1} ${H - 8} L${x0} ${H - 8} Z" fill="url(#scg)" opacity=".9"/>
      <path d="${d}" fill="none" stroke="#1F1F1F" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="${x0 + 4}" cy="${s + 1}" r="6" fill="#1F1F1F" stroke="#fff" stroke-width="2.5"/><circle cx="${x1 - 4}" cy="${gy}" r="6" fill="#B0D382" stroke="#1F1F1F" stroke-width="2.5"/></svg>
      <span class="sc-pill" style="left:${pc(x0 + 16, W)};top:${pc(s - 30, H)}">Сейчас</span>
      <span class="sc-pill" style="right:${pc(16, W)};top:${pc(gy - 38, H)}">Цель программы</span></div>`;
  };
  SJ.route('ob-report', {
    render: () => {
      const p = SJ.quizProfile();
      return `<div class="glow"></div>${SJ.topbar({ back: false, right: SJ.langPill() })}
        <p class="muted bold">Личный отчёт для ${E(SJ.firstName())}</p>
        <h1 class="h1 mt8">Как понимать стресс и снижать его уверенно</h1>
        <p class="lead mt12">Мы внимательно изучили твои ответы и собрали программу, которая соответствует твоим целям.</p>
        <div class="card mt24"><div class="row between"><b>Уровень напряжения сейчас</b><span class="chip static ${p.level === 'Высокий' ? 'sel' : 'brand'}">${p.level}</span></div><div class="mt16">${stressCurve(p.level)}</div>
          <p class="small muted mt12">${p.level === 'Высокий' ? 'Похоже, напряжения сейчас много. Регулярные короткие практики помогают его снижать — начнём с малого.' : p.level === 'Средний' ? 'Напряжение заметно, но ты уже хорошо справляешься. Практики помогут укрепить спокойствие.' : 'Ты неплохо справляешься со стрессом. Программа поможет сохранить это состояние.'}</p></div>
        <div class="card mt16"><b>Колесо жизненного баланса</b><div class="mt16">${SJ.chart.radar(p.radar, 280)}</div>
          <p class="small muted mt8">Так твои ответы отражаются на разных сферах жизни. Ближайшие недели мы будем бережно работать над теми, где сейчас меньше всего ресурса.</p></div>
        <div class="card mt16"><b>Твои цели</b><div class="chips mt12">${p.goals.map((g) => { const x = C.goals.find((y) => y.id === g); return `<span class="chip static brand">${x.emo} ${x.label}</span>`; }).join('')}</div></div>
        <div class="card mt16"><b>Всё нужное — в одном приложении</b>
          ${[['sparkles', 'Персональная программа на 14 дней'], ['wind', 'Дыхание, медитации и звуки для сна'], ['notebook-pen', 'Умный дневник и трекер настроения'], ['chart-no-axes-column', 'Инсайты и статистика']].map((x) => `<div class="row mt12">${A.dotIcon(x[0])}<span class="bold small">${x[1]}</span></div>`).join('')}</div>
        <p class="xs faint mt16">${E(APP)} — приложение для заботы о себе. Оно не заменяет консультацию врача или психотерапевта.</p>
        <div class="bottom-cta"><button class="btn btn-dark" data-act="start">Начать мою программу</button></div>`;
    },
    actions: {
      start: () => {
        const p = SJ.quizProfile(), st = SJ.state;
        st.program.goals = p.goals; st.program.startedAt = Date.now(); st.program.id = 'my';
        st.profileRadar = p.radar; st.stressLevel = p.level; SJ.save(true);
        SJ.go('ob-account');
      },
    },
  });

  /* ---------- Профиль клиента: контакт и согласия ---------- */
  const finishOnboarding = () => { const st = SJ.state; st.onboarded = true; SJ.save(true); SJ.reset('plan'); };
  SJ.route('ob-account', {
    render: () => {
      const st = SJ.state, c = st.client || {}, minor = SJ.isMinor(), signed = SJ.signedIn(), had = !!(c.consents && c.consents.pd && signed);
      const gate = st.onboarded && !signed, later = st.onboarded && signed; // gate — профиль без входа (из прежней версии): войти обязательно
      const doc = (path, label) => `<a href="#/${path}" data-act="doc" data-doc="${path}">${label}</a>`;
      const box = (id, html, req, on) => `<label class="consent"><input type="checkbox" id="${id}" ${req ? 'data-req' : ''} ${on ? 'checked' : ''}><span class="cbox">${I('check', 'xs', 3)}</span><span class="small">${html}</span></label>`;
      const cs = c.consents || {};
      return `<div class="glow soft"></div><div class="flex-screen">${gate ? SJ.topbar({ back: false, right: SJ.langPill() }) : later ? SJ.topbar() : progress(C.quiz.length + 5)}
        <h1 class="h1 mt8">${gate ? 'Войди через Google' : later ? `Профиль ${E(APP)}` : 'Сохрани свой профиль'}</h1>
        <p class="muted mt8" data-sync-note>${gate ? `Теперь ${E(APP)} хранит записи только в твоём Google Диске. Войди через Google — записи с этого устройства перенесутся туда и будут доступны на всех твоих устройствах.` : syncNoteText()}</p>
        ${signed ? `<div class="auth-who mt20"><span class="auth-ic auth-${c.provider}">${SJ.providerLogo(c.provider)}</span><span class="grow"><b>Вход через ${SJ.providerName(c.provider)}</b><span class="small muted" translate="no">${E(c.email || c.authName || '')}</span></span><button class="link small" data-act="switch">Сменить</button></div>` : ''}
        <div class="consents mt20">
          ${box('c-docs', `Я прочитал(а) и принимаю документы: ${doc('legal/terms', 'Правила')} и ${doc('legal/privacy', 'Политика конфиденциальности')}`, true, had)}
          ${box('c-pd', `Согласен(на) на обработку персональных данных — имя, год рождения, email аккаунта, язык и страна — и на хранение моих записей в моём Google Диске, в том числе за пределами Казахстана (${doc('legal/consent', 'текст согласия')})`, true, had)}
          ${minor ? box('c-parent', 'Мой родитель или законный представитель прочитал документы и даёт согласие (или я сам(а) — законный представитель)', true, had && cs.parent) : ''}
          ${box('c-news', 'Хочу получать новости и полезные материалы Sen Jurek (по желанию)', false, had && cs.news)}
        </div>
        <div class="bottom-cta">${signed ? `<button class="btn btn-dark" data-act="save">${later ? 'Сохранить' : 'Сохранить и начать'}</button>` : SJ.authButtons('auth')}</div></div>`;
    },
    mount(el) {
      if (!(SJ.state.onboarded && !SJ.signedIn())) SJ.authPrepare().then(() => { const n = el.querySelector('[data-sync-note]'); if (n) n.textContent = SJ.t ? SJ.t(syncNoteText()) : syncNoteText(); });
      el.addEventListener('change', (e) => { const l = e.target.closest('.consent'); if (l && e.target.checked) l.classList.remove('need'); });
    },
    actions: {
      doc: (t) => SJ.showLegal(t.dataset.doc.split('/')[1]),
      auth: async (t) => {
        if (!consentsOk()) return;
        const news = !!SJ.current.el.querySelector('#c-news').checked;
        const gate = SJ.state.onboarded && !SJ.signedIn();
        const who = await SJ.authWith(t.dataset.p, t, { ctx: 'auth', news, later: !!SJ.state.onboarded, gate });
        if (!who) return;
        SJ.applyIdentity(who);
        if (!SJ.state.profile.name && who.name) SJ.state.profile.name = who.name;
        saveProfile();
      },
      save: () => { if (consentsOk()) saveProfile(); },
      switch: () => SJ.signOutFlow(),
    },
  });
  /* обязательные согласия отмечены? Если нет — подсветить их */
  function consentsOk() {
    const el = SJ.current.el, miss = [...el.querySelectorAll('[data-req]')].filter((x) => !x.checked);
    miss.forEach((x) => { const l = x.closest('.consent'); l.classList.remove('need'); void l.offsetWidth; l.classList.add('need'); });
    if (miss.length) { SJ.toast('Отметь обязательные согласия'); SJ.vibrate && SJ.vibrate(30); }
    return !miss.length;
  }
  /* согласия, отмеченные на экране (или переданные после возвращения со страницы Google) */
  SJ.saveConsents = ({ news }) => {
    const st = SJ.state, now = new Date().toISOString(), minor = SJ.isMinor();
    const old = (st.client && st.client.consents) || {};
    st.client.consents = {
      docs: SJ.LEGAL_VERSION, docsAt: old.docs === SJ.LEGAL_VERSION && old.docsAt ? old.docsAt : now, pd: old.pd || now,
      parent: minor ? old.parent || now : '', news: news ? old.news || now : '', ai: st.chatAiConsent || '',
    };
    st.client.withdrawn = false; st.client.syncedFp = '';
    SJ.save(true);
    SJ.syncClient && SJ.syncClient();
  };
  function saveProfile() {
    const st = SJ.state;
    SJ.saveConsents({ news: SJ.current.el.querySelector('#c-news').checked });
    if (SJ.syncOn && SJ.syncOn()) SJ.sync.run();
    if (st.onboarded && SJ.needAccount()) SJ.reset(SJ.signedIn() ? 'connect' : 'ob-account'); // вошли без доступа к Google Диску
    else if (st.onboarded) { SJ.toast('Профиль сохранён'); SJ.back('account'); } else finishOnboarding();
  }
  function syncNoteText() {
    return SJ.syncAvailable && SJ.syncAvailable()
      ? `Войди через Google — записи, заметки с аудио, тесты и колесо баланса сохранятся в скрытой папке ${APP} в твоём Google Диске и появятся на других устройствах после входа. Мы эти записи не видим.`
      : 'Войди через удобный сервис — так сохранятся имя, год рождения и настройки, и ты сможешь войти с другого устройства. Дневник, заметки и ответы на тесты остаются только на этом устройстве.';
  }

  /* ---------- PIN-блокировка ---------- */
  SJ.route('lock', {
    cls: 'center',
    render: () => `<div class="glow soft"></div><div class="lock-icon">${I('lock', 'lg')}</div><h1 class="h2 mt20">Введи PIN-код</h1><p class="muted mt8">${E(APP)} защищён паролем</p>
      <div class="pin-dots" id="dots">${'<i></i>'.repeat(4)}</div>
      <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-act="k" data-k="${n}">${n}</button>`).join('')}<button class="ghost" data-act="forgot" style="font-size:13px">Забыл?</button><button data-act="k" data-k="0">0</button><button class="ghost" data-act="del">${I('arrow-right', '', 2)}</button></div>`,
    mount(el) { el._pin = ''; el.querySelector('.keypad .ghost:last-child').innerHTML = '⌫'; },
    actions: {
      k: async (t, e, r) => {
        const el = SJ.current.el; if (el._pin.length >= 4) return;
        el._pin += t.dataset.k; paint(el);
        if (el._pin.length === 4) {
          const h = await SJ.sha(el._pin);
          if (h === SJ.state.settings.pinHash) { SJ._unlocked = true; SJ.reset(r.query.next || 'plan'); }
          else { const d = el.querySelector('#dots'); d.classList.add('err'); SJ.vibrate([30, 40, 30]); setTimeout(() => { d.classList.remove('err'); el._pin = ''; paint(el); }, 450); }
        }
      },
      del: () => { const el = SJ.current.el; el._pin = el._pin.slice(0, -1); paint(el); },
      forgot: async () => {
        const ok = await SJ.confirm({ title: 'Сбросить PIN?', text: SJ.syncOn && SJ.syncOn() ? 'Восстановить PIN нельзя. Можно удалить записи с этого устройства и начать заново — копия в Google Диске останется, и после входа через Google записи вернутся.' : 'Восстановить PIN нельзя — данные хранятся только на устройстве. Можно удалить все данные и начать заново.', ok: 'Удалить данные и начать заново', cancel: 'Отмена' });
        if (ok) { await SJ.resetAll(); SJ._unlocked = true; SJ.reset('splash'); }
      },
    },
  });
  function paint(el) { el.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('on', i < el._pin.length)); }
})();
