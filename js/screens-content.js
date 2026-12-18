/* =========================================================
   Sen Jurek — аффирмации, цитаты, челленджи, сообщество,
   статьи, первая помощь, телефоны доверия
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, C = SJ.C, A = SJ.art, I = SJ.icon, E = SJ.esc, CFG = window.SJ_CONFIG;
  const APP = CFG.appName;

  /* =================== АФФИРМАЦИИ И ЦИТАТЫ =================== */
  function catalog(kind) {
    const list = kind === 'affirm' ? C.affirmations : C.quotes, title = kind === 'affirm' ? 'Аффирмации' : 'Цитаты', base = kind === 'affirm' ? 'affirm' : 'quote';
    return {
      render: () => `${SJ.topbar({ right: SJ.infoBtn() })}<h1 class="h1">${title}</h1>
        <div class="hscroll mt16"><button class="ex-feature" data-go="${base}/all" style="background:#1F1F1F"><div style="position:absolute;inset:0;opacity:.85">${A.scene(base + 'all', 'aurora')}</div><div class="lbl">${SJ.toolIcon(kind === 'affirm' ? 'affirmations' : 'quotes', 26)}<div><b>Все подряд</b><small>Случайный порядок</small></div></div></button>
        <button class="ex-feature" data-go="${base}/fav" style="background:var(--brand)"><div style="position:absolute;right:16px;top:16px;color:#1F1F1F">${I('heart', 'xl')}</div><div class="lbl">${I('heart', 'sm')}<div><b>Избранные</b><small>${SJ.state.favorites.filter((f) => f.type === base).length} шт.</small></div></div></button></div>
        <div class="pick-grid mt20">${list.map((c) => `<button class="pick" data-go="${base}/${c.id}" style="min-height:118px;background:var(--surface);box-shadow:var(--shadow)"><span class="emo" style="font-size:36px">${c.emo}</span>${E(c.title)}</button>`).join('')}</div>`,
      mount() { SJ.introOnce(kind === 'affirm' ? 'affirm' : 'quotes', SJ.intros[kind === 'affirm' ? 'affirm' : 'quotes']); },
      actions: { info: () => SJ.stories(SJ.intros[kind === 'affirm' ? 'affirm' : 'quotes']()) },
    };
  }
  function feed(kind) {
    const list = kind === 'affirm' ? C.affirmations : C.quotes, base = kind === 'affirm' ? 'affirm' : 'quote';
    const items = (cat) => {
      if (cat === 'fav') return SJ.state.favorites.filter((f) => f.type === base).map((f) => { const [c, i] = f.id.split(':'); const cc = list.find((x) => x.id === c); return cc && cc.items[+i] != null ? { c: cc, i: +i } : null; }).filter(Boolean);
      if (cat === 'all') { const all = list.flatMap((c) => c.items.map((_, i) => ({ c, i }))); const r = SJ.seeded('mix' + SJ.today()); return all.sort(() => r() - 0.5); }
      const c = list.find((x) => x.id === cat); return c ? c.items.map((_, i) => ({ c, i })) : [];
    };
    // 3 новых текста на сегодня: сначала непрочитанные из выбранной темы, затем из других
    const daily = (cat) => {
      const st = SJ.state; st.daily = st.daily || {}; st.seenTexts = st.seenTexts || {};
      const key = base + ':' + SJ.today();
      if (!st.daily[key]) {
        const seenSet = new Set(st.seenTexts[base] || []);
        const all = list.flatMap((c) => c.items.map((_, i) => c.id + ':' + i));
        const r = SJ.seeded(key);
        const mine = all.filter((id) => id.startsWith(cat + ':') && !seenSet.has(id));
        const other = all.filter((id) => !id.startsWith(cat + ':') && !seenSet.has(id)).sort(() => r() - 0.5);
        let pick = mine.concat(other).slice(0, 3);
        if (pick.length < 3) { st.seenTexts[base] = []; pick = pick.concat(all.filter((id) => !pick.includes(id)).sort(() => r() - 0.5)).slice(0, 3); }
        st.daily[key] = pick;
        st.seenTexts[base] = [...new Set([...(st.seenTexts[base] || []), ...pick])];
        Object.keys(st.daily).filter((k) => !k.endsWith(SJ.today())).forEach((k) => delete st.daily[k]);
        SJ.save();
      }
      return st.daily[key].map((id) => { const [c, i] = id.split(':'); const cc = list.find((x) => x.id === c); return cc && cc.items[+i] != null ? { c: cc, i: +i } : null; }).filter(Boolean);
    };
    return {
      cls: 'flush',
      render: (a, q) => {
        const cat = a[0], isDaily = q.daily === '1', arr = isDaily ? daily(cat) : items(cat);
        const title = isDaily ? (kind === 'affirm' ? 'Аффирмации на сегодня' : 'Цитаты на сегодня') : cat === 'fav' ? 'Избранные' : cat === 'all' ? 'Все подряд' : (list.find((x) => x.id === cat) || {}).title;
        if (!arr.length) return `${SJ.topbar({ title })}<div class="empty" style="padding:40px 20px">${I('heart', 'xl')}<b style="color:var(--ink)">Здесь пока пусто</b><span class="small">Нажимай ♡ на карточках, чтобы сохранить любимые.</span><button class="btn btn-dark sm mt8" data-go="${base}/all" data-replace>Смотреть все</button></div>`;
        const kinds = SJ.art.sceneKinds;
        return `<div class="feed-top"><button class="icon-btn" data-back style="color:#fff">${I('chevron-left', '', 2.2)}</button><div class="title">${E(title)}</div><span class="small bold" id="fc" style="width:44px;text-align:right;padding-right:8px">1/${arr.length}</span></div>
          <div class="feed" id="feed">${arr.map((x, k) => { const it = x.c.items[x.i], text = Array.isArray(it) ? it[0] : it, author = Array.isArray(it) ? it[1] : ''; const fid = x.c.id + ':' + x.i, fav = SJ.isFav(base, fid);
            return `<section class="feed-card" data-k="${k}"><div class="scene">${A.scene(fid, kinds[(SJ.hash(fid) + k) % kinds.length])}</div><div class="txt">${kind === 'quote' ? '<span style="font-size:60px;line-height:0;opacity:.35;display:block;height:26px">“</span>' : ''}${E(text)}${kind === 'quote' && author ? `<span class="author">— ${E(author)}</span>` : ''}</div>
              <div class="acts"><button class="round" data-act="share" data-t="${E(text)}${author ? ' — ' + E(author) : ''}">${I('share')}</button><button class="round ${fav ? 'on' : ''}" data-act="fav" data-id="${fid}">${I('heart')}</button></div>${k === 0 && arr.length > 1 ? '<div class="feed-hint">Листай вверх ↑</div>' : ''}</section>`; }).join('')}</div>`;
      },
      mount(el, a, q) {
        const f = el.querySelector('#feed'); if (!f) return;
        if (q.i != null) { const target = [...f.children].findIndex((s) => s.querySelector('[data-id]').dataset.id === a[0] + ':' + q.i); if (target > 0) setTimeout(() => (f.scrollTop = target * f.clientHeight), 30); }
        const seen = new Set(), fc = el.querySelector('#fc');
        const need = Math.min(3, f.children.length);
        const io = new IntersectionObserver((ents) => ents.forEach((en) => {
          if (!en.isIntersecting) return;
          const k = +en.target.dataset.k; fc.textContent = k + 1 + '/' + f.children.length;
          if (!seen.has(k)) {
            seen.add(k);
            const st = SJ.state, id = en.target.querySelector('[data-id]').dataset.id; st.textLog = st.textLog || [];
            if (!st.textLog.some((x) => x.k === base && x.id === id && SJ.dayKey(x.ts) === SJ.today())) { st.textLog.push({ k: base, id, ts: Date.now() }); st.textLog = st.textLog.slice(-600); SJ.save(); }
          }
          if (seen.size === need) SJ.completeTask(kind === 'affirm' ? 'affirmations' : 'quotes');
        }), { root: f, threshold: 0.6 });
        [...f.children].forEach((c) => io.observe(c));
        SJ.onLeave(() => io.disconnect());
      },
      actions: {
        fav: (t) => { const on = SJ.toggleFav(base, t.dataset.id); t.classList.toggle('on', on); SJ.vibrate(10); },
        share: (t) => SJ.share(t.dataset.t + '\n\n— из ' + APP),
      },
    };
  }
  SJ.route('affirmations', catalog('affirm'));
  SJ.route('quotes', catalog('quote'));
  SJ.route('affirm', feed('affirm'));
  SJ.route('quote', feed('quote'));

  /* =================== ЧЕЛЛЕНДЖИ =================== */
  const DAY = 24 * 3600e3;
  function chState() {
    const ch = SJ.state.challenges;
    if (ch.active && !ch.active.done && Date.now() - ch.active.acceptedAt > DAY) { ch.history.unshift({ ...ch.active, expired: true }); ch.active = null; SJ.save(); }
    if (ch.active && ch.active.done) ch.active = null;
    return ch;
  }
  const left = (ms) => { ms = Math.max(0, ms); const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60000), s = Math.floor((ms % 60000) / 1000); return SJ.pad(h) + ':' + SJ.pad(m) + ':' + SJ.pad(s); };
  const untilMidnight = () => { const d = new Date(); d.setHours(24, 0, 0, 0); return d - Date.now(); };
  SJ.route('challenges', {
    render: () => {
      const ch = chState(), today = SJ.todayChallenge(), act = ch.active, doneToday = ch.history.find((h) => h.done && SJ.dayKey(h.doneAt) === SJ.today());
      const c = act || today;
      const status = act ? `<span class="row xs bold" style="gap:6px">${I('timer', 'xs')} Осталось <span data-cd="${act.acceptedAt + DAY}">${left(act.acceptedAt + DAY - Date.now())}</span></span>` : doneToday ? `<span class="row xs bold brand-t" style="gap:6px">${I('circle-check', 'xs')} Сегодня выполнен</span>` : `<span class="row xs bold faint" style="gap:6px">${I('timer', 'xs')} 24 ч</span>`;
      const hist = ch.history.filter((h) => h.done);
      return `${SJ.topbar({ title: 'Челленджи', right: SJ.infoBtn() })}<div class="section-title mt8">Челлендж сегодня</div>
        <button class="card tap" style="width:100%;text-align:left" data-go="challenge"><div class="row" style="align-items:flex-start"><div class="grow"><div class="small faint bold">${E(c.cat)}</div><div class="h4 mt4" style="line-height:1.35">${E(c.text)}</div><div class="mt12">${status}</div></div>${A.blob(c.id, 'clay', 84)}</div></button>
        <div class="section-title">Мои вызовы</div>
        ${hist.length ? `<div class="cards">${hist.map((h) => `<div class="card"><div class="row xs bold" style="gap:6px">${I('circle-check', 'xs')} ${SJ.fmtDateY(h.doneAt)}</div><div class="h4 mt8" style="line-height:1.35">${E(h.text)}</div>${(h.photos || []).length ? `<div class="media-row mt12">${h.photos.map((p) => `<div class="thumb" style="width:72px;height:90px"><img data-media="${p}" alt=""></div>`).join('')}</div>` : ''}</div>`).join('')}</div>`
        : `<div class="empty"><svg width="60" height="30" viewBox="0 0 60 30"><path d="M4 22c6-10 10-10 14 0s8 10 12 0 8-14 12-4 6 8 14-6" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg><span>Ни один челлендж пока не выполнен</span></div>`}`;
    },
    mount(el) {
      SJ.introOnce('challenges', SJ.intros.challenges).then((r) => r === 'secondary' && 0);
      const iv = setInterval(() => el.querySelectorAll('[data-cd]').forEach((s) => (s.textContent = left(+s.dataset.cd - Date.now()))), 1000);
      SJ.onLeave(() => clearInterval(iv));
    },
    actions: { info: () => SJ.stories(SJ.intros.challenges()) },
  });
  SJ.route('challenge', {
    render: () => {
      const ch = chState(), act = ch.active, c = act || SJ.todayChallenge();
      const goal = C.goals.find((g) => g.id === c.goal);
      if (!act) {
        const doneToday = ch.history.find((h) => h.done && h.id === c.id && SJ.dayKey(h.doneAt) === SJ.today());
        return `<div class="flex-screen">${SJ.topbar({ title: 'Челленджи' })}<span class="chip static brand" style="align-self:center">🎯 Новый вызов на сегодня</span>
          <div style="display:grid;place-items:center;flex:1;min-height:200px" class="float">${A.blob(c.id, 'clay', 200)}</div>
          <h1 class="h1">${E(c.text)}</h1><p class="muted mt12">Мы выбрали этот челлендж, чтобы поддержать тебя в цели «${E(goal ? goal.label : 'Забота о себе')}».</p>
          <div class="bottom-cta">${doneToday ? `<div class="center-t bold brand-t mb16">Ты уже выполнил этот вызов сегодня 🎉</div><button class="btn btn-dark" data-back>Назад</button>` : `<p class="center-t small bold mb8">На выполнение — 24 часа с момента принятия</p><button class="btn btn-dark" data-act="accept">Принять вызов</button>`}</div></div>`;
      }
      return `<div class="flex-screen">${SJ.topbar({ title: 'Челленджи' })}<div style="display:grid;place-items:center" class="float">${A.blob(c.id, 'clay', 140)}</div>
        <h1 class="h1 mt16">${E(c.text)}</h1><p class="muted mt12">Время пошло — у тебя всё получится! Не забудь сфотографировать результат.</p>
        <div class="media-row mt20" id="phs">${(act.photos || []).map((p) => `<div class="thumb" style="width:84px;height:84px"><img data-media="${p}" alt=""><button class="rm" style="top:6px;bottom:auto" data-act="rmP" data-id="${p}">${I('x', 'xs', 2.6)}</button></div>`).join('')}<button class="card flat center-t" style="width:84px;height:84px;padding:0;display:grid;place-items:center;border:1.5px dashed var(--line-2);background:var(--bg)" data-act="add"><span>${I('plus')}<div class="xs bold">Добавить</div></span></button></div>
        <input type="file" id="chf" accept="image/*" class="hidden">
        <div class="bottom-cta"><p class="center-t small bold mb8">Осталось <span data-cd="${act.acceptedAt + DAY}">${left(act.acceptedAt + DAY - Date.now())}</span></p><button class="btn btn-dark" data-act="done">Отметить вызов выполненным</button><button class="btn btn-ghost mt8" data-act="drop">Отказаться от вызова</button></div></div>`;
    },
    mount(el) {
      const iv = setInterval(() => el.querySelectorAll('[data-cd]').forEach((s) => (s.textContent = left(+s.dataset.cd - Date.now()))), 1000);
      SJ.onLeave(() => clearInterval(iv));
      const f = el.querySelector('#chf');
      if (f) f.addEventListener('change', async (e) => { for (const file of e.target.files) { const id = await SJ.media.put(await SJ.compressImage(file)); SJ.state.challenges.active.photos.push(id); } SJ.save(); SJ.refresh(); });
    },
    actions: {
      accept: () => {
        const c = SJ.todayChallenge();
        SJ.state.challenges.active = { id: c.id, text: c.text, cat: c.cat, goal: c.goal, acceptedAt: Date.now(), photos: [] };
        SJ.completeTask('challenges'); SJ.save();
        SJ.dialog(`<div style="display:grid;place-items:center">${A.blob(c.id, 'clay', 110)}</div><h2 class="h2 mt16">Удачи, ${E(SJ.firstName())}!</h2><p class="muted mt8">Время пошло — ты справишься! Не забудь сделать фото своего результата.</p><button class="btn btn-dark mt20" data-act="close">Да, я понял!</button>`, {}, { onClose: () => SJ.refresh() });
      },
      add: () => document.getElementById('chf').click(),
      rmP: (t) => { const a = SJ.state.challenges.active; a.photos = a.photos.filter((p) => p !== t.dataset.id); SJ.media.del(t.dataset.id); SJ.save(); SJ.refresh(); },
      done: () => { const ch = SJ.state.challenges; ch.history.unshift({ ...ch.active, done: true, doneAt: Date.now() }); ch.active = null; SJ.markActive(); SJ.save(); SJ.toast('Вызов выполнен! 🎉'); SJ.afterActivity('__back'); },
      drop: async () => { if (!(await SJ.confirm({ title: 'Отказаться от вызова?', text: 'Ничего страшного — завтра будет новый.', ok: 'Отказаться' }))) return; const ch = SJ.state.challenges; (ch.active.photos || []).forEach((p) => SJ.media.del(p)); ch.active = null; SJ.save(); SJ.back(); },
    },
  });

  /* =================== СООБЩЕСТВО =================== */
  const qIndex = () => SJ.hash('cq' + SJ.today()) % C.communityQuestions.length;
  const postHTML = (p, mine) => {
    const rx = SJ.state.community.reactions[p.pid] || '';
    const comments = SJ.state.community.comments[p.pid] || [];
    return `<div class="post"><div class="who"><span class="avatar" ${p.dark ? 'style="background:#1F1F1F"' : ''}>${p.ava}</span><div class="grow"><b>${E(p.name)}</b><div class="xs faint bold">${E(p.when)}</div></div>${mine ? `<button class="icon-btn" data-act="pmenu" data-pid="${p.pid}">${I('ellipsis', 'sm')}</button>` : ''}</div>
      <p class="mt12" style="font-size:16px">${E(p.text)}</p>
      <div class="reacts">${C.reactions.map(([k, e]) => `<button class="react ${rx === k ? 'on' : ''}" data-act="react" data-pid="${p.pid}" data-k="${k}">${e} ${rx === k ? 1 : 0}</button>`).join('')}</div>
      ${comments.map((c) => `<div class="row mt12 small" style="align-items:flex-start"><span class="avatar" style="width:26px;height:26px;font-size:12px">${SJ.state.profile.avatar || E((SJ.state.profile.name || '?')[0])}</span><span class="grow"><b>${E(SJ.firstName())}</b> ${E(c.text)}</span></div>`).join('')}
      <div class="input-pill mt12" style="box-shadow:none;padding:4px 4px 4px 14px"><input placeholder="${comments.length ? 'Добавить комментарий' : 'Добавить первый комментарий'}" data-cin="${p.pid}" maxlength="300"><button class="icon-btn" style="width:36px;height:36px" data-act="cm" data-pid="${p.pid}">${I('send-horizontal', 'sm')}</button></div></div>`;
  };
  SJ.route('community', {
    cls: 'white',
    render: () => {
      const qi = qIndex(), q = C.communityQuestions[qi], mine = SJ.state.community.answers[q];
      const team = { pid: 'team' + qi, dark: 1, name: 'Команда ' + (CFG.brandName || 'Sen Jurek'), ava: A.logo(22), when: 'Сегодня', text: C.teamAnswers[qi] };
      return `${SJ.topbar({ title: '', right: `<button class="icon-btn filled" data-go="community-history" aria-label="История">${I('history')}</button>` })}<h1 class="h1" style="margin-top:-8px">Сообщество</h1>
        <div class="card mt16" style="background:linear-gradient(160deg,var(--brand),#DDECC8);color:#1F1F1F;box-shadow:none;padding:20px"><div class="small bold" style="opacity:.7">Вопрос дня</div><div class="h2 mt8" style="line-height:1.3">${E(q)}</div>
          <div style="display:grid;place-items:center;margin:16px 0">${A.people(120)}</div>
          ${mine ? `<div class="center-t small bold">Спасибо, что поделился! Твой ответ ниже.</div>` : `<button class="btn btn-dark" data-go="community-answer">Ответить сейчас</button>`}</div>
        <div class="section-title">Ответы</div>
        ${mine ? `<div class="cards">${postHTML({ pid: 'me' + qi, name: SJ.firstName(), ava: SJ.state.profile.avatar || E(SJ.firstName()[0].toUpperCase()), when: SJ.ago(mine.ts), text: mine.text }, true)}${postHTML(team)}</div>`
          : `<div style="position:relative"><div class="blurred">${postHTML(team)}</div><div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center">${I('eye-off', 'lg')}<b class="h4">Ответь, чтобы посмотреть ответы</b></div></div>`}
        <p class="xs faint mt20">Ответы видны только на этом устройстве. Чтобы делиться ответами между пользователями, сервису нужен сервер — см. README.</p>`;
    },
    mount(el) {
      SJ.introOnce('community', SJ.intros.community);
      el.querySelectorAll('[data-cin]').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.querySelector(`[data-act="cm"][data-pid="${i.dataset.cin}"]`).click(); }));
    },
    actions: {
      react: (t) => { const r = SJ.state.community.reactions; r[t.dataset.pid] = r[t.dataset.pid] === t.dataset.k ? '' : t.dataset.k; SJ.save(); SJ.refresh(); },
      cm: (t) => { const i = SJ.current.el.querySelector(`[data-cin="${t.dataset.pid}"]`), v = i.value.trim(); if (!v) return; const c = SJ.state.community.comments; (c[t.dataset.pid] = c[t.dataset.pid] || []).push({ text: v, ts: Date.now() }); SJ.save(); SJ.refresh(); },
      pmenu: (t) => { const q = C.communityQuestions[qIndex()]; SJ.menu(t, [{ label: 'Поделиться', icon: 'share', fn: () => SJ.share(q + '\n\n' + SJ.state.community.answers[q].text) }, { label: 'Изменить', icon: 'pencil', fn: () => SJ.go('community-answer') }, { label: 'Удалить', icon: 'trash-2', danger: true, fn: async () => { if (await SJ.confirm({ title: 'Удалить ответ?', ok: 'Удалить' })) { delete SJ.state.community.answers[q]; SJ.save(); SJ.refresh(); } } }]); },
    },
  });
  SJ.route('community-answer', {
    cls: 'white',
    render: () => { const q = C.communityQuestions[qIndex()], ex = SJ.state.community.answers[q]; return `<div class="flex-screen">${SJ.topbar({ back: 'close', right: `<button class="link on" data-act="pub">Опубликовать</button>` })}<h1 class="h2">${E(q)}</h1>
      <div class="row mt20"><span class="avatar">${SJ.state.profile.avatar || E(SJ.firstName()[0].toUpperCase())}</span><b>${E(SJ.firstName())}</b></div>
      <textarea class="bare-area mt12" id="ans" maxlength="600" placeholder="Поделись своим опытом или советом…">${E(ex ? ex.text : '')}</textarea>
      <p class="xs faint">Пиши бережно: здесь собираются люди, которым может быть непросто.</p></div>`; },
    mount: (el) => setTimeout(() => el.querySelector('#ans').focus(), 250),
    actions: { pub: () => { const v = document.getElementById('ans').value.trim(); if (v.length < 2) return SJ.toast('Напиши хотя бы пару слов'); const q = C.communityQuestions[qIndex()]; const ex = SJ.state.community.answers[q]; SJ.state.community.answers[q] = { text: v, ts: ex ? ex.ts : Date.now() }; SJ.markActive(); SJ.save(); SJ.back(); } },
  });
  SJ.route('community-history', {
    cls: 'white',
    render: () => {
      const ans = Object.entries(SJ.state.community.answers).sort((a, b) => b[1].ts - a[1].ts);
      return `${SJ.topbar()}<h1 class="h1">История</h1>${ans.length ? `<div class="cards mt16">${ans.map(([q, a]) => `<div><p class="bold">${E(q)}</p><div class="post mt8"><div class="who"><span class="avatar">${SJ.state.profile.avatar || E(SJ.firstName()[0].toUpperCase())}</span><div><b>${E(SJ.firstName())}</b><div class="xs faint bold">${SJ.fmtDateY(a.ts)}</div></div></div><p class="mt8">${E(a.text)}</p></div></div>`).join('')}</div>`
        : `<div class="empty">${A.people(140)}<b class="h3" style="color:var(--ink)">Ответов пока нет</b><span>Похоже, ты ещё не ответил ни на один вопрос сообщества.</span><button class="btn btn-dark sm mt8" data-go="community-answer">Ответить на вопрос дня</button></div>`}`;
    },
  });

  /* =================== СТАТЬИ =================== */
  const artThumb = (a, h = 90) => `<div style="height:${h}px;border-radius:16px;background:linear-gradient(135deg,var(--brand-soft),var(--sand));display:grid;place-items:center;overflow:hidden">${A.blob(a.id, a.pal, h * 0.9)}</div>`;
  SJ.route('articles', {
    cls: 'white',
    render: () => {
      const cat = SJ._artCat || 'Все', feat = C.articles.find((a) => a.featured), list = C.articles.filter((a) => cat === 'Все' || a.cat === cat);
      return `${SJ.topbar()}<h1 class="h1">Статьи</h1>
        <button class="card tap mt16" style="width:100%;text-align:left;padding:0;overflow:hidden" data-go="article/${feat.id}"><div style="position:relative">${artThumb(feat, 170).replace('border-radius:16px', 'border-radius:0')}<span class="badge-new" style="position:absolute;left:14px;top:14px">РЕКОМЕНДУЕМОЕ</span></div><div style="padding:16px"><div class="h3">${E(feat.title)}</div><div class="xs faint bold mt8">${feat.min} минуты чтения</div></div></button>
        <div class="hscroll mt16">${C.articleCats.map((c) => `<button class="chip ${c === cat ? 'sel' : ''}" data-act="cat" data-c="${c}">${c}</button>`).join('')}</div>
        <div class="cards mt8">${list.map((a) => `<button class="row tap" style="text-align:left;align-items:center" data-go="article/${a.id}"><div style="width:110px;flex:none">${artThumb(a, 84)}</div><div class="grow"><div class="bold" style="line-height:1.3">${E(a.title)}</div><div class="xs faint bold mt4">${a.min} мин чтения${SJ.state.read.includes(a.id) ? ' · прочитано' : ''}</div></div></button>`).join('')}</div>`;
    },
    actions: { cat: (t) => { SJ._artCat = t.dataset.c; SJ.refresh(); } },
  });
  SJ.route('article', {
    cls: 'white',
    render: (a) => {
      const ar = C.articles.find((x) => x.id === a[0]); if (!ar) return '';
      const more = C.articles.filter((x) => x.id !== ar.id).slice(0, 3);
      return `${SJ.topbar({ right: `<button class="icon-btn" data-act="fav" style="${SJ.isFav('article', ar.id) ? 'color:var(--brand-deep)' : ''}">${I('heart', '', SJ.isFav('article', ar.id) ? 2.8 : 1.9)}</button>` })}
        <span class="chip static brand">${E(ar.cat)}</span><h1 class="h1 mt12">${E(ar.title)}</h1><div class="small faint bold mt8">${ar.min} минуты чтения</div>
        <div class="mt20">${artThumb(ar, 200)}</div><div class="article-body mt20">${ar.body}</div>
        <button class="btn btn-dark mt16" data-act="share">${I('share', 'sm')} Поделиться статьёй</button>
        <div class="section-title">Тебе также может понравиться</div><div class="cards">${more.map((x) => `<button class="row" style="text-align:left" data-go="article/${x.id}" data-replace><div style="width:96px;flex:none">${artThumb(x, 72)}</div><div class="grow"><div class="bold small" style="line-height:1.3">${E(x.title)}</div><div class="xs faint bold mt4">${x.min} мин чтения</div></div></button>`).join('')}</div>`;
    },
    mount(el, a) {
      const id = a[0]; let done = false;
      const mark = () => { if (done) return; done = true; const st = SJ.state; if (!st.read.includes(id)) st.read.push(id); st.readLog = st.readLog || []; if (!st.readLog.some((x) => x.id === id && SJ.dayKey(x.ts) === SJ.today())) st.readLog.push({ id, ts: Date.now() }); SJ.completeTask('articles'); };
      const t = setTimeout(mark, 15000);
      el.addEventListener('scroll', () => { if (el.scrollTop + el.clientHeight > el.scrollHeight - 300) mark(); }, { passive: true });
      SJ.onLeave(() => clearTimeout(t));
    },
    actions: {
      fav: (t, e, r) => { const on = SJ.toggleFav('article', r.args[0]); SJ.toast(on ? 'Добавлено в избранное' : 'Удалено из избранного'); SJ.refresh(); },
      share: (t, e, r) => { const ar = C.articles.find((x) => x.id === r.args[0]); SJ.share(`«${ar.title}» — статья в ${APP}`); },
    },
  });

  /* =================== ПЕРВАЯ ПОМОЩЬ =================== */
  const FRIEND_MSG = 'Привет! Мне сейчас непросто. Можешь побыть со мной на связи или созвониться, когда будет минутка?';
  SJ.route('firstaid', {
    render: () => `${SJ.topbar({ right: SJ.infoBtn() })}<h1 class="h1">Первая помощь</h1><p class="muted mt8">Быстрая поддержка, когда тебе нехорошо.</p>
      ${SJ.state.seen.geoAsked ? '' : `<div class="geo-card mt16"><span class="nudge-ic">${I('life-buoy', 'sm')}</span><span class="grow"><b>Телефоны доверия рядом с тобой</b><span class="small muted">Разреши определить страну — покажем номера, которые работают там, где ты сейчас. Координаты не сохраняются.</span><span class="row mt8" style="gap:8px"><button class="btn btn-dark sm" data-act="geoOk">Разрешить</button><button class="btn btn-ghost sm" data-act="geoNo">Не сейчас</button></span></span></div>`}
      <div class="pick-grid two mt20" style="gap:12px">${C.firstAid.map((f) => `<button class="card tap" style="text-align:left;padding:14px;min-height:150px;display:flex;flex-direction:column" data-go="${f.go || 'firstaid/' + f.id}"><div style="flex:1;display:grid;place-items:start">${f.id === 'helplines' ? `<span style="font-size:44px">📞</span>` : A.blob('fa' + f.id, f.pal, 78)}</div><b style="line-height:1.25">${E(f.title)}</b></button>`).join('')}</div>
`,
    // страна для телефонов доверия спрашивается здесь — небольшой карточкой, не перекрывая помощь
    actions: {
      info: () => SJ.stories(SJ.intros.firstaid()),
      geoOk: (t) => { SJ.state.seen.geoAsked = 1; SJ.save(); t.closest('.geo-card').remove(); SJ.detectCountry(false); },
      geoNo: (t) => { SJ.state.seen.geoAsked = 1; SJ.save(); t.closest('.geo-card').remove(); },
    },
  });
  SJ.route('firstaid-item', {
    render: (a) => {
      const f = C.firstAid.find((x) => x.id === a[0]); if (!f) return '';
      return `${SJ.topbar()}<h1 class="h1">${E(f.title)}</h1>${f.crisis ? `<div class="mt16">${SJ.crisisCard()}</div>` : ''}
        <div class="cards mt16">${f.cards.map((c, i) => `<button class="card ${c.go || c.act ? 'tap' : ''}" style="text-align:left;width:100%" ${c.go ? `data-go="${E(c.go)}"` : c.act ? `data-act="${c.act}"` : ''}>${A.dotIcon(c.icon)}<div class="h4 mt12" style="line-height:1.3">${E(c.title)}</div><p class="small muted mt4">${E(c.text)}</p>${c.go || c.act ? `<div class="row xs bold brand-t mt8" style="gap:4px">${c.act === 'msg' ? 'Написать сообщение' : 'Попробовать'} ${I('arrow-right', 'xs')}</div>` : ''}</button>`).join('')}</div>
        <p class="small faint mt24"><b>Дисклеймер.</b> Если у тебя есть опасения по поводу самочувствия, обратись к специалисту: врачу общей практики, психотерапевту или психиатру. В экстренной ситуации звони 112.</p>`;
    },
    actions: { msg: () => SJ.share(FRIEND_MSG, 'Сообщение близкому') },
  });
  // маршрут firstaid/:id ведёт на карточки категории
  const faRender = SJ.screens.firstaid.render;
  SJ.screens.firstaid.render = (a, q) => (a[0] ? SJ.screens['firstaid-item'].render(a, q) : faRender(a, q));
  SJ.screens.firstaid.actions.msg = () => SJ.share(FRIEND_MSG, 'Сообщение близкому');

  /* упражнение заземления 5-4-3-2-1 */
  const GSTEPS = [[5, 'eye', 'Назови 5 вещей, которые ты видишь', 'Оглянись: цвет стены, предмет на столе, свет из окна.'], [4, 'hand-heart', 'Найди 4 вещи, которые можешь потрогать', 'Ткань одежды, поверхность стола, свои ладони.'], [3, 'audio-lines', 'Прислушайся к 3 звукам', 'Шум улицы, гул техники, собственное дыхание.'], [2, 'wind', 'Заметь 2 запаха', 'Если запахов нет — вспомни два любимых.'], [1, 'heart', 'Скажи себе одно доброе слово', 'Например: «Я справляюсь. Я здесь, и я в безопасности».']];
  SJ.route('grounding', {
    render: () => '<div id="gr" class="root-fill"></div>',
    mount(el) { el._s = 0; el._c = 0; drawG(el); },
    actions: {
      tap: (t) => { const el = SJ.current.el; if (t.classList.contains('on')) return; t.classList.add('on'); t.style.background = 'var(--brand)'; t.innerHTML = I('check', 'sm', 3); el._c++; SJ.vibrate(10); if (el._c >= GSTEPS[el._s][0]) setTimeout(() => { el._s++; el._c = 0; drawG(el); }, 450); },
      skip: () => { const el = SJ.current.el; el._s++; el._c = 0; drawG(el); },
    },
  });
  function drawG(el) {
    const root = el.querySelector('#gr');
    if (el._s >= GSTEPS.length) { SJ.markActive(); root.innerHTML = `<div class="flex-screen">${SJ.topbar()}<div style="display:grid;place-items:center;flex:1">${A.mascot(0.85, 210)}</div><h1 class="h1 center-t">Ты здесь, в настоящем</h1><p class="lead center-t mt8">Сделай медленный вдох и выдох. Если всё ещё тяжело — попробуй дыхание или позвони близкому.</p><div class="bottom-cta"><button class="btn btn-dark" data-go="breath/relax" data-replace>Медленное дыхание</button><button class="btn btn-ghost mt8" data-back>Готово</button></div></div>`; return; }
    const s = GSTEPS[el._s];
    root.innerHTML = `<div class="glow soft"></div><div class="flex-screen">${SJ.topbar({ title: 'Заземление 5-4-3-2-1' })}<div class="ob-progress"><div class="bar"><i style="width:${(el._s / 5) * 100}%"></i></div></div>
      <div class="center-t mt32"><div class="stat" style="font-size:96px">${s[0]}</div><h1 class="h2 mt16">${s[2]}</h1><p class="muted mt8">${s[3]}</p></div>
      <div class="row mt32" style="justify-content:center;gap:12px;flex-wrap:wrap">${[...Array(s[0])].map(() => `<button data-act="tap" style="width:56px;height:56px;border-radius:50%;background:var(--surface);box-shadow:var(--shadow);display:grid;place-items:center"></button>`).join('')}</div>
      <p class="center-t xs faint bold mt16">Нажимай на кружок каждый раз, когда находишь что-то</p>
      <div class="bottom-cta"><button class="btn btn-ghost" data-act="skip">Дальше</button></div></div>`;
  }
  const hlCountry = (k, v, open, isDef) => `<div class="country" data-c="${k}" data-s="${E((v.name + ' ' + (v.alias || '') + ' ' + k).toLowerCase())}">
      <button class="head" data-act="tog" data-k="${k}"><span class="flag">${v.flag || '🌐'}</span><span class="grow"><b>${E(v.name)}</b>${isDef ? '<span class="xs bold brand-t" style="display:block">Страна по умолчанию</span>' : ''}</span>${I(open ? 'chevron-down' : 'chevron-right', 'sm')}</button>
      ${open ? `<div class="body">${v.items.map((x) => `<div class="hl"><div class="grow"><div class="bold small">${E(x.title)}</div>${x.note ? `<div class="xs muted mt4">${E(x.note)}</div>` : ''}</div><a class="btn btn-dark sm" href="tel:${E(x.phone.replace(/[^0-9+]/g, ''))}">${I('phone', 'xs')} ${E(x.phone)}</a></div>`).join('')}
        ${isDef ? '' : `<button class="btn btn-outline md mt12" data-act="def" data-k="${k}">${I('circle-check', 'sm')} Сделать страной по умолчанию</button>`}</div>` : ''}</div>`;
  function helplinesView(title) {
    return {
      render: () => {
        const H = CFG.helplines, def = SJ.state.settings.country, open = SJ._hlOpen || def;
        const others = Object.entries(H).filter(([k]) => k !== def).sort((x, y) => x[1].name.localeCompare(y[1].name, 'ru'));
        return `${SJ.topbar()}<h1 class="h1">${title}</h1><p class="muted mt8">Звонок бесплатный — тебя выслушают и помогут. Если есть угроза жизни, звони в экстренную службу.</p>
          <div class="list-title">Страна по умолчанию</div>${H[def] ? hlCountry(def, H[def], open === def, true) : ''}
          <button class="btn btn-ghost sm mt4" data-act="geo" style="width:100%;white-space:nowrap;gap:8px;color:var(--brand-deep)">${I('globe', 'sm')} Определить по местоположению</button>
          <div class="list-title">Другие страны</div>
          <label class="search">${I('search', 'sm')}<input id="hlq" placeholder="Найти страну" autocomplete="off" value="${E(SJ._hlQ || '')}"></label>
          <div class="mt12" id="hlist">${others.map(([k, v]) => hlCountry(k, v, open === k, false)).join('')}</div>
          <div class="empty hidden" id="hlnone" style="padding:24px 10px"><span class="small">Такой страны пока нет в списке.</span></div>
          <div class="card mt16"><b class="small">Нет твоей страны?</b><p class="xs muted mt4">Международный справочник линий помощи подскажет номера почти для любой страны.</p><a class="btn btn-light md mt12" href="${E(CFG.helplineDirectory)}" target="_blank" rel="noopener">${I('globe', 'sm')} Открыть справочник</a></div>
          <button class="btn btn-ghost mt8" data-act="msg">${I('message-circle', 'sm')} Написать близкому</button>
          <p class="xs faint mt8">Номера указаны в файле настроек сервиса. Перед публикацией проверьте их актуальность.</p>`;
      },
      mount(el) {
        const q = el.querySelector('#hlq'), list = el.querySelector('#hlist'), none = el.querySelector('#hlnone');
        const filter = () => { const v = q.value.trim().toLowerCase(); SJ._hlQ = q.value; let n = 0; list.querySelectorAll('.country').forEach((c) => { const ok = !v || c.dataset.s.includes(v); c.classList.toggle('hidden', !ok); if (ok) n++; }); none.classList.toggle('hidden', n > 0); };
        q.addEventListener('input', filter); filter();
        SJ.onLeave(() => setTimeout(() => { if (!['helplines', 'country'].includes(SJ.parse().name)) { SJ._hlOpen = null; SJ._hlQ = ''; } }, 0));
      },
      actions: {
        tog: (t) => { const k = t.dataset.k; SJ._hlOpen = SJ._hlOpen === k || (!SJ._hlOpen && k === SJ.state.settings.country) ? '__none' : k; const top = SJ.current.el.scrollTop; SJ.refresh(); SJ.current.el.scrollTop = top; },
        def: (t) => { SJ.state.settings.country = t.dataset.k; SJ._hlOpen = t.dataset.k; SJ._hlQ = ''; SJ.save(); SJ.toast('Страна по умолчанию: ' + CFG.helplines[t.dataset.k].name); SJ.refresh(); SJ.current.el.scrollTop = 0; },
        msg: () => SJ.share(FRIEND_MSG, 'Сообщение близкому'),
        geo: async () => { const cc = await SJ.detectCountry(); if (cc && ['helplines', 'country'].includes(SJ.parse().name)) { SJ._hlOpen = cc; SJ.refresh(); } },
      },
    };
  }
  SJ.route('helplines', helplinesView('Телефоны доверия'));
  SJ.helplinesView = helplinesView;
  SJ.route('country', helplinesView('Страна по умолчанию'));
})();
