/* =========================================================
   Sen Jurek — основные разделы: План, Изучить, График, Обзор
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, C = SJ.C, A = SJ.art, I = SJ.icon, E = SJ.esc, CFG = window.SJ_CONFIG;
  const APP = CFG.appName, BOT = CFG.assistantName;

  /* ---------------- Задачи дня ---------------- */
  SJ.todayChallenge = () => {
    const goals = SJ.state.program.goals || [];
    const pool = C.challenges.filter((c) => goals.includes(c.goal));
    return SJ.pickBy(pool.length ? pool : C.challenges, 'ch' + SJ.today());
  };
  function breathFor(goals, seed) {
    const cat = goals.includes('sleep') && new Date().getHours() >= 18 ? 'night' : goals.includes('productivity') ? 'focus' : goals.includes('activity') ? 'energy' : 'calm';
    const pool = C.breathing.filter((b) => b.cat === cat);
    return SJ.pickBy(pool.length ? pool : C.breathing, seed);
  }
  function makeTask(type, key) {
    const st = SJ.state, goals = st.program.goals || [], T = C.taskTypes[type];
    const base = { key: type, type, label: T.label, icon: T.icon, min: T.min };
    switch (type) {
      case 'mood': return { ...base, title: 'Отметь, как ты себя чувствуешь', go: 'mood' };
      case 'journal': { const q = SJ.pickBy(C.journalQuestions, 'jq' + key); return { ...base, title: q, go: 'journal-edit/new?q=' + encodeURIComponent(q) }; }
      case 'tests': { const t = SJ.pickBy(C.tests, 't' + key); return { ...base, title: `Пройди тест «${t.title}»`, go: 'test/' + t.id }; }
      case 'breathing': { const b = breathFor(goals, 'b' + key); return { ...base, title: b.title, go: 'breath/' + b.id }; }
      case 'quotes': { const q = SJ.pickBy(C.quotes, 'q' + key); return { ...base, title: '3 вдохновляющие цитаты на сегодня', sub: q.title, go: 'quote/' + q.id + '?daily=1' }; }
      case 'affirmations': { const a = SJ.pickBy(C.affirmations, 'a' + key); return { ...base, title: 'Прочти 3 поддерживающие аффирмации', sub: a.title, go: 'affirm/' + a.id + '?daily=1' }; }
      case 'challenges': return { ...base, title: SJ.todayChallenge().text, go: 'challenges' };
      case 'articles': { const unread = C.articles.filter((x) => !st.read.includes(x.id)); const a = SJ.pickBy(unread.length ? unread : C.articles, 'ar' + key); return { ...base, title: a.title, go: 'article/' + a.id }; }
      case 'meditation': { const pool = C.meditations.filter((m) => (goals.includes('sleep') ? m.cat === 'sleep' : goals.includes('stress') ? ['hard', 'well'].includes(m.cat) : true)); const m = SJ.pickBy(pool.length ? pool : C.meditations, 'm' + key); return { ...base, title: m.title, go: 'meditation/' + m.id }; }
    }
    return base;
  }
  SJ.todayTasks = () => {
    const st = SJ.state, key = SJ.today(), pg = st.program;
    const secSeen = st.seen.securityVideo, withSec = !secSeen || SJ.dayKey(secSeen) === key;
    // колесо жизненного баланса — раз в 30 дней после последней оценки
    const balLast = Math.max(st.createdAt || 0, ...(st.balance || []).map((b) => b.ts));
    if (st.onboarded && Date.now() - balLast >= 30 * 864e5 && st.seen.balanceDay !== key) { st.seen.balanceDay = key; SJ.save(); }
    const withBal = st.seen.balanceDay === key;
    const sig = JSON.stringify([pg.id, pg.tasksPerDay, pg.enabled, pg.goals, withSec ? 'sec' : '', withBal ? 'bal' : '']);
    let day = st.tasks[key];
    if (day && day.sig === sig) return day;
    const prog = C.programs.find((p) => p.id === pg.id) || C.programs[0];
    const enabled = Object.keys(C.taskTypes).filter((t) => pg.enabled[t]);
    let rest = [];
    prog.focus.forEach((t) => { if (enabled.includes(t) && t !== 'journal' && !rest.includes(t)) rest.push(t); });
    const r = SJ.seeded(key + prog.id);
    rest = rest.concat(enabled.filter((t) => !rest.includes(t) && t !== 'journal').sort(() => r() - 0.5));
    // тесты — не чаще раза в неделю
    const lastTest = Math.max(0, ...st.tests.map((t) => t.ts));
    if (Date.now() - lastTest < 6 * 864e5) rest = rest.filter((t) => t !== 'tests').concat(rest.includes('tests') ? ['tests'] : []);
    const dayIdx = Math.floor((Date.now() - pg.startedAt) / 864e5);
    const k = Math.min(2, rest.length);
    if (k) { const head = rest.slice(0, 3), tail = rest.slice(3); const rot = dayIdx % head.length; rest = head.slice(rot).concat(head.slice(0, rot), tail); }
    const order = (enabled.includes('journal') ? ['journal'] : []).concat(rest);
    const list = order.slice(0, Math.max(1, Math.min(pg.tasksPerDay, order.length))).map((t) => makeTask(t, key));
    if (withBal) list.unshift({ key: 'balance', type: 'balance', label: 'Раз в месяц · ~3 мин', icon: 'target', min: 3, water: 2, title: 'Колесо жизненного баланса', go: 'balance?from=plan' });
    if (withSec) list.unshift({ key: 'security', type: 'security', label: 'Для изучения · видео', icon: 'shield-check', min: 1, title: (CFG.security && CFG.security.title) || APP + ' заботится о твоей безопасности', go: 'security' });
    day = { sig, list, done: (day && day.done) || {} };
    st.tasks[key] = day;
    const keys = Object.keys(st.tasks).sort(); while (keys.length > 60) delete st.tasks[keys.shift()];
    SJ.save();
    return day;
  };

  /* ---------------- Быстрое добавление (кнопка +) ---------------- */
  SJ.quickAdd = () => {
    const items = [['mood', 'Настроение', 'mood'], ['journal', 'Умный дневник', 'journal-edit/new'], ['notebook', 'Заметка', 'note-edit/new'], ['breathing', 'Дыхание', 'breathing'], ['meditation', 'Медитация', 'meditations'], ['chat', 'Поговорить', 'chat']];
    SJ.sheet(`<h3 class="h3">Что добавим?</h3><div class="tool-grid mt20" style="grid-template-columns:repeat(3,1fr)">${items.map((x) => `<button class="tool" data-act="g" data-p="${x[2]}"><span class="sq">${x[0] === 'chat' ? A.logo(34) : SJ.toolIcon(x[0], 36)}</span>${x[1]}</button>`).join('')}</div>
      <button class="btn btn-light mt24" data-act="g" data-p="firstaid">${SJ.toolIcon('firstaid', 22)} Первая помощь</button>`,
      { g: (t, e, close) => { close(); SJ.go(t.dataset.p); } });
  };
  const tabActs = { quickAdd: () => SJ.go('mood') };

  /* ---------------- ПЛАН (главная) ---------------- */
  const COACH = [
    { target: '.home-top .pill-btn', title: 'Встречай ' + BOT, text: 'Поделись мыслями, попроси совета или просто поговори — как с другом. Ассистент всегда под рукой.', radius: 999 },
    { target: '.home-top .streak-badge', title: 'Твой стрик', text: 'Выполняй хотя бы одно задание в день — и твоё дерево будет расти. Задания пополняют запас воды, он спасает стрик, если пропустишь день.', radius: 999 },
    { target: '#tasksBlock', title: 'Твой план на сегодня', text: 'Все задания на сегодня. Выполняй их по порядку — кольцо вокруг круга будет заполняться.', radius: 22, pad: 6 },
    { target: '.tabbar [data-go="insights"]', title: 'Инсайты из твоих записей', text: 'Отмечай настроение и выполняй задания — здесь появятся графики и еженедельные обзоры.', radius: 18, pad: 4 },
  ];
  function greet() { const h = new Date().getHours(); return h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер'; }
  SJ.untilTomorrow = () => {
    const n = new Date(), next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), s = Math.max(0, Math.floor((next - n) / 1000));
    return SJ.pad(Math.floor(s / 3600)) + ':' + SJ.pad(Math.floor(s / 60) % 60) + ':' + SJ.pad(s % 60);
  };
  SJ.dayProgress = (key = SJ.today()) => { const d = SJ.state.tasks[key]; if (!d) return { done: 0, total: 0 }; return { done: d.list.filter((t) => d.done[t.key]).length, total: d.list.length }; };

  /* ---- круг на главной: печать приветствия → кольцо прогресса → «Инсайты дня» ---- */
  /* кольцо прогресса — сплошное, толстое, внешний край совпадает с краем круга (268 / 2 = 134) */
  const RING = { r: 121, w: 26 }, RING_C = 2 * Math.PI * RING.r;
  function ringSVG() {
    return `<svg class="hero-ring" viewBox="0 0 268 268" aria-hidden="true"><g transform="rotate(-90 134 134)">
      <circle class="track" cx="134" cy="134" r="${RING.r}" fill="none" stroke-width="${RING.w}"/>
      <circle class="arc" cx="134" cy="134" r="${RING.r}" fill="none" stroke-width="${RING.w}" stroke-linecap="butt" style="stroke-dasharray:0 ${RING_C.toFixed(2)}"/></g></svg>`;
  }
  /* Все анимации круга идут через JS (Web Animations + requestAnimationFrame),
     поэтому остаются плавными, даже если в системе включено «уменьшение анимации» */
  const setArc = (arc, p) => {
    arc.setAttribute('stroke-linecap', p > 0.001 && p < 0.999 ? 'round' : 'butt');
    arc.style.strokeDasharray = `${(RING_C * Math.min(1, Math.max(0, p))).toFixed(2)} ${RING_C.toFixed(2)}`;
  };
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function runHero(el, play, welcome) {
    const wrap = el.querySelector('.hero-wrap'); if (!wrap) return Promise.resolve();
    const circle = wrap.querySelector('.hero-circle'), msg = wrap.querySelector('.hero-msg'), cur = wrap.querySelector('.hero-cursor'), btn = wrap.querySelector('.hero-btn');
    const ring = wrap.querySelector('.hero-ring'), arc = ring.querySelector('.arc');
    let stop = false, skip = false;
    SJ.onLeave(() => { stop = true; });
    const wait = (ms) => new Promise((res) => { const t0 = Date.now(); const tick = () => (stop || skip || Date.now() - t0 >= ms ? res() : setTimeout(tick, 30)); tick(); });
    const anim = (node, kf, ms, easing = 'ease') => new Promise((res) => {
      if (stop || !node.animate) return res();
      const a = node.animate(kf, { duration: ms, easing, fill: 'forwards' });
      a.onfinish = res; a.oncancel = res;
    });
    const clear = (node) => node.getAnimations && node.getAnimations().forEach((a) => a.cancel());
    // плавное заполнение кольца от p0 до p1
    const fill = (p0, p1, ms) => new Promise((res) => {
      const t0 = performance.now();
      const step = (now) => {
        if (stop) return res();
        const k = Math.min(1, (now - t0) / ms); setArc(arc, p0 + (p1 - p0) * easeInOut(k));
        if (k < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    // курсор-кружок
    let cx = 0, cy = 0;
    const moveCursor = (x, y, jump) => {
      const to = `translate(${(x - 6).toFixed(1)}px, ${(y - 6).toFixed(1)}px)`;
      if (jump || !cur.animate) { clear(cur); cur.style.transform = to; }
      else { const from = `translate(${(cx - 6).toFixed(1)}px, ${(cy - 6).toFixed(1)}px)`; clear(cur); cur.style.transform = to; cur.animate([{ transform: from }, { transform: to }], { duration: 90, easing: 'linear' }); }
      cx = x; cy = y;
    };
    const cursorFade = (on) => { cur.style.opacity = on ? 1 : 0; if (cur.animate) cur.animate([{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], { duration: 400, easing: 'ease' }); };
    // печать текста по буквам
    const type = async (text) => {
      text = SJ.t(text); // буквы печатаются по одной — переводим строку заранее
      clear(msg); msg.classList.add('in');
      msg.innerHTML = '<div class="tw" translate="no">' + text.split(' ').map((w) => `<span class="w">${[...w].map((ch) => `<span class="ch">${E(ch)}</span>`).join('')}</span>`).join('<span class="ch sp"> </span>') + '</div>';
      const chars = [...msg.querySelectorAll('.ch')], cr = () => circle.getBoundingClientRect();
      if (!chars.length) return;
      const f = chars[0].getBoundingClientRect(), c0 = cr();
      moveCursor(f.left - c0.left - 2, f.top + f.height / 2 - c0.top, true);
      cursorFade(true); let lastY = null;
      await wait(420);
      for (const ch of chars) {
        if (stop || skip) break;
        ch.classList.add('on'); if (ch.animate) ch.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
        const r = ch.getBoundingClientRect(), c = cr(), y = r.top + r.height / 2 - c.top;
        moveCursor(r.right - c.left + 6, y, lastY !== null && Math.abs(y - lastY) > 6); lastY = y;
        await wait(ch.classList.contains('sp') ? 70 : 50);
      }
      chars.forEach((ch) => ch.classList.add('on'));
      await wait(280); cursorFade(false);
    };
    // плавное исчезновение текста
    const hideMsg = async () => {
      await anim(msg, [{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: 'translateY(-6px) scale(.98)', filter: 'blur(3px)' }], 750);
      msg.classList.remove('in'); clear(msg);
    };
    const showBtn = async () => {
      btn.classList.add('on');
      await anim(btn, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.9)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], 750, 'cubic-bezier(.2,.8,.2,1)');
    };
    const finale = async () => {
      if (stop) return;
      if (SJ._ringDay !== SJ.today()) { SJ._ringPrev = undefined; SJ._ringDay = SJ.today(); }
      const { done, total } = SJ.dayProgress();
      const allDone = total > 0 && done >= total;
      if (allDone && !play && (SJ._ringPrev ?? -1) >= total) { await showBtn(); return; }
      const from = play ? 0 : Math.min(SJ._ringPrev ?? 0, done) / (total || 1), to = total ? done / total : 0;
      setArc(arc, from);
      // кольцо плавно проявляется…
      ring.classList.add('on');
      await anim(ring, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(1)' }], 900, 'cubic-bezier(.2,.8,.2,1)');
      if (stop) return;
      // …и постепенно заполняется
      if (to > from) { await wait(150); await fill(from, to, 1300); }
      if (stop) return;
      SJ._ringPrev = done;
      if (allDone) {
        await wait(500); if (stop) return;
        await anim(ring, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.04)' }], 700);
        ring.classList.remove('on'); clear(ring);
        if (!stop) await showBtn();
      }
    };
    circle.addEventListener('click', () => { if (!btn.classList.contains('on')) skip = true; });
    return (async () => {
      if (play) {
        SJ._heroPlayed = true;
        const name = (SJ.firstName() || '').split(/\s+/)[0];
        await wait(400);
        const first = welcome ? `Добро пожаловать, ${name}!` : `${greet()}, ${name}!`;
        for (const text of [first, 'Расслабься и перезагрузись']) {
          if (stop || skip) break;
          await type(text); await wait(1200);
          await hideMsg();
        }
        if (skip) { skip = false; cursorFade(false); if (msg.classList.contains('in')) await hideMsg(); }
      }
      await finale();
    })();
  }

  SJ.route('plan', {
    tab: 'plan',
    cls: 'plan-screen',
    render: () => {
      const day = SJ.todayTasks(), streak = SJ.streakNow();
      const firstOpen = day.list.findIndex((t) => !day.done[t.key]);
      const mins = day.list.reduce((s, t) => s + (t.min || 2), 0);
      const tasks = day.list.map((t, i) => {
        const done = !!day.done[t.key], cur = i === firstOpen;
        return `<div class="task ${done ? 'done' : ''} ${cur ? 'current' : ''}"><span class="dot">${done ? I('check', 'xs', 3.2) : ''}</span>
          <div class="card tap" data-go="${E(t.go)}"><div class="row" style="align-items:flex-start">${SJ.taskIcon(t) ? `<span class="t-ic tool">${SJ.taskIcon(t)}</span>` : `<span class="t-ic">${I(t.icon)}</span>`}<div class="grow"><div class="bold t-title" style="font-size:15px;line-height:1.3">${E(t.title)}</div><div class="t-type ${SJ.toolTone(t.type)}">${E(t.sub ? t.label + ' · ' + t.sub : t.label)}</div></div>${t.type === 'security' && !done ? `<span style="width:34px;height:34px;border-radius:50%;background:var(--brand);color:#1F1F1F;display:grid;place-items:center;flex:none">${I('play', 'xs')}</span>` : ''}</div>
          ${cur ? `<button class="btn btn-dark md mt16" data-go="${E(t.go)}">${t.type === 'security' ? 'Смотреть' : 'Начать здесь'}</button>` : ''}</div></div>`;
      }).join('');
      return `<div class="glow"></div><div class="plan-grid"><div class="plan-left">
        <div class="home-top"><span style="width:64px"></span><button class="pill-btn" data-go="chat">Поговори с ${E(BOT)} ${A.lupil(24)}</button><button class="streak-badge" data-go="streak" aria-label="Стрик">${I('sprout', 'sm')}${streak}</button></div>
        <div class="hero"><div class="hero-wrap"><div class="hero-circle">${ringSVG()}<div class="hero-msg"></div><span class="hero-cursor"></span>
          <button class="btn btn-dark sm hero-btn" data-go="day-insight/${SJ.today()}">${I('sparkles', 'sm')} Инсайты дня</button></div></div></div></div>
        <div class="plan-right" id="tasksBlock"><button class="section-title" id="tasksTitle" style="width:100%" data-go="program"><span>Сегодняшние задачи</span><span class="more">~${mins} мин ${I('chevron-right', 'xs')}</span></button>
        ${firstOpen === -1 ? `<div class="plan-timer"><span class="grow">До обновления плана осталось</span><b data-cd>${SJ.untilTomorrow()}</b></div>` : ''}
        <div class="tasks">${tasks}</div></div></div>`;
    },
    mount(el) {
      const st = SJ.state;
      const cd = el.querySelector('[data-cd]');
      if (cd) {
        const day0 = SJ.today();
        const iv = setInterval(() => { if (SJ.today() !== day0) { clearInterval(iv); SJ.refresh(); return; } cd.textContent = SJ.untilTomorrow(); }, 1000);
        SJ.onLeave(() => clearInterval(iv));
      }
      const needIntro = st.tips.home < 3;
      if (!needIntro) { runHero(el, !SJ._heroPlayed, !st.seen.welcomed && (st.seen.welcomed = 1, SJ.save(), true)); setTimeout(() => SJ.current.el === el && SJ.notifNudge(), 4500); return; }
      if (SJ._introOn) return;
      // первый вход: сначала обучение и разрешения, потом анимация приветствия
      SJ._introOn = true; let left = false;
      SJ.onLeave(() => { left = true; });
      (async () => {
        await new Promise((r) => setTimeout(r, 500));
        if (left) { SJ._introOn = false; return; }
        if (st.tips.home < 3) { await SJ.coach(COACH); st.tips.home = 9; SJ.save(); }
        SJ._introOn = false;
        if (left || SJ.current.el !== el) return;
        el.scrollTo({ top: 0, behavior: 'smooth' });
        const welcome = !st.seen.welcomed; st.seen.welcomed = 1; SJ.save();
        runHero(el, true, welcome);
        // мягкое напоминание про уведомления — после приветствия, без отдельного экрана
        setTimeout(() => SJ.current.el === el && SJ.notifNudge(), 6000);
      })();
    },
    actions: { ...tabActs },
  });

  /* ---------------- Материал о безопасности данных (видео) ---------------- */
  const SEC_SCENES = [
    ['shield-check', 'Твои записи — только твои', 'Дневник, заметки, настроение и результаты тестов хранятся на твоём устройстве, а после входа через Google — ещё и в скрытой папке в твоём Google Диске.'],
    ['eye-off', 'Никто не читает дневник', 'Мы не отправляем записи на свой сервер и не показываем их другим людям.'],
    ['lock', 'Поставь PIN-код', 'В профиле можно включить защиту паролем — приложение будет просить PIN при входе.'],
    ['download', 'Забери копию с собой', 'Экспорт данных сохраняет файл со всеми твоими записями — например, если решишь удалить свои данные.'],
    ['trash-2', 'Ты управляешь данными', 'Удалить все записи можно в любой момент — в один шаг в профиле.'],
  ];
  SJ.route('security', {
    cls: 'flush',
    render: () => '',
    mount(el) {
      const sec = CFG.security || {}, app = document.getElementById('app');
      const p = document.createElement('div'); p.className = 'vplayer';
      const top = `<div class="row" style="height:60px;padding:0 8px;flex:none"><button class="icon-btn" data-vx style="color:#fff">${I('x')}</button><b class="grow small" style="text-align:center;padding-right:44px">${E(sec.title || '')}</b></div>`;
      const markSeen = () => { if (!SJ.state.seen.securityVideo) { SJ.state.seen.securityVideo = Date.now(); SJ.save(); } if (!(SJ.state.tasks[SJ.today()] || { done: {} }).done.security) SJ.completeTask('security'); };
      if (sec.video) {
        p.innerHTML = top + `<video src="${E(sec.video)}" ${sec.poster ? `poster="${E(sec.poster)}"` : ''} controls autoplay playsinline></video>`;
        app.appendChild(p);
        const v = p.querySelector('video'); v.addEventListener('ended', markSeen); v.addEventListener('timeupdate', () => { if (v.duration && v.currentTime / v.duration > 0.6) markSeen(); });
      } else {
        const SC = 9000, total = SEC_SCENES.length * SC;
        p.innerHTML = top + `<div class="v-stage">${SEC_SCENES.map((x, i) => `<div class="v-scene" data-i="${i}"><div class="v-ic">${I(x[0], '', 1.6)}</div><h2 class="h2">${E(x[1])}</h2><p style="opacity:.75;font-size:16px;line-height:1.5;margin:0">${E(x[2])}</p></div>`).join('')}</div>
          <div class="v-bar"><div class="v-track" data-seek><i></i></div><div class="row between mt12"><span class="small bold" style="opacity:.7" data-tm>0:00 / ${Math.floor(total / 60000)}:${SJ.pad(Math.round((total % 60000) / 1000))}</span><button class="round" data-pp style="background:var(--brand);color:#1F1F1F;box-shadow:none">${I('pause')}</button></div></div>`;
        app.appendChild(p);
        const scenes = p.querySelectorAll('.v-scene'), bar = p.querySelector('.v-track i'), tm = p.querySelector('[data-tm]'), pp = p.querySelector('[data-pp]');
        let pos = 0, last = performance.now(), playing = true, cur = -1, raf = 0, ended = false;
        const fmt = (ms) => Math.floor(ms / 60000) + ':' + SJ.pad(Math.floor((ms % 60000) / 1000));
        const frame = (now) => {
          raf = requestAnimationFrame(frame);
          if (playing) pos = Math.min(total, pos + (now - last)); last = now;
          const i = Math.min(SEC_SCENES.length - 1, Math.floor(pos / SC));
          if (i !== cur) { cur = i; scenes.forEach((s, k) => s.classList.toggle('on', k === i)); }
          bar.style.width = (pos / total) * 100 + '%'; tm.textContent = fmt(pos) + ' / ' + fmt(total);
          if (pos > total * 0.6) markSeen();
          if (pos >= total && !ended) { ended = true; playing = false; pp.innerHTML = I('rotate-cw'); if (p._ended) p._ended(); }
        };
        raf = requestAnimationFrame(frame);
        p.addEventListener('click', (e) => {
          if (e.target.closest('[data-pp]')) { if (ended) { pos = 0; ended = false; cur = -1; } playing = !playing || pos === 0; pp.innerHTML = I(playing ? 'pause' : 'play'); }
          const sk = e.target.closest('[data-seek]'); if (sk) { const r = sk.getBoundingClientRect(); pos = ((e.clientX - r.left) / r.width) * total; ended = false; cur = -1; }
        });
        SJ.onLeave(() => cancelAnimationFrame(raf));
      }
      p.insertAdjacentHTML('beforeend', `<div class="v-done"><button class="btn btn-brand" data-vdone>Перейти к плану ${I('arrow-right', 'sm')}</button></div>`);
      const showDone = () => p.classList.add('ended');
      const vEl = p.querySelector('video'); if (vEl) vEl.addEventListener('ended', showDone);
      p._ended = showDone;
      p.querySelector('[data-vdone]').addEventListener('click', () => { markSeen(); SJ.afterActivity('__home'); });
      p.querySelector('[data-vx]').addEventListener('click', () => SJ.back());
      SJ.onLeave(() => p.remove());
    },
  });

  /* ---------------- Стрик ---------------- */
  const DROP = 'M12 1.5C12 1.5 3 12.2 3 19.2a9 9 0 0 0 18 0C21 12.2 12 1.5 12 1.5Z';
  function dropSVG(full, i, pop) {
    return `<svg class="drop ${pop ? 'pop' : ''}" viewBox="0 0 24 30" style="${pop ? `animation-delay:${0.25 + i * 0.08}s` : ''}" aria-hidden="true">
      <defs><linearGradient id="dg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9AD3F2"/><stop offset="1" stop-color="#3D97D3"/></linearGradient></defs>
      ${full ? `<path d="${DROP}" fill="url(#dg${i})"/><path d="M8.2 18.5c0 2.2 1.4 4 3.4 4.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".75"/>`
        : `<path d="${DROP}" fill="none" stroke="#A9CCE0" stroke-width="1.5" stroke-dasharray="3 3"/>`}</svg>`;
  }
  SJ.route('streak', {
    cls: 'white',
    render: (a, q) => {
      const s = SJ.state.streak, n = SJ.streakNow(), t = SJ.today(), w = SJ.waterNow(), frozen = s.frozen || [];
      const days = [...Array(7)].map((_, i) => SJ.addDays(t, i - 6));
      const celebrate = q.celebrate === '1', used = celebrate ? SJ._waterUsed || 0 : 0, gain = celebrate ? Math.min(w, SJ._waterGain || 0) : 0;
      if (celebrate) SJ._waterGain = 0;
      const wTxt = w >= SJ.WATER_MAX ? 'Запас полон — дерево в безопасности на 5 дней.'
        : w ? `Если пропустишь день, дерево попьёт из запаса и стрик не прервётся. Хватит на ${w} ${SJ.plural(w, ['день', 'дня', 'дней'])}.`
        : 'Выполни задание — и получишь первые капли.';
      const cell = (d) => { const on = s.days.includes(d), fz = !on && frozen.includes(d); return `<span class="c">${on ? I('check', 'xs', 3) : fz ? `<svg viewBox="0 0 24 30" width="12" height="15"><path d="${DROP}" fill="currentColor"/></svg>` : ''}</span>`; };
      return `${SJ.topbar({ back: celebrate ? false : undefined, right: `<button class="icon-btn" data-act="share">${I('share')}</button>` })}
        <div style="display:grid;place-items:center" class="${celebrate ? 'rise' : ''}">${A.tree(n, 250)}</div>
        <div class="center-t"><div class="stat" style="font-size:64px">${n}</div><div class="h3 muted mt8">${SJ.plural(n, ['день', 'дня', 'дней'])} подряд</div>
        ${celebrate ? `<p class="lead mt12">${used ? `Дерево попило из запаса воды (−${used} ${SJ.plural(used, ['капля', 'капли', 'капель'])}) — стрик сохранён! И ты снова здесь — отлично.` : 'Отлично! Ты позаботился о себе сегодня — твоё дерево подросло.'}${gain ? ` <b style="color:#2B7BB0;white-space:nowrap">+${gain} 💧</b>` : ''}</p>` : `<p class="muted mt8 small">Выполняй хотя бы одно задание в день, чтобы дерево росло.</p>`}</div>
        <div class="card mt24" style="background:var(--bg);box-shadow:none"><div class="week">${days.map((d) => { const dt = SJ.keyToDate(d); return `<div class="d ${s.days.includes(d) ? 'on' : ''} ${!s.days.includes(d) && frozen.includes(d) ? 'frozen' : ''} ${d === t ? 'today' : ''}">${SJ.WD[(dt.getDay() + 6) % 7]}${cell(d)}</div>`; }).join('')}</div></div>
        <div class="pick-grid two mt12" style="grid-template-columns:1fr 1.55fr">
          <div class="card flat" style="background:var(--bg);display:flex;flex-direction:column;justify-content:space-between"><div class="row between"><span style="font-size:28px">🌳</span><span class="h2">${s.best}</span></div><div class="small bold mt8">Самое высокое дерево</div></div>
          <div class="water"><span class="wv"></span><div class="row between"><b style="font-size:15px">Запас воды</b><span class="bold" style="color:#2B7BB0">${w}/${SJ.WATER_MAX}</span></div>
            <div class="drops" style="gap:4px">${[...Array(SJ.WATER_MAX)].map((_, i) => dropSVG(i < w, i, i >= w - gain && i < w)).join('')}</div></div>
        </div>
        <div class="card flat mt12 row" style="background:var(--bg);align-items:flex-start"><span style="flex:none;color:#3D97D3">${I('info', 'sm')}</span><div class="small muted">${wTxt}<div class="mt8">Простое задание приносит <b>1 каплю</b>, большое — челлендж, медитация, тест или дневник — <b>2 капли</b>. Максимум ${SJ.WATER_MAX}. Каждый пропущенный день расходует одну.</div></div></div>
        ${celebrate ? `<div class="bottom-cta"><button class="btn btn-dark" data-act="next">Продолжить</button></div>` : ''}`;
    },
    actions: {
      share: () => { const n = SJ.streakNow(); SJ.share(`Я забочусь о себе уже ${n} ${SJ.plural(n, ['день', 'дня', 'дней'])} подряд в ${APP} 🌱`); },
      next: (t, e, r) => (r.query.next === '__home' ? SJ.reset('plan') : !r.query.next || r.query.next === '__back' ? SJ.back() : SJ.go(r.query.next, { replace: true })),
    },
  });

  /* ---------------- Моя программа ---------------- */
  SJ.route('program', {
    render: () => {
      const st = SJ.state, pg = st.program, prog = C.programs.find((p) => p.id === pg.id) || C.programs[0];
      const goals = pg.goals.map((g) => (C.goals.find((x) => x.id === g) || {}).label).filter(Boolean);
      return `${SJ.topbar({ right: `<button class="link" data-go="program-pick">Сменить</button>` })}
        <h1 class="h1">${E(prog.title)}</h1><p class="lead mt8">${E(prog.id === 'my' ? 'Персональная программа, собранная по твоим ответам.' : prog.text)}</p>
        <div class="card mt20" style="height:150px;padding:0;overflow:hidden;background:linear-gradient(120deg,var(--brand-soft),var(--surface));display:flex;align-items:center;justify-content:space-around">${A.blob(prog.id, prog.pal, 120)}${A.swirl(prog.id + 's', 'sand', 100)}</div>
        <div class="list-title">Настройки программы</div><p class="muted small" style="margin-top:-4px">Подстрой программу под свои потребности и предпочтения.</p>
        <div class="list mt12"><button class="item" data-act="perDay"><span class="label">Заданий в день</span><span class="tag">${pg.tasksPerDay} ${SJ.plural(pg.tasksPerDay, ['задание', 'задания', 'заданий'])}</span></button>
        <button class="item" data-go="goals"><span class="label">Мои цели<span class="sub">${E(goals.join(', ') || 'Не выбраны')}</span></span>${I('chevron-right', 'sm')}</button></div>
        <div class="list-title">Типы заданий</div><p class="muted small" style="margin-top:-4px">Отключи задания, которые тебе не нравятся, — программа подстроится.</p>
        <div class="list mt12">${Object.entries(C.taskTypes).map(([k, t]) => `<div class="item"><span class="ic tool">${SJ.toolIcon(k, 34)}</span><span class="label">${t.label}</span>${SJ.switchHTML('tog', pg.enabled[k], `data-k="${k}"`)}</div>`).join('')}</div>`;
    },
    actions: {
      perDay: (t) => SJ.menu(t, [1, 2, 3, 4, 5, 6].map((n) => ({ label: n + ' ' + SJ.plural(n, ['задание', 'задания', 'заданий']) + (n === SJ.state.program.tasksPerDay ? ' ✓' : ''), icon: 'circle', fn: () => { SJ.state.program.tasksPerDay = n; SJ.save(); SJ.refresh(); } }))),
      tog: (t) => {
        const en = SJ.state.program.enabled; en[t.dataset.k] = t.checked;
        if (!Object.values(en).some(Boolean)) { en[t.dataset.k] = true; t.checked = true; SJ.toast('Хотя бы один тип заданий должен остаться'); }
        SJ.save();
      },
    },
  });
  SJ.route('program-pick', {
    render: () => {
      const cur = SJ.state.program.id;
      const card = (p) => `<div class="card tap ${p.id === cur ? '' : ''}" style="padding:0;overflow:hidden" data-act="pick" data-id="${p.id}"><div style="height:130px;background:linear-gradient(135deg,var(--brand-soft),var(--sand));display:flex;align-items:center;justify-content:center;gap:10px">${A.blob(p.id + 'p', p.pal, 110)}</div>
        <div style="padding:16px"><div class="row between"><b class="h4">${E(p.title)}</b>${p.id === cur ? '<span class="badge-new">Текущая</span>' : ''}</div>${p.days ? `<div class="chips mt8"><span class="tag">${I('calendar', 'xs')} ${p.days} дней</span></div>` : ''}<p class="small muted mt8">${E(p.text)}</p></div></div>`;
      return `${SJ.topbar()}<h1 class="h1">Выбор программы</h1><p class="muted mt8">Специально для твоего ментального здоровья</p>
        <div class="list-title">Текущая программа</div>${card(C.programs.find((p) => p.id === cur) || C.programs[0])}
        <div class="list-title">Другие программы</div><div class="cards">${C.programs.filter((p) => p.id !== cur).map(card).join('')}</div>`;
    },
    actions: {
      pick: async (t) => {
        const p = C.programs.find((x) => x.id === t.dataset.id);
        if (p.id === SJ.state.program.id) return SJ.back();
        if (!(await SJ.confirm({ title: `Начать «${p.title}»?`, text: 'Задания на сегодня обновятся. Записи и прогресс сохранятся.', ok: 'Начать программу' }))) return;
        const pg = SJ.state.program; pg.id = p.id; pg.startedAt = Date.now(); if (p.goals) pg.goals = [...new Set([...p.goals, ...pg.goals])].slice(0, 4);
        SJ.save(); SJ.toast('Программа обновлена'); SJ.back();
      },
    },
  });
  SJ.route('goals', {
    render: () => `<div class="glow soft"></div><div class="flex-screen">${SJ.topbar()}<h1 class="h1">Твои цели</h1><p class="muted mt8">Выбери то, над чем хочешь работать. Задания подстроятся.</p>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;padding:24px 0"><div class="pick-grid two">${C.goals.map((g) => `<button class="pick ${SJ.state.program.goals.includes(g.id) ? 'sel' : ''}" data-act="t" data-id="${g.id}" style="min-height:110px"><span class="emo">${g.emo}</span>${g.label}</button>`).join('')}</div></div>
      <div class="bottom-cta"><button class="btn btn-dark" data-act="save">Сохранить</button></div></div>`,
    mount(el) { el._sel = [...SJ.state.program.goals]; },
    actions: {
      t: (t) => { const el = SJ.current.el, id = t.dataset.id; el._sel = el._sel.includes(id) ? el._sel.filter((x) => x !== id) : [...el._sel, id]; t.classList.toggle('sel'); },
      save: () => { const s = SJ.current.el._sel; if (!s.length) return SJ.toast('Выбери хотя бы одну цель'); SJ.state.program.goals = s; SJ.save(); SJ.toast('Цели сохранены'); SJ.back(); },
    },
  });

  /* ---------------- ИЗУЧИТЬ ---------------- */
  const tool = (ic, label, go) => `<button class="tool" data-go="${go}"><span class="sq">${SJ.toolIcon(ic, 36)}</span>${label}</button>`;
  C.collections = [
    { id: 'sleep', title: 'Не можешь уснуть?', pal: 'sky', items: [['wind', 'Дыхание 4-7-8', 'breath/478'], ['flower-2', 'Медитация «Перед сном»', 'meditation/sleep'], ['headphones', 'Звук дождя', 'sounds?play=rain'], ['newspaper', '7 привычек для хорошего сна', 'article/sleep7'], ['flower-2', 'Сканирование тела', 'meditation/bodyscan'], ['notebook', 'Выгрузи мысли перед сном', 'note-edit/new']] },
    { id: 'focus', title: 'Организуй свои приоритеты', pal: 'olive', items: [['notebook', 'Разгрузи голову в блокнот', 'note-edit/new'], ['flower-2', 'Фокус на работе', 'meditation/work'], ['wind', 'Квадратное дыхание', 'breath/box'], ['newspaper', 'Утренний ритуал', 'article/morning'], ['headphones', 'Кафе для концентрации', 'sounds?play=cafe'], ['flag', 'Сегодняшний челлендж', 'challenges']] },
    { id: 'stress', title: 'Чувствуешь стресс?', pal: 'mint', items: [['wind', 'Отпустить заботы', 'breath/release'], ['life-buoy', 'Первая помощь при стрессе', 'firstaid/stress'], ['message-circle', 'Аффирмации о спокойствии', 'affirm/stress'], ['headphones', 'Шум леса', 'sounds?play=forest'], ['flower-2', 'Когда тревожно', 'meditation/anxiety'], ['newspaper', 'Дыхание против стресса', 'article/breath3']] },
  ];
  /* «Изучить»: плитки 4 в ряд (телефон) / 6 в ряд (планшет, компьютер) по одной сетке,
     «Для тебя сейчас» и «Обнаружить» — ленты карточек со следующей карточкой «на подходе». */
  const exTile = (ic, label, go) => `<button class="ex-tile" data-go="${go}"><span class="sq">${SJ.toolIcon(ic, 36)}</span><span class="tl">${label}</span></button>`;
  const DISC = [['med', 'Зачем нужны медитации?', 'meditation'], ['breath', 'Зачем дыхательные упражнения?', 'breathing'], ['journal', 'Зачем вести умный дневник?', 'journal'], ['tests', 'Как устроены тесты?', 'tests']];
  /* подписи под плитками — в одну строку. Длинные слегка уменьшаются (до 11 px, одно длинное слово — до 10 px),
     а если и так не влезают — аккуратно переносятся на вторую строку */
  SJ.fitLabels = (root) => {
    // подписи плиток: до двух строк по словам; слово, которое не помещается целиком, — чуть мельче шрифт
    root.querySelectorAll('.ex-tile .tl').forEach((t) => {
      t.style.fontSize = ''; t.classList.remove('brk');
      const over = () => t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1;
      let fs = parseFloat(getComputedStyle(t).fontSize) || 13;
      while (over() && fs > 10.5) { fs -= 0.5; t.style.fontSize = fs + 'px'; }
      if (over()) t.classList.add('brk');
    });
    // заголовки карточек: длинное слово (часто в казахском) не рвём посередине, а чуть уменьшаем шрифт
    root.querySelectorAll('.ex-col .meta b, .ex-disc-b b').forEach((t) => {
      t.style.fontSize = ''; t.classList.add('nobr');
      let fs = parseFloat(getComputedStyle(t).fontSize) || 15;
      while (t.scrollWidth > t.clientWidth && fs > 12) { fs -= 0.5; t.style.fontSize = fs + 'px'; }
      t.classList.remove('nobr');
    });
  };
  SJ.route('explore', {
    tab: 'explore',
    cls: 'ex-screen',
    render: () => {
      const hid = SJ.state.seen.discHide || [];
      const disc = DISC.filter((x) => !hid.includes(x[0]));
      const sec = (title, body, cls = '') => `<section class="ex-sec ${cls}"><h2 class="ex-h">${title}</h2>${body}</section>`;
      return `<div class="glow soft"></div><div class="ex">
      <div class="ex-top"><h1 class="h1">Изучить</h1><button class="ex-fav" data-go="favorites" aria-label="Избранное">${I('heart')}</button></div>
      ${sec('Саморефлексия', `<div class="ex-grid">${exTile('mood', 'Трекер настроения', 'mood')}${exTile('journal', 'Умный дневник', 'journal')}${exTile('notebook', 'Блокнот', 'notes')}${exTile('tests', 'Тесты', 'tests')}${exTile('lupil', `<span translate="no">${E(BOT)}</span>`, 'chat')}</div>`)}
      ${sec('Упражнения', `<div class="ex-grid">${exTile('breathing', 'Дыхание', 'breathing')}${exTile('affirmations', 'Аффирмации', 'affirmations')}${exTile('quotes', 'Цитаты', 'quotes')}${exTile('challenges', 'Челленджи', 'challenges')}${exTile('meditation', 'Медитации', 'meditations')}${exTile('sounds', 'Звуки', 'sounds')}</div>`)}
      ${sec('Для тебя сейчас', `<div class="ex-rail ex-cols">${C.collections.map((c) => `<button class="ex-col" data-go="collection/${c.id}"><span class="art">${A.blob(c.id + 'c', c.pal, 92)}</span><span class="meta"><b>${E(c.title)}</b><span>${c.items.length} практик</span></span></button>`).join('')}</div>`)}
      ${disc.length ? sec('Обнаружить', `<div class="ex-rail ex-discs">${disc.map((x) => `<div class="ex-disc"><button class="ex-disc-x" data-act="discX" data-k="${x[0]}" aria-label="Скрыть">${I('x', 'sm')}</button><button class="ex-disc-b" data-act="disc" data-k="${x[0]}">${SJ.toolIcon(x[2], 40)}<b>${x[1]}</b></button></div>`).join('')}</div>`) : ''}
      ${sec('Другие', `<div class="ex-grid">${exTile('community', 'Сообщество', 'community')}${exTile('articles', 'Статьи', 'articles')}${exTile('firstaid', 'Первая помощь', 'firstaid')}${exTile('program', 'Программа', 'program')}</div>`)}
      </div>`;
    },
    mount(el) {
      const fit = () => SJ.fitLabels(el);
      requestAnimationFrame(() => requestAnimationFrame(fit));
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
      let rt; const onR = () => { clearTimeout(rt); rt = setTimeout(fit, 120); };
      addEventListener('resize', onR); SJ.onLeave(() => removeEventListener('resize', onR));
    },
    actions: {
      ...tabActs,
      disc: (t) => SJ.intros[t.dataset.k] && SJ.stories(SJ.intros[t.dataset.k]()),
      discX: (t) => {
        const seen = SJ.state.seen; seen.discHide = [...new Set([...(seen.discHide || []), t.dataset.k])]; SJ.save();
        const card = t.closest('.ex-disc'); card.classList.add('out');
        setTimeout(() => SJ.refresh(), 260);
      },
    },
  });
  SJ.route('collection', {
    render: (a) => {
      const c = C.collections.find((x) => x.id === a[0]); if (!c) return '';
      return `${SJ.topbar()}<div class="card" style="height:170px;display:grid;place-items:center;background:linear-gradient(140deg,var(--brand-soft),var(--sand));box-shadow:none">${A.blob(c.id + 'c', c.pal, 140)}</div>
        <h1 class="h1 mt20">${E(c.title)}</h1><p class="muted mt8">Подборка практик, которые помогут прямо сейчас.</p>
        <div class="cards mt20">${c.items.map((x) => `<button class="card tap row" style="text-align:left" data-go="${x[2]}">${A.dotIcon(x[0])}<span class="grow bold">${E(x[1])}</span>${I('chevron-right', 'sm')}</button>`).join('')}</div>`;
    },
  });

  /* ---------------- Избранное ---------------- */
  SJ.favMeta = (f) => {
    if (f.type === 'breath') { const b = C.breathing.find((x) => x.id === f.id); return b && { title: b.title, sub: 'Дыхание', icon: 'wind', go: 'breath/' + b.id }; }
    if (f.type === 'med') { const m = C.meditations.find((x) => x.id === f.id); return m && { title: m.title, sub: 'Медитация', icon: 'flower-2', go: 'meditation/' + m.id }; }
    if (f.type === 'sound') { const s = C.sounds.find((x) => x.id === f.id); return s && { title: s.title, sub: 'Звуки', icon: 'headphones', go: 'sounds?play=' + s.id }; }
    if (f.type === 'affirm' || f.type === 'quote') { const [cat, i] = f.id.split(':'); const list = f.type === 'affirm' ? C.affirmations : C.quotes; const c = list.find((x) => x.id === cat); const it = c && c.items[+i]; return it && { title: Array.isArray(it) ? it[0] : it, sub: f.type === 'affirm' ? 'Аффирмация' : 'Цитата', icon: f.type === 'affirm' ? 'message-circle' : 'quote', go: (f.type === 'affirm' ? 'affirm/' : 'quote/') + cat + '?i=' + i }; }
    if (f.type === 'article') { const a = C.articles.find((x) => x.id === f.id); return a && { title: a.title, sub: 'Статья', icon: 'newspaper', go: 'article/' + a.id }; }
    return null;
  };
  SJ.route('favorites', {
    cls: 'white',
    render: () => {
      const favs = SJ.state.favorites.map((f) => ({ f, m: SJ.favMeta(f) })).filter((x) => x.m);
      if (!favs.length) return `${SJ.topbar()}<h1 class="h1">Избранное</h1><div class="empty mt24"><div class="float">${A.logo(90, { leaf: '#93B064' })}</div><h3 class="h3" style="color:var(--ink)">Пока нет избранного</h3><p>Нажимай ♡ в упражнениях, медитациях и цитатах, которые понравились, — они появятся здесь.</p>
        <div class="tool-grid mt16" style="width:100%">${tool('affirmations', 'Аффирмации', 'affirmations')}${tool('quotes', 'Цитаты', 'quotes')}${tool('breathing', 'Дыхание', 'breathing')}${tool('meditation', 'Медитации', 'meditations')}</div></div>`;
      return `${SJ.topbar()}<h1 class="h1">Избранное</h1><div class="cards mt20">${favs.map(({ f, m }) => `<div class="card row"><span class="row-tool">${SJ.toolIcon(m.icon, 36)}</span><button class="grow" style="text-align:left" data-go="${E(m.go)}"><div class="bold" style="line-height:1.3">${E(m.title)}</div><div class="small faint">${m.sub}</div></button><button class="icon-btn" data-act="unfav" data-t="${f.type}" data-id="${E(f.id)}" style="color:var(--brand-deep)">${I('heart')}</button></div>`).join('')}</div>`;
    },
    actions: { unfav: (t) => { SJ.toggleFav(t.dataset.t, t.dataset.id); SJ.refresh(); } },
  });

  /* ---------------- ГРАФИК (лента записей) ---------------- */
  const TYPES = { mood: ['Настроение', 'mood'], journal: ['Дневник', 'journal'], note: ['Блокнот', 'notebook'], test: ['Тесты', 'tests'], breath: ['Дыхание', 'breathing'], med: ['Медитация', 'meditation'], challenge: ['Челленджи', 'challenges'], community: ['Сообщество', 'community'], insight: ['Инсайты дня', 'mind'], balance: ['Колесо баланса', 'target'] };
  // иконка типа записи: цветная иконка инструмента без плашки; для настроения — лицо по значению
  const typeIcon = (type, size, value) => (type === 'mood' ? SJ.moodIcon(value, size) : SJ.isToolIcon(TYPES[type][1]) ? SJ.toolIcon(TYPES[type][1], size) : null);
  SJ.allEntries = () => {
    const st = SJ.state, out = [];
    (st.balance || []).forEach((x) => out.push({ type: 'balance', ts: x.ts, x }));
    Object.entries(st.tasks).forEach(([k, d]) => { if (d.list && d.list.length && d.list.every((t) => d.done[t.key])) out.push({ type: 'insight', ts: Math.max(...Object.values(d.done)), x: { key: k } }); });
    st.moods.forEach((x) => out.push({ type: 'mood', ts: x.ts, x }));
    st.journal.forEach((x) => out.push({ type: 'journal', ts: x.ts, x }));
    st.notes.forEach((x) => out.push({ type: 'note', ts: x.ts, x }));
    st.tests.forEach((x) => out.push({ type: 'test', ts: x.ts, x }));
    st.breathing.forEach((x) => out.push({ type: 'breath', ts: x.ts, x }));
    st.meditations.forEach((x) => out.push({ type: 'med', ts: x.ts, x }));
    st.challenges.history.forEach((x) => out.push({ type: 'challenge', ts: x.doneAt || x.acceptedAt, x }));
    Object.entries(st.community.answers).forEach(([q, x]) => out.push({ type: 'community', ts: x.ts, x: { ...x, q } }));
    return out.sort((a, b) => b.ts - a.ts);
  };
  const moodChip = (v) => `<span class="tag">${C.moodWords(v)} · ${v}</span>`;
  SJ.entryHTML = (en) => {
    const x = en.x, [label, ic] = TYPES[en.type], time = SJ.fmtTime(en.ts);
    const tIc = typeIcon(en.type, 36, en.type === 'mood' ? x.value : null);
    const head = (title, right = '') => `<div class="row">${tIc ? `<span class="row-tool">${tIc}</span>` : `<span style="width:36px;height:36px;border-radius:11px;background:var(--brand-soft);display:grid;place-items:center;flex:none">${I(ic, 'sm')}</span>`}<div class="grow"><div class="bold" style="line-height:1.3">${title}</div><div class="xs faint bold">${label} · ${time}</div></div>${right}</div>`;
    if (en.type === 'mood') {
      const fl = (x.feelings || []).map((f) => C.feelings.find((y) => y[0] === f)).filter(Boolean), fc = (x.factors || []).map((f) => C.factors.find((y) => y[0] === f)).filter(Boolean);
      return `<div class="card tap" data-act="moodView" data-id="${x.id}">${head('Настроение: ' + C.moodWords(x.value).toLowerCase(), moodChip(x.value))}${fl.length || fc.length ? `<div class="chips mt12">${fl.map((f) => `<span class="chip static">${f[1]} ${f[2]}</span>`).join('')}${fc.map((f) => `<span class="chip static brand">${f[1]} ${f[2]}</span>`).join('')}</div>` : ''}${x.note ? `<p class="small muted mt8">${E(x.note)}</p>` : ''}</div>`;
    }
    if (en.type === 'journal') return `<div class="card tap" data-go="journal-edit/${x.id}">${head(E(x.q || 'Запись в дневнике'))}${x.text ? `<p class="small muted mt8" style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${E(x.text)}</p>` : ''}${(x.photos || []).length ? `<div class="media-row mt12">${x.photos.slice(0, 3).map((p) => `<div class="thumb" style="width:64px;height:80px"><img data-media="${p}" alt=""></div>`).join('')}</div>` : ''}</div>`;
    if (en.type === 'note') return `<div class="card tap" data-go="note-edit/${x.id}">${head(E((x.text || 'Заметка').split('\n')[0].slice(0, 60)))}${(x.photos || []).length ? `<div class="media-row mt12">${x.photos.slice(0, 3).map((p) => `<div class="thumb" style="width:64px;height:80px"><img data-media="${p}" alt=""></div>`).join('')}</div>` : ''}</div>`;
    if (en.type === 'test') { const t = C.tests.find((y) => y.id === x.testId); return `<div class="card tap" data-go="test-result/${x.id}">${head(E(t ? t.title : 'Тест'), `<span class="tag">${x.score} ${SJ.plural(x.score, ['балл', 'балла', 'баллов'])}</span>`)}<p class="small muted mt8">${E(x.band || '')}</p></div>`; }
    if (en.type === 'breath') { const b = C.breathing.find((y) => y.id === x.id); return `<div class="card">${head(E(b ? b.title : 'Дыхание'), `<span class="tag">${SJ.fmtDur(x.seconds)}</span>`)}</div>`; }
    if (en.type === 'med') { const m = C.meditations.find((y) => y.id === x.id); return `<div class="card">${head(E(m ? m.title : 'Медитация'), `<span class="tag">${SJ.fmtDur(x.seconds)}</span>`)}</div>`; }
    if (en.type === 'challenge') return `<div class="card">${head(E(x.text), x.done ? `<span class="tag">${I('check', 'xs')} Выполнен</span>` : '<span class="tag">Принят</span>')}</div>`;
    if (en.type === 'balance') return `<div class="card">${head('Колесо жизненного баланса', `<span class="tag">${x.mode === 'manual' ? 'Вручную' : 'По вопросам'}</span>`)}<div class="mt12">${SJ.chart.radar(x.radar, 230)}</div></div>`;
    if (en.type === 'insight') {
      const r = SJ.dayReport(x.key);
      return `<div class="card tap insight-entry" data-go="day-insight/${x.key}">${head('Инсайты дня', `<span class="tag">${r.done.length} ${SJ.plural(r.done.length, ['задача', 'задачи', 'задач'])} · ${r.minutes} мин</span>`)}<p class="small muted mt8">${E(r.teaser)}</p></div>`;
    }
    if (en.type === 'community') return `<div class="card tap" data-go="community">${head(E(x.q))}<p class="small muted mt8">${E(x.text)}</p></div>`;
    return '';
  };
  SJ.route('timeline', {
    tab: 'timeline',
    render: () => {
      const st = SJ.state, view = SJ._tlView || 'day', flt = SJ._tlFilter || [];
      const all = SJ.allEntries().filter((e) => !flt.length || flt.includes(e.type));
      let body = '';
      if (view === 'month') {
        const m = SJ._tlMonth || new Date(); const y = m.getFullYear(), mo = m.getMonth();
        const first = new Date(y, mo, 1), startWd = (first.getDay() + 6) % 7, nd = new Date(y, mo + 1, 0).getDate();
        const byDay = {}; st.moods.forEach((x) => { const k = SJ.dayKey(x.ts); (byDay[k] = byDay[k] || []).push(x.value); });
        const cnt = {}; all.forEach((e) => { const k = SJ.dayKey(e.ts); cnt[k] = (cnt[k] || 0) + 1; });
        let cells = SJ.WD.map((d) => `<div class="wd">${d}</div>`).join('') + '<div class="cd blank"></div>'.repeat(startWd);
        for (let d = 1; d <= nd; d++) {
          const k = y + '-' + SJ.pad(mo + 1) + '-' + SJ.pad(d), mv = byDay[k];
          const avg = mv ? mv.reduce((s, v) => s + v, 0) / mv.length : null;
          const bg = avg == null ? (cnt[k] ? 'var(--brand-soft)' : 'var(--surface)') : `color-mix(in srgb, #B0D382 ${Math.round(30 + avg * 0.7)}%, var(--surface))`;
          cells += `<button class="cd ${k === SJ.today() ? 'sel' : ''}" style="background:${bg}" data-act="openDay" data-k="${k}" title="${avg == null ? '' : 'Среднее настроение: ' + Math.round(avg)}">${d}</button>`;
        }
        body = `<div class="card mt16"><div class="row between"><button class="icon-btn" data-act="mon" data-d="-1">${I('chevron-left')}</button><b>${SJ.monthName(mo)} ${y}</b><button class="icon-btn" data-act="mon" data-d="1">${I('chevron-right')}</button></div><div class="calendar mt8">${cells}</div>
          <div class="row mt16 xs faint bold" style="gap:6px">Настроение: <span style="width:14px;height:14px;border-radius:4px;background:color-mix(in srgb,#B0D382 30%,var(--surface))"></span> ниже <span style="width:14px;height:14px;border-radius:4px;background:#B0D382"></span> выше</div></div>
          <div class="section-title">Записи за месяц</div>${groupHTML(all.filter((e) => { const d = new Date(e.ts); return d.getMonth() === mo && d.getFullYear() === y; }))}`;
      } else if (view === 'day') {
        const k = SJ._tlDay || SJ.today();
        body = `<div class="card mt16 row between"><button class="icon-btn" data-act="day" data-d="-1">${I('chevron-left')}</button><b><span>${SJ.relDay(SJ.keyToDate(k).getTime())}</span>, ${SJ.fmtDate(SJ.keyToDate(k))}</b><button class="icon-btn" data-act="day" data-d="1" ${k >= SJ.today() ? 'disabled style="opacity:.3"' : ''}>${I('chevron-right')}</button></div>
          <div class="mt16">${groupHTML(all.filter((e) => SJ.dayKey(e.ts) === k), true)}</div>`;
      } else {
        body = `<div class="mt8">${groupHTML(all)}</div>`;
        if (st.profileRadar0 || st.profileRadar) body += `<div class="section-title">${SJ.fmtDate(SJ.state.program.startedAt)}</div><div class="card"><div class="row">${A.dotIcon('target')}<b>Колесо жизненного баланса</b></div><div class="mt12">${SJ.chart.radar(st.profileRadar0 || st.profileRadar, 260)}</div><p class="xs faint center-t">По ответам при знакомстве</p></div>`;
      }
      return `<div class="row between" style="height:64px"><h1 class="h1">График</h1><button class="chip ${flt.length ? 'sel' : ''}" data-act="filter">${I('list-filter', 'xs')} Фильтр${flt.length ? ' · ' + flt.length : ''}</button></div>
        ${body}<div class="tl-dock-space"></div>`;
    },
    mount(el) {
      // переключатель «Месяц / День / Все записи» — внизу над панелью вкладок, как в макете
      const view = SJ._tlView || 'day', app = document.getElementById('app');
      const dock = document.createElement('div'); dock.className = 'tl-dock';
      dock.innerHTML = `<div class="seg soft">${[['month', 'Месяц'], ['day', 'День'], ['all', 'Все записи']].map((v) => `<button class="${view === v[0] ? 'on' : ''}" data-v="${v[0]}">${SJ.esc(v[1])}</button>`).join('')}</div>`;
      dock.addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (!b) return; SJ._tlView = b.dataset.v; SJ.refresh(); });
      app.appendChild(dock);
      SJ.onLeave(() => dock.remove());
    },
    actions: {
      ...tabActs,
      view: (t) => { SJ._tlView = t.dataset.v; SJ.refresh(); },
      mon: (t) => { const m = SJ._tlMonth || new Date(); SJ._tlMonth = new Date(m.getFullYear(), m.getMonth() + +t.dataset.d, 1); SJ.refresh(); },
      day: (t) => { const k = SJ.addDays(SJ._tlDay || SJ.today(), +t.dataset.d); if (k > SJ.today()) return; SJ._tlDay = k; SJ.refresh(); },
      openDay: (t) => { SJ._tlDay = t.dataset.k; SJ._tlView = 'day'; SJ.refresh(); },
      filter: () => {
        const cur = new Set(SJ._tlFilter || []);
        SJ.sheet(`<div class="row between"><button class="icon-btn" data-act="close">${I('x')}</button><button class="link bold" style="padding:8px" data-act="clr">Очистить фильтр</button></div>
          <div class="list mt8" style="box-shadow:none">${Object.entries(TYPES).map(([k, v]) => `<label class="item" style="cursor:pointer">${typeIcon(k, 34, null) ? `<span class="ic tool">${typeIcon(k, 34, null)}</span>` : `<span class="ic">${I(v[1], 'sm')}</span>`}<span class="label">${v[0]}</span><input type="checkbox" data-k="${k}" ${cur.has(k) ? 'checked' : ''} style="width:22px;height:22px;accent-color:#1F1F1F"></label>`).join('')}</div>
          <button class="btn btn-dark mt20" data-act="ok">Готово</button>`,
          { clr: (b, e, close) => { SJ._tlFilter = []; close(); SJ.refresh(); }, ok: (b, e, close, ov) => { SJ._tlFilter = [...ov.querySelectorAll('input:checked')].map((i) => i.dataset.k); close(); SJ.refresh(); } });
      },
      moodView: (t) => SJ.moodSheet(t.dataset.id),
    },
  });
  function groupHTML(list, noHead) {
    if (!list.length) return `<div class="empty">${A.mascot(0.6, 120)}<b style="color:var(--ink)">Здесь пока пусто</b><span class="small">Отметь настроение или сделай запись в дневнике — они появятся в ленте.</span><button class="btn btn-dark sm mt8" data-go="mood">Отметить настроение</button></div>`;
    let out = '', last = '';
    list.slice(0, 200).forEach((e) => { const k = SJ.dayKey(e.ts); if (k !== last && !noHead) { out += `<div class="section-title" style="margin:22px 0 10px">${SJ.relDay(e.ts)}${SJ.relDay(e.ts).length < 8 ? ', ' + SJ.fmtDate(e.ts) : ''}</div>`; last = k; } out += `<div class="mb8">${SJ.entryHTML(e)}</div>`; });
    return out;
  }
  SJ.moodSheet = (id) => {
    const m = SJ.state.moods.find((x) => x.id === id); if (!m) return;
    SJ.sheet(`<div class="row">${A.mascot(m.value / 100, 70)}<div class="grow"><div class="h3">${C.moodWords(m.value)}</div><div class="small faint bold">${SJ.relDay(m.ts)}, ${SJ.fmtTime(m.ts)}</div></div></div>
      <div class="mood-bar mt16"><i style="width:${m.value}%"></i></div>${m.note ? `<p class="mt16">${E(m.note)}</p>` : ''}
      <button class="btn btn-danger mt20" data-act="del">${I('trash-2', 'sm')} Удалить запись</button>`,
      { del: async (b, e, close) => { close(); if (await SJ.confirm({ title: 'Удалить отметку настроения?', ok: 'Удалить' })) { SJ.state.moods = SJ.state.moods.filter((x) => x.id !== id); SJ.save(); SJ.refresh(); } } });
  };

  /* ---------------- КОЛЕСО ЖИЗНЕННОГО БАЛАНСА (раз в месяц) ---------------- */
  const BAL_AXES = [['focus', 'Фокус', '🎯', 'Концентрация, работа, учёба, время на важное'], ['activity', 'Активность', '⚡', 'Энергия, движение, спорт'], ['relations', 'Отношения', '🤝', 'Близкие, друзья, поддержка'], ['resilience', 'Стойкость', '🌱', 'Как ты справляешься со стрессом и переменами'], ['sleep', 'Сон', '🌙', 'Качество сна и отдыха']];
  const balQuestions = () => C.quiz.filter((q) => q.dim && BAL_AXES.some((x) => x[0] === q.dim) && (q.type === 'single' || q.type === 'statement'));
  const balTitle = (q) => { const t = (q.title || '').replace(/^Понятно!\s*А\s+/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  const radarOf = (well) => BAL_AXES.map(([k, label]) => ({ key: k, label, value: Math.max(0, Math.min(1, well[k] ?? 0.6)) }));
  const lastBalance = () => { const b = SJ.state.balance || []; return b.length ? b[b.length - 1] : null; };
  const prevRadar = () => (lastBalance() || {}).radar || SJ.state.profileRadar || null;
  function saveBalance(radar, mode) {
    const st = SJ.state;
    SJ._balPrev = prevRadar();
    if (!st.profileRadar0 && st.profileRadar) st.profileRadar0 = st.profileRadar;
    st.balance = (st.balance || []).concat([{ ts: Date.now(), radar, mode }]).slice(-36);
    st.profileRadar = radar.map(({ label, value }) => ({ label, value }));
    SJ.completeTask('balance'); SJ.save();
    SJ.go('balance-result', { replace: true });
  }
  SJ.route('balance', {
    render: (a, q) => {
      const last = lastBalance(), pr = prevRadar();
      SJ._balFrom = q.from || '';
      return `${SJ.topbar()}<h1 class="h1">Колесо жизненного баланса</h1>
        <p class="muted mt8">Раз в месяц оценивай пять важных сфер жизни — так видно, где стало лучше, а чему стоит уделить внимание.</p>
        ${pr ? `<div class="card mt20"><div class="row between"><b>Прошлая оценка</b><span class="xs faint bold">${last ? SJ.fmtDate(last.ts) : 'при знакомстве'}</span></div><div class="mt12">${SJ.chart.radar(pr, 240)}</div></div>` : ''}
        <div class="list-title">Как будем оценивать?</div>
        <button class="card tap row mb12" style="width:100%;text-align:left" data-act="quiz"><span class="t-ic" style="width:46px;height:46px">${I('clipboard-list')}</span><div class="grow"><b>Ответить на вопросы</b><div class="small muted mt4">${balQuestions().length} коротких вопросов, как при знакомстве · ~3 мин</div></div>${I('chevron-right', 'sm')}</button>
        <button class="card tap row" style="width:100%;text-align:left" data-act="manual"><span class="t-ic" style="width:46px;height:46px">${I('target')}</span><div class="grow"><b>Оценить вручную</b><div class="small muted mt4">Поставь каждой сфере оценку от 1 до 10 · ~1 мин</div></div>${I('chevron-right', 'sm')}</button>`;
    },
    actions: {
      quiz: () => { SJ._balAns = {}; SJ.go('balance-q/0', { replace: true }); },
      manual: () => SJ.go('balance-manual', { replace: true }),
    },
  });
  SJ.route('balance-q', {
    render: (a) => {
      const qs = balQuestions(), i = Math.min(+a[0] || 0, qs.length - 1), q = qs[i], ans = (SJ._balAns || {})[q.id];
      const opts = q.type === 'statement' ? [['yes', '🙋', 'Да, это про меня'], ['no', '🙅', 'Нет, это не про меня']] : q.opts;
      return `<div class="flex-screen">${SJ.topbar({ title: `${i + 1} из ${qs.length}` })}
        <div class="bal-prog"><i style="width:${((i + (ans ? 1 : 0)) / qs.length) * 100}%"></i></div>
        ${q.type === 'statement' ? `<h1 class="h2 mt20">Ты согласен с утверждением?</h1><div class="card mt16" style="background:var(--brand-soft);box-shadow:none"><div class="h3" style="font-size:19px;line-height:1.4">${E(q.text)}</div></div>` : `<h1 class="h2 mt20">${E(balTitle(q))}</h1>`}
        <div class="options mt20">${opts.map((o) => `<button class="option ${ans === o[0] ? 'sel' : ''}" data-act="pick" data-v="${E(o[0])}"><span class="emo">${o[1]}</span><span class="grow">${E(o[2])}</span><span class="check">${ans === o[0] ? I('check', 'xs', 3) : ''}</span></button>`).join('')}</div>
        <div class="bottom-cta"><button class="btn btn-dark" data-act="next" ${ans ? '' : 'disabled'}>${i === qs.length - 1 ? 'Готово' : 'Продолжить'}</button></div></div>`;
    },
    actions: {
      pick: (t, e, r) => { const qs = balQuestions(), q = qs[+r.args[0] || 0]; (SJ._balAns = SJ._balAns || {})[q.id] = t.dataset.v; const top = SJ.current.el.scrollTop; SJ.refresh(); SJ.current.el.scrollTop = top; },
      next: (t, e, r) => {
        const qs = balQuestions(), i = +r.args[0] || 0;
        if (!(SJ._balAns || {})[qs[i].id]) return;
        if (i < qs.length - 1) return SJ.go('balance-q/' + (i + 1), { replace: true });
        saveBalance(radarOf(SJ.quizProfile(SJ._balAns).well), 'quiz');
      },
    },
  });
  SJ.route('balance-manual', {
    render: () => {
      const pr = prevRadar() || [];
      const val = (k) => { const p = pr.find((x) => x.key === k || x.label === (BAL_AXES.find((y) => y[0] === k) || [])[1]); return p ? Math.max(1, Math.round(p.value * 10)) : 5; };
      return `<div class="flex-screen">${SJ.topbar()}<h1 class="h1">Оцени сферы жизни</h1><p class="muted mt8">Насколько ты доволен каждой сферой прямо сейчас? 1 — совсем нет, 10 — полностью.</p>
        <div class="mt20">${BAL_AXES.map(([k, label, emo, hint]) => { const v = val(k); return `<div class="card mb12 bal-row"><div class="row"><span style="font-size:24px">${emo}</span><div class="grow"><b>${label}</b><div class="xs muted">${hint}</div></div><span class="bal-val" data-v="${k}">${v}</span></div>
          <input class="range mt12" type="range" min="1" max="10" step="1" value="${v}" data-k="${k}" style="--p:${((v - 1) / 9) * 100}%" aria-label="${label}"></div>`; }).join('')}</div>
        <div class="bottom-cta"><button class="btn btn-dark" data-act="save">Сохранить оценку</button></div></div>`;
    },
    mount(el) { el.querySelectorAll('input[data-k]').forEach((r) => r.addEventListener('input', () => { r.style.setProperty('--p', ((r.value - 1) / 9) * 100 + '%'); el.querySelector(`[data-v="${r.dataset.k}"]`).textContent = r.value; })); },
    actions: { save: () => { const el = SJ.current.el, well = {}; el.querySelectorAll('input[data-k]').forEach((r) => { well[r.dataset.k] = +r.value / 10; }); saveBalance(radarOf(well), 'manual'); } },
  });
  SJ.route('balance-result', {
    render: () => {
      const last = lastBalance(); if (!last) return '';
      const prev = SJ._balPrev, rows = last.radar.map((x, i) => { const p = prev && prev[i] ? prev[i].value : null; const d = p == null ? null : Math.round(x.value * 10) - Math.round(p * 10); return { ...x, d, emo: BAL_AXES[i][2] }; });
      const up = rows.filter((r) => r.d > 0).sort((a, b) => b.d - a.d)[0], low = rows.slice().sort((a, b) => a.value - b.value)[0];
      const say = [up ? `Больше всего выросла сфера «${up.label}» — на ${up.d} ${SJ.plural(up.d, ['балл', 'балла', 'баллов'])}. Отличная работа!` : prev ? 'Баланс держится примерно на прежнем уровне — это тоже результат.' : '',
        low ? `Чуть больше внимания стоит уделить сфере «${low.label}». Я учту это в твоих заданиях.` : ''].filter(Boolean).join(' ');
      return `<div class="flex-screen">${SJ.topbar({ back: false })}<h1 class="h1">Твоё колесо баланса</h1><p class="muted mt8">${SJ.fmtDate(last.ts)} · ${last.mode === 'manual' ? 'оценка вручную' : 'по ответам на вопросы'}</p>
        <div class="card mt20">${SJ.chart.radar(last.radar, 260, prev)}${prev ? `<div class="row mt8 xs faint bold" style="justify-content:center;gap:14px"><span class="row" style="gap:6px"><i style="width:14px;height:10px;border-radius:3px;background:var(--brand)"></i>Сейчас</span><span class="row" style="gap:6px"><i style="width:16px;border-top:2px dashed var(--ink-3)"></i>Прошлая оценка</span></div>` : ''}</div>
        <div class="card mt12">${rows.map((r, k) => `<div class="row ${k ? 'mt12' : ''}"><span style="font-size:20px;width:26px">${r.emo}</span><b class="grow">${r.label}</b><span class="bold">${Math.round(r.value * 10)}/10</span>${r.d == null ? '' : `<span class="bal-d ${r.d > 0 ? 'up' : r.d < 0 ? 'down' : ''}">${r.d > 0 ? '+' + r.d : r.d < 0 ? '−' + Math.abs(r.d) : '='}</span>`}</div>`).join('')}</div>
        ${say ? `<div class="card soft mt12 row" style="align-items:flex-start"><span style="flex:none">${A.logo(22)}</span><p class="small" style="margin:0;line-height:1.5">${E(say)}</p></div>` : ''}
        <div class="bottom-cta"><button class="btn btn-dark" data-act="done">Готово</button></div></div>`;
    },
    actions: { done: () => SJ.afterActivity(SJ._balFrom === 'plan' ? '__home' : '__back') },
  });

  /* ---------------- ИНСАЙТЫ ДНЯ (текстовый отчёт ассистента) ---------------- */
  const gv = (m, f) => (SJ.state.profile.gender === 'f' ? f : m);
  const partOfDay = (ts) => { const h = new Date(ts).getHours(); return h < 12 ? 'morning' : h < 18 ? 'day' : 'evening'; };
  SJ.dayReport = (key) => {
    const st = SJ.state, inDay = (ts) => SJ.dayKey(ts) === key;
    const day = st.tasks[key] || { list: [], done: {} };
    const done = day.list.filter((t) => day.done[t.key]).map((t) => ({ ...t, at: day.done[t.key] })).sort((a, b) => a.at - b.at);
    const moods = st.moods.filter((m) => inDay(m.ts)).sort((a, b) => a.ts - b.ts);
    const journal = st.journal.filter((j) => inDay(j.ts)), notes = st.notes.filter((n) => inDay(n.ts));
    const breath = st.breathing.filter((b) => inDay(b.ts)), meds = st.meditations.filter((m) => inDay(m.ts));
    const tests = st.tests.filter((t) => inDay(t.ts));
    const practiceSec = breath.concat(meds).reduce((s, x) => s + (x.seconds || 0), 0);
    const otherMin = done.filter((t) => !['breathing', 'meditation'].includes(t.type)).reduce((s, t) => s + (t.min || 1), 0);
    const minutes = Math.max(done.length ? 1 : 0, Math.round(practiceSec / 60) + otherMin);
    const avg = moods.length ? Math.round(moods.reduce((s, m) => s + m.value, 0) / moods.length) : null;
    const feel = {}; moods.forEach((m) => (m.feelings || []).forEach((f) => { feel[f] = (feel[f] || 0) + 1; }));
    const feelings = Object.entries(feel).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => C.feelings.find((f) => f[0] === id)).filter(Boolean);
    const words = journal.reduce((s, j) => s + ((j.text || '').trim().split(/\s+/).filter(Boolean).length), 0);
    const n = day.list.length, all = n > 0 && done.length === n;
    const teaser = all ? `${done.length} из ${n} задач, ${minutes} мин заботы о себе${avg != null ? ' · настроение: ' + C.moodWords(avg).toLowerCase() : ''}. Открой, чтобы прочитать разбор дня.` : `Выполнено ${done.length} из ${n}.`;
    return { key, day, done, n, all, moods, journal, notes, breath, meds, tests, practiceSec, minutes, avg, feelings, words, teaser };
  };
  function reportParts(r) {
    const name = (SJ.firstName() || '').split(/\s+/)[0], rnd = SJ.seeded('ins' + r.key);
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const parts = [];
    // 1. приветствие
    parts.push({ cls: 'lead', html: r.all
      ? pick([`${E(name)}, ты ${gv('закрыл', 'закрыла')} все задачи на сегодня — и это совсем не мелочь. Я собрал короткий разбор твоего дня 🌿`,
        `Вот это день, ${E(name)}! Весь план выполнен. Давай посмотрим, что получилось ✨`,
        `${E(name)}, план на сегодня закрыт полностью. Я внимательно посмотрел на твой день — вот что вышло 🌱`])
      : r.done.length ? `${E(name)}, сегодня ты ${gv('выполнил', 'выполнила')} ${r.done.length} из ${r.n} задач. Даже часть плана — это забота о себе. Вот что я заметил.`
      : `Сегодня задачи остались нетронутыми — так бывает, и это нормально. Вот что всё-таки есть в этом дне.` });
    // 2. цифры
    parts.push({ cls: 'stats', html: `<div class="ins-stats"><div><b>${r.done.length}/${r.n}</b><span>${SJ.plural(r.n, ['задача', 'задачи', 'задач'])}</span></div><div><b>${r.minutes}</b><span>${SJ.plural(r.minutes, ['минута', 'минуты', 'минут'])} для себя</span></div><div><b>${r.avg != null ? C.moodWords(r.avg) : '—'}</b><span>настроение</span></div></div>` });
    // 3. что сделано
    if (r.done.length) {
      parts.push({ title: `Что ты ${gv('сделал', 'сделала')}`, html: `<div class="ins-list">${r.done.map((t) => `<div class="row">${SJ.taskIcon(t, 34, r.key) ? `<span class="ins-ic tool">${SJ.taskIcon(t, 34, r.key)}</span>` : `<span class="ins-ic">${I(t.icon, 'sm')}</span>`}<div class="grow"><div class="bold" style="font-size:14.5px;line-height:1.3">${E(t.title)}</div><div class="xs faint bold">${E(t.label)} · ${SJ.fmtTime(t.at)}</div></div><span class="ins-ok">${I('check', 'xs', 3)}</span></div>`).join('')}</div>` });
      const pods = r.done.map((t) => partOfDay(t.at)), top = ['morning', 'day', 'evening'].sort((a, b) => pods.filter((x) => x === b).length - pods.filter((x) => x === a).length)[0];
      r._when = { morning: `Большую часть дел ты ${gv('сделал', 'сделала')} утром — отличный способ задать тон всему дню.`, day: `Ты ${gv('нашёл', 'нашла')} время для себя прямо посреди дня — это помогает не копить напряжение к вечеру.`, evening: `Ты ${gv('позаботился', 'позаботилась')} о себе вечером — хороший способ мягко завершить день.` }[top];
    }
    // 4. настроение
    let moodTxt;
    if (!r.moods.length) moodTxt = `Сегодня ты не ${gv('отмечал', 'отмечала')} настроение. Попробуй завтра хотя бы одну отметку — так мне будет проще замечать, что тебе помогает.`;
    else if (r.moods.length === 1) moodTxt = `Ты ${gv('отметил', 'отметила')} настроение один раз — «${C.moodWords(r.moods[0].value)}» в ${SJ.fmtTime(r.moods[0].ts)}.`;
    else {
      const f = r.moods[0], l = r.moods[r.moods.length - 1], d = l.value - f.value;
      moodTxt = `Ты ${gv('отмечал', 'отмечала')} настроение ${r.moods.length} ${SJ.plural(r.moods.length, ['раз', 'раза', 'раз'])}: в ${SJ.fmtTime(f.ts)} было «${C.moodWords(f.value)}», а в ${SJ.fmtTime(l.ts)} — «${C.moodWords(l.value)}». `
        + (d >= 10 ? 'Со временем стало заметно легче — здорово видеть такую динамику.' : d <= -10 ? 'К вечеру настроение немного просело. Это нормально: день мог быть насыщенным, и важно, что ты это заметил' + gv('', 'а') + '.' : 'Настроение держалось ровно — это хорошая устойчивость.');
    }
    if (r.feelings.length) moodTxt += ` Чаще всего рядом звучало: ${r.feelings.map((f) => f[1] + ' ' + f[2].toLowerCase()).join(', ')}.`;
    parts.push({ title: 'Как ты себя чувствовал' + gv('', 'а'), html: `<p>${E(moodTxt).replace(/&lt;br&gt;/g, '')}</p>` });
    // 5. наблюдения
    const obs = [];
    if (r.practiceSec >= 30) {
      const kinds = [r.breath.length ? 'дыхание' : '', r.meds.length ? 'медитация' : ''].filter(Boolean).join(' и ');
      let t = `На практики ушло ${SJ.fmtDur(r.practiceSec)} — ${kinds}.`;
      const first = Math.min(...r.breath.concat(r.meds).map((x) => x.ts));
      const before = r.moods.filter((m) => m.ts < first).pop(), after = r.moods.find((m) => m.ts > first);
      if (before && after && after.value - before.value >= 8) t += ` После практики настроение поднялось с «${C.moodWords(before.value)}» до «${C.moodWords(after.value)}». Похоже, это работает именно для тебя.`;
      else t += ' Даже пара спокойных минут помогает нервной системе переключиться.';
      obs.push(t);
    }
    if (r.journal.length) obs.push(`В дневнике ${r.journal.length > 1 ? `появилось ${r.journal.length} ${SJ.plural(r.journal.length, ['запись', 'записи', 'записей'])}` : `ты ${gv('ответил', 'ответила')} на вопрос «${r.journal[0].q || 'о своём дне'}»`}${r.words ? ` — ${r.words} ${SJ.plural(r.words, ['слово', 'слова', 'слов'])}` : ''}. Записывать мысли — один из самых простых способов разгрузить голову.`);
    if (r.tests.length) obs.push(`Ты ${gv('прошёл', 'прошла')} тест — результаты сохранены в «Графике», к ним можно вернуться в любой момент.`);
    if (r._when) obs.push(r._when);
    if (r.key === SJ.today()) { const sn = SJ.streakNow(), w = SJ.waterNow(); if (sn >= 2) obs.push(`Твой стрик — ${sn} ${SJ.plural(sn, ['день', 'дня', 'дней'])} подряд, а в запасе ${w} ${SJ.plural(w, ['капля', 'капли', 'капель'])} воды 💧 Дерево растёт.`); }
    if (obs.length) parts.push({ title: 'Что я заметил', html: obs.slice(0, 3).map((o) => `<p>${E(o)}</p>`).join('') });
    // 6. на завтра
    const types = r.done.map((t) => t.type);
    const tip = r.avg != null && r.avg < 40 ? 'Начни утро с пары минут спокойного дыхания — это мягко задаёт тон дню. И не забывай: ты можешь написать мне в любой момент.'
      : !r.moods.length ? 'Отметь настроение утром и вечером — через неделю я покажу, как оно меняется и что на него влияет.'
      : !types.includes('journal') && !r.journal.length ? 'Загляни в умный дневник — даже три предложения о дне помогают навести порядок в мыслях.'
      : !r.practiceSec ? 'Добавь короткую медитацию перед сном — 5 минут тишины отлично помогают восстановиться.'
      : pick(['Продолжай в том же ритме. А ещё попробуй сделать одну маленькую приятную вещь только для себя.', 'Сохрани этот ритм и обрати внимание, что сегодня помогло больше всего — завтра можно начать именно с этого.']);
    parts.push({ title: 'На завтра', html: `<p>${E(tip)}</p>` });
    parts.push({ cls: 'sign', html: `<p>Береги себя 💚</p><div class="row mt8" translate="no">${A.senLogo(20)}</div>` });
    return parts;
  }
  SJ.route('day-insight', {
    cls: 'white',
    render: (a) => {
      const key = a[0] || SJ.today(), r = SJ.dayReport(key), parts = reportParts(r);
      const dt = SJ.keyToDate(key).getTime();
      return `${SJ.topbar({ title: '' })}
        <div class="ins-head"><span class="ins-av">${A.logo(30)}</span><div><div class="xs faint bold" translate="no">${E(APP)}</div><h1 class="h1" style="margin-top:2px">Инсайты дня</h1><div class="small muted bold">${SJ.relDay(dt)}${SJ.relDay(dt).length < 8 ? ', ' + SJ.fmtDate(dt) : ''}</div></div></div>
        <div class="ins-think"><span></span><span></span><span></span><em>Собираю итоги дня…</em></div>
        <div class="ins-body">${parts.map((p, i) => `<section class="ins-part ${p.cls || ''}" style="animation-delay:${(i * 0.32).toFixed(2)}s">${p.title ? `<h3>${p.title}</h3>` : ''}${p.html}</section>`).join('')}
          <div class="row mt20" style="gap:10px"><button class="btn btn-light" data-go="chat">${I('message-circle', 'sm')} Поговори с ${E(BOT)}</button><button class="btn btn-dark" data-act="done">Готово</button></div></div>`;
    },
    mount(el, a) {
      const key = a[0] || SJ.today(); SJ._insSeen = SJ._insSeen || {};
      const body = el.querySelector('.ins-body'), think = el.querySelector('.ins-think');
      if (SJ._insSeen[key]) { think.remove(); body.classList.add('go', 'instant'); return; }
      SJ._insSeen[key] = 1;
      const t = setTimeout(() => { think.classList.add('out'); body.classList.add('go'); }, 1100);
      SJ.onLeave(() => clearTimeout(t));
    },
    actions: { done: () => SJ.back() },
  });

  /* ---------------- ОБЗОР (инсайты) ---------------- */
  const avatarHTML = (cls = '') => { const a = SJ.state.profile.avatar; return `<span class="avatar ${cls}">${a ? a : E((SJ.state.profile.name || '?').slice(0, 1).toUpperCase())}</span>`; };
  SJ.avatarHTML = avatarHTML;
  SJ.route('insights', {
    tab: 'insights',
    render: () => {
      const st = SJ.state, w = SJ.weekStats(0);
      const ws = w.start, we = w.end + 1, inW = (ts) => ts >= ws && ts < we;
      const secs = (arr) => arr.filter((x) => inW(x.ts)).reduce((t, x) => t + (x.seconds || 0), 0);
      const weekTools = [
        ['mood', 'Настроение', st.moods.filter((x) => inW(x.ts)).length],
        ['journal', 'Дневник', st.journal.filter((x) => inW(x.ts)).length],
        ['notebook', 'Блокнот', st.notes.filter((x) => inW(x.ts)).length],
        ['tests', 'Тесты', st.tests.filter((x) => inW(x.ts)).length],
        ['breathing', 'Дыхание', st.breathing.filter((x) => inW(x.ts)).length],
        ['meditation', 'Медитации', st.meditations.filter((x) => inW(x.ts)).length],
        ['sounds', 'Звуки', st.sounds.filter((x) => inW(x.ts)).length],
        ['challenges', 'Челленджи', st.challenges.history.filter((x) => x.done && inW(x.doneAt)).length],
        ['affirmations', 'Аффирмации', (st.textLog || []).filter((x) => x.k === 'affirm' && inW(x.ts)).length],
        ['quotes', 'Цитаты', (st.textLog || []).filter((x) => x.k === 'quote' && inW(x.ts)).length],
        ['articles', 'Статьи', (st.readLog || []).filter((x) => inW(x.ts)).length],
        ['community', 'Сообщество', Object.values(st.community.answers).filter((x) => inW(x.ts)).length],
      ].filter((x) => x[2] > 0).map((x) => {
        // что показать под иконкой: настроение — средняя оценка, практики — общее время, остальное — количество
        const v = x[0] === 'mood' ? `${w.moodAvg}/100` : x[0] === 'breathing' ? SJ.fmtDur(secs(st.breathing)) : x[0] === 'meditation' ? SJ.fmtDur(secs(st.meditations)) : String(x[2]);
        return [x[0], x[1], x[2], v];
      });
      const moods = [...st.moods].sort((a, b) => a.ts - b.ts);
      const t = SJ.today(), last7 = [...Array(7)].map((_, i) => SJ.addDays(t, i - 6));
      const byDay = (k) => { const v = moods.filter((m) => SJ.dayKey(m.ts) === k).map((m) => m.value); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null; };
      const pts = last7.map((k) => { const d = SJ.keyToDate(k); return { label: String(d.getDate()), value: byDay(k), tip: SJ.fmtDate(d) + ': ' + (byDay(k) == null ? 'нет отметок' : C.moodWords(byDay(k)) + ' (' + byDay(k) + ')') }; });
      const unlocked = moods.length >= 2;
      const weekVals = pts.filter((p) => p.value != null).map((p) => p.value), wAvg = weekVals.length ? weekVals.reduce((s, x) => s + x, 0) / weekVals.length : null, tv = byDay(t);
      const cmp = tv == null || wAvg == null ? 'Отметь настроение сегодня, чтобы сравнить его со средним за неделю.' : Math.abs(tv - wAvg) < 6 ? 'Сегодня твоё настроение соответствует среднему за неделю. Замечать это постоянство — уже хороший навык.' : tv > wAvg ? 'Сегодня настроение выше среднего за неделю. Подумай, что этому помогло, — и повторяй это чаще.' : 'Сегодня настроение ниже среднего за неделю. Будь к себе бережен: короткая практика дыхания может помочь.';
      const practice = last7.map((k) => { const d = SJ.keyToDate(k); const sec = st.breathing.concat(st.meditations).filter((x) => SJ.dayKey(x.ts) === k).reduce((s, x) => s + x.seconds, 0); return { label: SJ.WD[(d.getDay() + 6) % 7], value: Math.round(sec / 60), tip: SJ.fmtDate(d) + ': ' + Math.round(sec / 60) + ' мин практик' }; });
      return `<div class="glow soft"></div><div class="row" style="height:64px"><button data-go="profile" aria-label="Профиль">${avatarHTML()}</button></div>
        <div class="section-title mt8">Еженедельные инсайты<button class="more" data-act="weekly">Показать все</button></div>
        <button class="card week-card" data-act="weekly"><div class="week-head">${I('calendar', '', 2.1)}<span>${SJ.fmtDate(w.start)} — ${SJ.fmtDate(w.end)}</span></div>
          ${weekTools.length ? `<div class="week-tools">${weekTools.map((x) => `<div class="wt ${SJ.toolTone(x[0])}" title="${x[1]}: ${x[3]}" aria-label="${x[1]}: ${x[3]}">${x[0] === 'mood' ? SJ.moodIcon(w.moodAvg, 20) : SJ.toolIcon(x[0], 20)}<span class="c">${x[3]}</span></div>`).join('')}</div>` : `<div class="small muted" style="padding:14px 16px">На этой неделе записей пока нет. Начни с отметки настроения — и здесь появятся твои инструменты.</div>`}</button>
        <div class="section-title">Инсайты о настроении${unlocked ? '<button class="more" data-act="allMoods">Показать все</button>' : ''}</div>
        ${unlocked ? `<div class="card mood-card"><b class="h4">График настроения</b><p class="small muted mt4">Как меняется твоё настроение за неделю</p><div class="mt16">${SJ.chart.line(pts, { yTicks: [], fade: true, h: 160, yLabels: [['happy', 100], ['medium', 50], ['sad', 0]].map(([k, v]) => ({ v, img: `assets/tools/mood-${k}.svg`, s: 22 })), pl: 48 })}</div></div><p class="mood-cmp">${cmp}</p>`
        : `<div class="card"><b>Разблокируй инсайты: отметь настроение 2 раза</b><p class="small muted mt4">Чем больше отметок, тем точнее графики и выводы.</p><div class="row mt16" style="justify-content:space-around">${[0, 1, 2].map((i) => `<div class="center-t"><span style="width:44px;height:44px;border-radius:50%;display:grid;place-items:center;margin:0 auto;background:${moods.length > i ? 'var(--brand)' : 'var(--brand-soft)'}">${moods.length > i ? I('check', 'sm', 3) : i === 2 ? '🎉' : ''}</span><div class="xs bold mt8 faint">${['Первая', 'Вторая', 'Готово!'][i]}</div></div>`).join('')}</div><button class="btn btn-dark md mt16" data-go="mood">Отметить настроение</button></div>`}
        <div class="card mt12"><b>Практики за неделю</b><p class="small muted">Минуты дыхания и медитаций по дням</p><div class="mt12">${SJ.chart.bars(practice)}</div></div>
        ${st.profileRadar ? `<div class="card mt12"><b>Колесо жизненного баланса</b><div class="mt12">${SJ.chart.radar(st.profileRadar, 260)}</div><button class="btn btn-outline md mt12" data-go="balance">${I('target', 'sm')} Оценить заново</button></div>` : ''}`;
    },
    actions: { ...tabActs, weekly: () => SJ.weeklyReview(), allMoods: () => { SJ._tlFilter = ['mood']; SJ._tlView = 'all'; SJ.go('timeline'); } },
  });

  /* еженедельный обзор в формате историй */
  SJ.weeklyReview = async () => {
    const w = SJ.weekStats(0), p = SJ.weekStats(-1);
    const box = (label, val, sub = 'выполнено') => `<div class="card" style="text-align:center;min-width:220px;color:#1F1F1F;background:#fff"><div class="small bold brand-t" style="color:#4E6E2C">${label}</div><div class="stat mt8">${val}</div><div class="small muted mt4" style="color:#55554F">${sub}</div></div>`;
    const slides = [
      { title: 'Твой еженедельный обзор здесь!', text: 'Вот пара интересных фактов о твоей неделе.', art: A.calendar(180) },
      { title: 'Отметок настроения сделано', art: box('Отметки настроения', w.moodCount) + A.mascot(0.8, 120) },
      { title: 'Записей сделано', art: box('Записи в дневнике и блокноте', w.journal + w.notes) },
      { title: 'Ты проверил себя!', art: box('Пройденные тесты', w.tests) + `<div style="margin-left:-20px">${A.clipboard(110)}</div>` },
      { title: 'Ты уделил время дыханию', art: box('Общее время дыхания', SJ.fmtDur(w.breath), 'за неделю') + A.lungs(110) },
    ];
    if (w.moodAvg != null && p.moodAvg != null) {
      const d = w.moodAvg - p.moodAvg;
      slides.push({ title: Math.abs(d) < 5 ? 'Настроение на этой неделе было стабильным ⚖️' : d > 0 ? 'Настроение на этой неделе стало лучше 🌱' : 'Неделя была непростой — и ты справился', art: `<div class="card" style="min-width:240px;background:#fff;color:#1F1F1F"><div class="small bold" style="color:#4E6E2C;text-align:center">Среднее настроение</div><div class="mood-bar mt12"><i style="width:${w.moodAvg}%"></i></div><div class="row between xs bold mt8" style="color:#8F8D86"><span>прошлая: ${p.moodAvg}</span><span>эта: ${w.moodAvg}</span></div></div>` });
    } else if (w.moodAvg != null) slides.push({ title: 'Твоё среднее настроение', art: `<div class="card" style="min-width:240px;background:#fff;color:#1F1F1F"><div class="mood-bar"><i style="width:${w.moodAvg}%"></i></div><div class="center-t bold mt8">${C.moodWords(w.moodAvg)} · ${w.moodAvg}/100</div></div>` });
    slides.push({ title: 'Хочешь узнать больше? Загляни в инсайты', art: A.blob('wk', 'sage', 170) });
    const r = await SJ.stories({ title: `Еженедельный обзор · ${SJ.fmtDate(w.start, 1)} — ${SJ.fmtDate(w.end, 1)}`, slides, cta: 'Изучить инсайты', secondary: 'Закрыть' });
    if (r === 'cta' && SJ.parse().name !== 'insights') SJ.go('insights');
  };

  /* ---------------- Обучающие истории для модулей ---------------- */
  const phone = (inner) => `<div style="width:190px;height:250px;border-radius:28px;background:#1F1F1F;padding:8px;box-shadow:none"><div style="width:100%;height:100%;border-radius:22px;background:#F5F4F0;overflow:hidden;display:grid;place-items:center;color:#1F1F1F">${inner}</div></div>`;
  SJ.intros = {
    breath: () => ({ title: 'Знакомство с дыханием', slides: [
      { title: 'Отойди от стресса и расслабься', text: 'Пойми, как использовать дыхание, чтобы сосредоточиться или успокоиться.', art: A.lungs(190) },
      { title: 'Техники для любой ситуации', text: 'Упражнения для сна, энергии, фокуса и спокойствия.', art: phone(A.blob('i1', 'sage', 130)) },
      { title: 'Настрой звук и вибрацию', text: 'Реши, как приложение будет вести тебя по упражнению.', art: phone(`<div class="center-t">${I('volume-2', 'xl')}<div class="bold mt8">Звук · Вибрация</div></div>`) },
      { title: 'Нажми ♡, чтобы сохранить любимые', text: 'Добавляй упражнения в избранное, чтобы возвращаться к ним чаще.', art: phone(`<div style="color:#4E6E2C">${I('heart', 'xl')}</div>`) },
    ], cta: 'Понятно!' }),
    med: () => ({ title: 'Знакомство с медитациями', slides: [
      { title: 'Выбери практику для расслабления', text: 'Медитации для снижения стресса, сна, осознанности и концентрации.', art: A.swirl('im', 'clay', 190) },
      { title: 'Позволь приложению быть твоим гидом', text: 'Садись удобно и следуй подсказкам на экране. Если в браузере есть русский голос — их можно слушать.', art: phone(A.swirl('im2', 'sage', 130)) },
      { title: 'Совершенствуй навык', text: 'Возвращайся в любое время, чтобы тренировать спокойствие.', art: A.mascot(0.85, 180) },
    ], cta: 'Понятно!' }),
    journal: () => ({ title: 'Умный дневник', slides: [
      { title: 'Вопрос дня — точка опоры', text: 'Каждый день новый вопрос, который помогает лучше понять себя.', art: A.notebook(180) },
      { title: 'Пиши, говори или фотографируй', text: 'Добавляй к записям голосовые заметки и фото.', art: phone(`<div class="row" style="gap:14px">${I('mic', 'lg')}${I('camera', 'lg')}${I('image', 'lg')}</div>`) },
      { title: 'Записи остаются только у тебя', text: 'Записи хранятся на устройстве, а после входа через Google — и в твоём Google Диске. Мы их не видим.', art: A.blob('ij', 'olive', 170) },
    ], cta: 'Понятно!' }),
    tests: () => ({ title: 'Отчёты о самочувствии', slides: [
      { title: 'Узнай себя лучше', text: 'Короткие проверенные опросники о настроении, тревоге и удовлетворённости жизнью.', art: A.clipboard(180) },
      { title: 'Отвечай честно', text: 'У каждого теста свои правила. Здесь нет правильных и неправильных ответов.', art: phone(`<div style="width:80%">${['Совсем нет', 'Несколько дней', 'Почти каждый день'].map((x, i) => `<div style="padding:8px 10px;border-radius:10px;margin:6px 0;background:${i === 1 ? '#B0D382' : '#fff'};font-size:12px;font-weight:700">${x}</div>`).join('')}</div>`) },
      { title: 'Повтори тест, чтобы увидеть прогресс', text: 'История результатов поможет заметить перемены.', art: SJ.chart.line([{ label: 'янв', value: 40 }, { label: 'фев', value: 55 }, { label: 'мар', value: 62 }, { label: 'апр', value: 74 }], { h: 140 }) },
    ], cta: 'Понятно!' }),
    affirm: () => ({ title: 'Знакомство с аффирмациями', slides: [
      { title: 'Создавай полезные модели мышления', text: 'Перестраивай негативные мысли и поддерживай хорошее настроение.', art: A.chatBubbles(190) },
      { title: 'Преврати упражнения для ума в привычку', text: 'Регулярные позитивные «перезагрузки» со временем укрепляют разум.', art: phone(`<div style="width:100%;height:100%;position:relative">${A.scene('aff', 'mountains')}<b style="position:absolute;inset:0;display:grid;place-items:center;color:#fff;padding:14px;text-align:center;font-size:14px">Я выбираю спокойствие</b></div>`) },
      { title: 'Нажми ♡, чтобы сохранить любимые', text: 'Листай вверх и добавляй в избранное то, что откликается.', art: phone(`<div style="color:#4E6E2C">${I('heart', 'xl')}</div>`) },
    ], cta: 'Понятно!' }),
    quotes: () => ({ title: 'Знакомство с цитатами', slides: [
      { title: 'Будь уверен в любой ситуации', text: 'Поднимай себе настроение вдохновляющими мыслями.', art: A.chatBubbles(190) },
      { title: 'Используй цитаты для силы духа', text: 'Небольшая рефлексия каждый день укрепляет разум.', art: phone(`<div style="width:100%;height:100%;position:relative">${A.scene('qq', 'dusk')}<b style="position:absolute;inset:0;display:grid;place-items:center;color:#fff;padding:14px;text-align:center;font-size:14px">Медленно — тоже движение</b></div>`) },
      { title: 'Нажми ♡, чтобы сохранить любимые', text: 'Собирай свою коллекцию цитат в избранном.', art: phone(`<div style="color:#4E6E2C">${I('heart', 'xl')}</div>`) },
    ], cta: 'Понятно!' }),
    challenges: () => ({ title: 'Знакомство с челленджами', slides: [
      { title: 'Испытай себя и повеселись', text: 'Прими новый вызов и стань ближе к своей цели.', art: A.flag(190) },
      { title: 'Пройди испытание за один день', text: 'На выполнение даётся 24 часа. Отметь результат и добавь фото!', art: phone(`<div class="center-t"><div class="stat" style="font-size:34px">23:59</div><div class="small bold">осталось</div></div>`) },
      { title: 'Возвращайся к завершённым', text: 'Отмечай успехи и смотри на свои достижения.', art: A.tree(12, 190) },
    ], cta: 'Изучить челленджи', secondary: 'Закрыть' }),
    sounds: () => ({ title: 'Знакомство со звуками', slides: [
      { title: 'Погрузись в успокаивающие звуки', text: 'Подготовься ко сну или просто расслабься под звуки природы и музыку.', art: A.headphones(190) },
      { title: 'Звуки живые', text: 'Они не записаны заранее, а рождаются прямо в приложении — и никогда не повторяются в точности.', art: phone(`<div class="row" style="gap:10px;font-size:34px">🌧️🔥🌊</div>`) },
    ], cta: 'Понятно!' }),
    firstaid: () => ({ title: 'Первая помощь', slides: [
      { title: 'Быстрое облегчение, когда тяжело', text: 'Простые техники для моментов, когда накрывает.', art: A.lifebuoy(190) },
      { title: 'Советы для любых ситуаций', text: 'Подавленность, тревога, стресс, паническая атака — у каждой свои приёмы.', art: phone(A.blob('fa', 'sand', 130)) },
      { title: 'Первая помощь в одном движении', text: 'На телефоне можно просто встряхнуть устройство — раздел откроется сам. Это можно отключить в настройках.', art: A.phoneShake(190) },
    ], cta: 'Понятно!' }),
    community: () => ({ title: 'Сообщество', slides: [
      { title: 'Вопрос дня', text: 'Каждый день — новый вопрос. Отвечай и поддерживай других.', art: A.people(190) },
      { title: 'Сначала ответь сам', text: 'Ответы других откроются после твоего. Так разговор остаётся честным.', art: A.chatBubbles(170) },
    ], cta: 'Понятно!' }),
    notif: () => ({ title: 'Уведомления о заботе о себе', slides: [
      { title: 'Не забывай о себе', text: 'Получай напоминание, когда пора позаботиться о себе.', art: A.mascot(0.85, 200) },
      { title: 'Вырабатывай прочные привычки', text: 'Не теряй стрик благодаря мягким напоминаниям.', art: A.tree(20, 200) },
      { title: 'Реши, когда получать уведомления', text: 'Настрой напоминания под своё расписание.', art: A.bell(170) },
      { title: 'Важен каждый маленький шаг', text: 'Посмотри на картину своего самочувствия в целом.', art: SJ.chart.line([{ label: 'пн', value: 40 }, { label: 'вт', value: 52 }, { label: 'ср', value: 48 }, { label: 'чт', value: 63 }, { label: 'пт', value: 70 }], { h: 140 }) },
    ], cta: 'Разрешить уведомления', secondary: 'Закрыть' }),
    geo: () => {
      const h = (CFG.helplines || {})[SJ.state.settings.country] || {};
      return { title: 'Местоположение', duration: 7500, slides: [
        { title: 'Помощь — рядом с тобой', text: 'Мы определим твою страну, чтобы сразу показывать телефоны доверия и экстренные номера, которые работают именно там.', art: A.lifebuoy(190) },
        { title: 'Только страна — и только один раз', text: 'Мы узнаём лишь страну и не храним координаты. Для определения страны они один раз передаются сервису BigDataCloud. Сменить страну можно в любой момент в «Телефонах доверия».', art: phone(`<div class="center-t" style="color:#4E6E2C">${I('globe', 'xl')}<div class="bold mt8" style="color:#1F1F1F">${E(h.name || 'Твоя страна')} ${h.flag || ''}</div></div>`) },
      ], cta: 'Разрешить геолокацию', secondary: 'Не сейчас' };
    },
  };
  SJ.askNotifications = async (force) => {
    const n = SJ.state.settings.notif;
    if (n.asked && !force) return;
    n.asked = true; SJ.save();
    const r = await SJ.stories(SJ.intros.notif());
    if (r === 'cta') await SJ.enableNotifications();
  };
  /* мягкое напоминание: небольшая карточка над меню, не перекрывает экран.
     Показывается не больше двух раз, второй раз — не раньше чем через 3 дня. */
  SJ.notifNudge = () => {
    const n = SJ.state.settings.notif;
    if (n.enabled || n.asked || !('Notification' in window) || Notification.permission === 'denied') return;
    if ((n.nudges || 0) >= 2 || (n.nudgedAt && Date.now() - n.nudgedAt < 3 * 864e5)) return;
    if (document.querySelector('.nudge')) return;
    n.nudges = (n.nudges || 0) + 1; n.nudgedAt = Date.now(); SJ.save();
    const box = document.createElement('div');
    box.className = 'nudge';
    box.innerHTML = `<span class="nudge-ic">${I('bell', 'sm')}</span><span class="grow"><b>Включить напоминания?</b><span class="small muted">Мягко напомним позаботиться о себе и не потерять стрик.</span><span class="row mt8"><button class="btn btn-dark sm" data-n="on">Включить</button></span></span><button class="nudge-x" data-n="x" aria-label="Не сейчас">${I('x', 'sm')}</button>`;
    const close = () => { box.classList.add('out'); setTimeout(() => box.remove(), 300); };
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-n]'); if (!b) return;
      close();
      if (b.dataset.n === 'on') { n.asked = true; SJ.save(); await SJ.enableNotifications(); }
    });
    document.getElementById('app').appendChild(box);
    SJ.onLeave(close);
  };
  SJ.askGeo = async (force) => {
    const st = SJ.state;
    if (st.seen.geoAsked && !force) return;
    st.seen.geoAsked = 1; SJ.save();
    const r = await SJ.stories(SJ.intros.geo());
    // ждём только ответа на запрос разрешения; страна определяется в фоне
    if (r === 'cta') await new Promise((res) => { SJ.detectCountry(false, res); setTimeout(res, 20000); });
  };
})();
