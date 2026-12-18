/* =========================================================
   Sen Jurek — саморефлексия: настроение, дневник, блокнот, тесты
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, C = SJ.C, A = SJ.art, I = SJ.icon, E = SJ.esc, CFG = window.SJ_CONFIG;
  const APP = CFG.appName;

  /* =================== ТРЕКЕР НАСТРОЕНИЯ =================== */
  SJ.route('mood', {
    cls: 'flush',
    render: () => '<div id="mood-root" class="root-fill"></div>',
    mount(el) {
      ['sad', 'medium', 'happy'].forEach((k) => { new Image().src = `assets/tools/mood-${k}.svg`; }); // чтобы лицо на ползунке менялось без мигания
      el._m = { value: 50, factors: [], feelings: [], note: '' }; el._step = 1; drawMood(el);
    },
    actions: {
      x: () => SJ.back(),
      prev: () => { const el = SJ.current.el; el._step = el._step === 4 ? 1 : el._step - 1; if (el._step < 1) return SJ.back(); drawMood(el); },
      refine: () => { const el = SJ.current.el; el._step = 2; drawMood(el); },
      quick: () => saveMood(SJ.current.el),
      next: () => { const el = SJ.current.el; el._step++; drawMood(el); },
      pick: (t) => { const el = SJ.current.el, k = t.dataset.k, arr = el._m[t.dataset.f]; const i = arr.indexOf(k); if (i >= 0) arr.splice(i, 1); else arr.push(k); t.classList.toggle('sel'); },
      goStep: (t) => { const el = SJ.current.el; el._m.note = (el.querySelector('#note') || {}).value || el._m.note; el._step = +t.dataset.s; el._back4 = true; drawMood(el); },
      save: () => { const el = SJ.current.el; el._m.note = el.querySelector('#note').value.trim(); saveMood(el); },
    },
  });
  function drawMood(el) {
    const m = el._m, root = el.querySelector('#mood-root'), s = el._step;
    const contBtn = (label = 'Продолжить') => `<div class="bottom-cta" style="padding:14px 20px 20px"><button class="btn btn-dark" data-act="${el._back4 ? 'goStep' : 'next'}" data-s="4">${label}</button></div>`;
    if (s === 1) {
      root.innerHTML = `<div class="glow"></div><div class="flex-screen" style="padding:0 20px">
        <div class="row between" style="height:60px;margin:0 -10px"><button class="icon-btn" data-act="x">${I('x')}</button><span class="chip static">${I('clock', 'xs')} Сейчас, ${SJ.fmtTime(Date.now())}</span><span style="width:44px"></span></div>
        <h1 class="h1 center-t mt16">Как ты себя<br>чувствуешь?</h1>
        <div style="display:grid;place-items:center;margin:14px 0" id="masc">${A.mascot(m.value / 100, 230)}</div>
        <div class="center-t h3" id="mw">${C.moodWords(m.value)}</div>
        <input type="range" class="range mood-range k-${SJ.moodKind(m.value)} mt16" min="0" max="100" value="${m.value}" id="rng" style="--p:${m.value}%" aria-label="Настроение" aria-valuetext="${C.moodWords(m.value)}">
        <div class="row between small bold muted mt8"><span>Ужасно</span><span>Замечательно</span></div>
        <div class="bottom-cta" style="padding-top:24px"><button class="btn btn-dark" data-act="refine">Уточнить</button><button class="btn btn-ghost mt8" data-act="quick">Сохранить без подробностей</button></div></div>`;
      const r = root.querySelector('#rng'), mc = root.querySelector('#masc'), mw = root.querySelector('#mw');
      let raf = 0;
      r.addEventListener('input', () => {
        m.value = +r.value; r.style.setProperty('--p', m.value + '%');
        const k = SJ.moodKind(m.value);
        if (!r.classList.contains('k-' + k)) { r.classList.remove('k-sad', 'k-medium', 'k-happy'); r.classList.add('k-' + k); }
        cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { mc.innerHTML = A.mascot(m.value / 100, 230); mw.textContent = C.moodWords(m.value); r.setAttribute('aria-valuetext', mw.textContent); });
      });
      return;
    }
    if (s === 2 || s === 3) {
      const isF = s === 2, list = isF ? C.factors : C.feelings, key = isF ? 'factors' : 'feelings';
      root.innerHTML = `<div class="glow soft"></div><div class="flex-screen" style="padding:0 20px">${SJ.topbar({ backAct: 'prev' })}
        <h1 class="h1">${isF ? 'Что влияет на твоё настроение?' : 'Какие чувства ты испытываешь?'}</h1><p class="muted mt8">Можно выбрать несколько вариантов</p>
        <div class="pick-grid mt20">${list.map((x) => `<button class="pick ${m[key].includes(x[0]) ? 'sel' : ''}" data-act="pick" data-f="${key}" data-k="${x[0]}"><span class="emo">${x[1]}</span>${x[2]}</button>`).join('')}</div>
        ${el._back4 ? contBtn('Готово') : `<div class="bottom-cta" style="padding:14px 0 20px"><button class="btn btn-dark" data-act="next">Продолжить</button></div>`}</div>`;
      root.parentElement.scrollTop = 0;
      return;
    }
    el._back4 = false;
    const chips = (arr, dict) => arr.map((k) => { const x = dict.find((y) => y[0] === k); return x ? `<span class="chip static">${x[1]} ${x[2]}</span>` : ''; }).join('');
    root.innerHTML = `<div class="glow soft"></div><div class="flex-screen" style="padding:0 20px">${SJ.topbar({ backAct: 'prev', right: `<span class="small bold faint" style="padding:0 10px">${SJ.fmtTime(Date.now())}</span>` })}
      <h1 class="h1">Сводка по настроению</h1>
      <div class="h4 mt24">Настроение</div><div class="row mt8">${SJ.moodIcon(m.value, 34)}<div class="mood-bar grow"><i style="width:${m.value}%"></i></div><span class="tag">${C.moodWords(m.value)}</span><button class="icon-btn" data-act="goStep" data-s="1" style="width:36px;height:36px">${I('pencil', 'sm')}</button></div>
      <div class="h4 mt24">Что влияет на настроение?</div><div class="card flat mt8 row" style="flex-wrap:wrap;gap:8px;background:var(--surface)">${chips(m.factors, C.factors)}<button class="icon-btn" style="width:36px;height:36px;background:var(--bg)" data-act="goStep" data-s="2">${I('plus', 'sm')}</button></div>
      <div class="h4 mt20">Какие чувства?</div><div class="card flat mt8 row" style="flex-wrap:wrap;gap:8px">${chips(m.feelings, C.feelings)}<button class="icon-btn" style="width:36px;height:36px;background:var(--bg)" data-act="goStep" data-s="3">${I('plus', 'sm')}</button></div>
      <div class="h4 mt20">Заметки</div><textarea class="text-input mt8" id="note" placeholder="Что произошло? Что помогло бы сейчас?" rows="3">${E(m.note)}</textarea>
      <div class="bottom-cta" style="padding:14px 0 20px"><button class="btn btn-dark" data-act="save">Сохранить</button></div></div>`;
  }
  function saveMood(el) {
    const m = el._m;
    SJ.state.moods.push({ id: SJ.uid(), ts: Date.now(), value: m.value, factors: m.factors, feelings: m.feelings, note: m.note || '' });
    SJ.completeTask('mood'); SJ.save();
    SJ.toast(m.value < 30 ? 'Сохранено. Береги себя — загляни в «Первую помощь», если нужно' : 'Настроение отмечено');
    SJ.afterActivity('__back');
  }

  /* =================== ДНЕВНИК И БЛОКНОТ =================== */
  const audioPill = (a, rm) => `<div class="audio-pill" data-aid="${a.id}"><span class="wave">${[...Array(28)].map((_, i) => `<i style="height:${4 + ((SJ.hash(a.id + i) % 16))}px"></i>`).join('')}</span><span>${SJ.mmss(a.dur || 0)}</span><button class="play" data-act="playA" data-id="${a.id}">${I('play', 'xs')}</button>${rm ? `<button class="icon-btn" style="width:30px;height:30px" data-act="rmA" data-id="${a.id}">${I('x', 'xs')}</button>` : ''}</div>`;
  const photos = (arr, rm) => (arr && arr.length ? `<div class="media-row mt12">${arr.map((p) => `<div class="thumb"><img data-media="${p}" alt="Фото">${rm ? `<button class="rm" data-act="rmP" data-id="${p}">${I('x', 'xs', 2.6)}</button>` : ''}</div>`).join('')}</div>` : '');
  let curAudio = null;
  const mediaActs = {
    playA: async (t) => {
      const id = t.dataset.id;
      if (curAudio && curAudio._id === id && !curAudio.paused) { curAudio.pause(); t.innerHTML = I('play', 'xs'); return; }
      if (curAudio) curAudio.pause();
      document.querySelectorAll('.audio-pill .play').forEach((b) => (b.innerHTML = I('play', 'xs')));
      const u = await SJ.media.url(id); if (!u) return SJ.toast('Аудио не найдено');
      curAudio = new Audio(u); curAudio._id = id; curAudio.play(); t.innerHTML = I('pause', 'xs');
      curAudio.onended = () => (t.innerHTML = I('play', 'xs'));
    },
  };
  SJ.onLeave && 0;
  const entryCard = (x, kind) => `<div class="card"><div class="row between"><div class="grow">${x.q ? `<div class="h4" style="line-height:1.35">${E(x.q)}</div>` : ''}<div class="xs faint bold ${x.q ? 'mt4' : ''}">${SJ.fmtTime(x.ts)}</div></div></div>
      ${x.text ? `<p class="${x.q ? 'muted' : ''} mt8" style="white-space:pre-wrap">${E(x.text)}</p>` : ''}${photos(x.photos)}${(x.audios || []).map((a) => `<div class="mt12">${audioPill(a)}</div>`).join('')}
      <div class="row mt8" style="justify-content:flex-end"><button class="icon-btn" style="background:var(--brand-soft)" data-act="more" data-id="${x.id}" aria-label="Ещё">${I('ellipsis', 'sm')}</button></div></div>`;
  const listByDay = (arr, kind) => {
    let out = '', last = '';
    [...arr].sort((a, b) => b.ts - a.ts).forEach((x) => { const k = SJ.dayKey(x.ts); if (k !== last) { out += `<div class="section-title">${SJ.relDay(x.ts)}${SJ.relDay(x.ts).length < 8 ? ', ' + SJ.fmtDate(x.ts) : ''}</div>`; last = k; } out += `<div class="mb16">${entryCard(x, kind)}</div>`; });
    return out;
  };
  const entryMenu = (kind) => (t) => {
    const coll = kind === 'journal' ? SJ.state.journal : SJ.state.notes, x = coll.find((y) => y.id === t.dataset.id);
    if (!x) return;
    SJ.menu(t, [
      { label: 'Поделиться', icon: 'share', fn: () => SJ.share((x.q ? x.q + '\n\n' : '') + (x.text || '')) },
      { label: 'Редактировать', icon: 'pencil', fn: () => SJ.go((kind === 'journal' ? 'journal-edit/' : 'note-edit/') + x.id) },
      { label: 'Удалить', icon: 'trash-2', danger: true, fn: async () => {
        if (!(await SJ.confirm({ title: 'Удалить запись?', text: 'Восстановить её будет нельзя.', ok: 'Удалить' }))) return;
        (x.photos || []).forEach((p) => SJ.media.del(p)); (x.audios || []).forEach((a) => SJ.media.del(a.id));
        const i = coll.indexOf(x); coll.splice(i, 1); SJ.save(); SJ.refresh();
      } },
    ]);
  };

  SJ.route('journal', {
    cls: 'white',
    render: () => {
      const q = SJ._jq || SJ.pickBy(C.journalQuestions, 'jq' + SJ.today());
      return `${SJ.topbar({ right: SJ.infoBtn() })}<h1 class="h1">Умный дневник</h1>
        <div class="card soft mt16" style="padding:20px"><div class="small bold brand-t">Вопрос дня</div><div class="h2 mt8" style="line-height:1.3" id="jq">${E(q)}</div>
        <div class="row mt20" style="justify-content:flex-end;gap:10px"><button class="icon-btn" style="background:var(--surface)" data-act="other" aria-label="Другой вопрос">${I('rotate-cw')}</button><button class="icon-btn dark lg" data-act="write" aria-label="Ответить">${I('arrow-right')}</button></div></div>
        ${SJ.state.journal.length ? listByDay(SJ.state.journal, 'journal') : `<div class="empty">${A.notebook(110)}<b style="color:var(--ink)">Здесь появятся твои записи</b><span class="small">Ответь на вопрос дня — это займёт пару минут.</span></div>`}`;
    },
    mount() { SJ.introOnce('journal', SJ.intros.journal); SJ.onLeave(() => { if (curAudio) curAudio.pause(); }); },
    actions: {
      ...mediaActs,
      info: () => SJ.stories(SJ.intros.journal()),
      other: () => { const cur = document.getElementById('jq').textContent; let q; do q = SJ.rand(C.journalQuestions); while (q === cur); SJ._jq = q; document.getElementById('jq').textContent = q; },
      write: () => SJ.go('journal-edit/new?q=' + encodeURIComponent(document.getElementById('jq').textContent)),
      more: entryMenu('journal'),
    },
  });
  SJ.route('notes', {
    cls: 'white',
    render: () => `${SJ.topbar()}<h1 class="h1">Блокнот</h1><p class="muted mt8">Свободные заметки: мысли, планы, идеи — всё, что хочется выгрузить из головы.</p>
      ${SJ.state.notes.length ? listByDay(SJ.state.notes, 'note') : `<div class="empty">${A.notebook(110)}<b style="color:var(--ink)">Пока нет заметок</b><span class="small">Нажми на кнопку внизу, чтобы создать первую.</span></div>`}
      <button class="fab" data-go="note-edit/new" aria-label="Новая заметка">${I('square-pen', 'lg')}</button>`,
    mount() { SJ.onLeave(() => { if (curAudio) curAudio.pause(); }); },
    actions: { ...mediaActs, more: entryMenu('note') },
  });

  /* редактор записей: дневник и блокнот */
  function editor(kind) {
    return {
      cls: 'white flush',
      render: (a, q) => {
        const coll = kind === 'journal' ? SJ.state.journal : SJ.state.notes;
        const ex = a[0] !== 'new' ? coll.find((x) => x.id === a[0]) : null;
        const qText = ex ? ex.q : kind === 'journal' ? q.q || SJ.pickBy(C.journalQuestions, 'jq' + SJ.today()) : '';
        return `<div class="flex-screen" style="padding:0 20px">
          <div class="row between" style="height:60px;margin:0 -10px"><button class="icon-btn" data-act="cancel">${I('x')}</button><button class="link on" data-act="done">Готово</button></div>
          ${kind === 'journal' ? `<div class="row" style="align-items:flex-start"><h1 class="h2 grow" id="eq" style="line-height:1.3">${E(qText)}</h1>${ex ? '' : `<button class="icon-btn" data-act="reroll" style="color:var(--brand-deep)">${I('rotate-cw')}</button>`}</div>` : ''}
          <textarea class="bare-area mt12" id="etext" placeholder="Напиши свои мысли здесь…">${E(ex ? ex.text : '')}</textarea>
          <div id="emedia"></div><div class="spacer"></div>
          <div class="bottom-cta" style="background:transparent"><div class="row between" id="ebar"><span class="faint">${A.logo(32, { heart: 'var(--brand-soft)', leaf: 'var(--brand-deep)' })}</span>
            <div class="toolbar-float"><button class="icon-btn" data-act="rec" aria-label="Голосовая заметка">${I('mic')}</button><button class="icon-btn" data-act="cam" aria-label="Камера">${I('camera')}</button><button class="icon-btn" data-act="gal" aria-label="Фото">${I('image')}</button></div></div></div>
          <input type="file" id="fcam" accept="image/*" capture="environment" class="hidden"><input type="file" id="fgal" accept="image/*" multiple class="hidden"></div>`;
      },
      mount(el, a) {
        const coll = kind === 'journal' ? SJ.state.journal : SJ.state.notes;
        const ex = a[0] !== 'new' ? coll.find((x) => x.id === a[0]) : null;
        el._d = { photos: ex ? [...(ex.photos || [])] : [], audios: ex ? [...(ex.audios || [])] : [], added: [], ex };
        paintMedia(el);
        const ta = el.querySelector('#etext');
        const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.max(180, ta.scrollHeight) + 'px'; }; ta.addEventListener('input', grow); grow();
        if (!ex) setTimeout(() => ta.focus(), 300);
        const onFiles = async (files) => { for (const f of files) { const b = await SJ.compressImage(f); const id = await SJ.media.put(b); el._d.photos.push(id); el._d.added.push(id); } paintMedia(el); };
        el.querySelector('#fcam').addEventListener('change', (e) => onFiles([...e.target.files]));
        el.querySelector('#fgal').addEventListener('change', (e) => onFiles([...e.target.files]));
        SJ.onLeave(() => { stopRec(el, true); if (curAudio) curAudio.pause(); });
      },
      actions: {
        ...mediaActs,
        reroll: () => { const h = document.getElementById('eq'); let q; do q = SJ.rand(C.journalQuestions); while (q === h.textContent); h.textContent = q; },
        cam: () => document.getElementById('fcam').click(),
        gal: () => document.getElementById('fgal').click(),
        rmP: (t) => { const el = SJ.current.el; el._d.photos = el._d.photos.filter((p) => p !== t.dataset.id); paintMedia(el); },
        rmA: (t) => { const el = SJ.current.el; el._d.audios = el._d.audios.filter((x) => x.id !== t.dataset.id); paintMedia(el); },
        rec: async () => {
          const el = SJ.current.el;
          if (!navigator.mediaDevices || !window.MediaRecorder) return SJ.toast('Запись голоса не поддерживается в этом браузере');
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mr = new MediaRecorder(stream), chunks = []; const t0 = Date.now();
            mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
            mr.onstop = async () => { stream.getTracks().forEach((t) => t.stop()); if (el._recCancel || !chunks.length) return; const b = new Blob(chunks, { type: mr.mimeType || 'audio/webm' }); const id = await SJ.media.put(b); el._d.audios.push({ id, dur: Math.round((Date.now() - t0) / 1000) }); el._d.added.push(id); paintMedia(el); };
            el._rec = { mr, t0 }; el._recCancel = false; mr.start();
            const bar = el.querySelector('#ebar'); el._barHTML = bar.innerHTML;
            bar.innerHTML = `<div class="rec-bar grow"><button class="icon-btn" style="width:32px;height:32px" data-act="recX">${I('x', 'sm')}</button><span class="rec-dot"></span><span class="grow small" style="letter-spacing:2px">· · · · · · · · · ·</span><span id="rect">00:00</span><button class="play" style="width:34px;height:34px;border-radius:50%;background:var(--brand-deep);color:#fff;display:grid;place-items:center" data-act="recStop">${I('arrow-up', 'sm', 2.4)}</button></div>`;
            el._recIv = setInterval(() => { const r = el.querySelector('#rect'); if (r) r.textContent = SJ.mmss((Date.now() - t0) / 1000); }, 250);
          } catch (e) { SJ.toast('Нет доступа к микрофону'); }
        },
        recStop: () => stopRec(SJ.current.el),
        recX: () => stopRec(SJ.current.el, true),
        cancel: async () => {
          const el = SJ.current.el, text = el.querySelector('#etext').value.trim();
          if ((text && (!el._d.ex || text !== el._d.ex.text)) || el._d.added.length) { if (!(await SJ.confirm({ title: 'Выйти без сохранения?', ok: 'Выйти', cancel: 'Остаться' }))) return; }
          el._d.added.forEach((id) => SJ.media.del(id)); SJ.back();
        },
        done: async (t, e, r) => {
          const el = SJ.current.el; stopRec(el);
          await SJ.sleep(el._rec ? 300 : 0);
          const text = el.querySelector('#etext').value.trim(), d = el._d;
          const coll = kind === 'journal' ? SJ.state.journal : SJ.state.notes;
          if (!text && !d.photos.length && !d.audios.length) { if (d.ex) { coll.splice(coll.indexOf(d.ex), 1); SJ.save(); } return SJ.back(); }
          const q = kind === 'journal' ? el.querySelector('#eq').textContent : '';
          if (d.ex) { const removed = (d.ex.photos || []).filter((p) => !d.photos.includes(p)).concat((d.ex.audios || []).filter((x) => !d.audios.some((y) => y.id === x.id)).map((x) => x.id)); removed.forEach((id) => SJ.media.del(id)); Object.assign(d.ex, { text, photos: d.photos, audios: d.audios, edited: Date.now() }); SJ.save(); SJ.toast('Изменения сохранены'); return SJ.back(); }
          coll.push({ id: SJ.uid(), ts: Date.now(), q, text, photos: d.photos, audios: d.audios });
          if (kind === 'journal') { SJ.completeTask('journal'); SJ.save(); if (r && r.query.chain) { SJ.toast('Запись сохранена'); SJ.afterActivity('__home'); } else SJ.go('journal-after?q=' + encodeURIComponent(q), { replace: true }); }
          else { SJ.markActive(); SJ.save(); SJ.toast('Заметка сохранена'); SJ.afterActivity('__back'); }
        },
      },
    };
  }
  function stopRec(el, cancel) {
    if (!el || !el._rec) return;
    el._recCancel = !!cancel; clearInterval(el._recIv);
    try { el._rec.mr.stop(); } catch (e) {}
    el._rec = null; const bar = el.querySelector('#ebar'); if (bar && el._barHTML) bar.innerHTML = el._barHTML;
  }
  function paintMedia(el) {
    const d = el._d, box = el.querySelector('#emedia');
    box.innerHTML = photos(d.photos, true) + d.audios.map((a) => `<div class="mt12">${audioPill(a, true)}</div>`).join('');
    SJ.fillMedia(box);
  }
  SJ.route('journal-edit', editor('journal'));
  SJ.route('note-edit', editor('note'));
  SJ.route('journal-after', {
    cls: 'flush',
    render: () => `<div class="flex-screen" style="padding:0 22px"><div style="height:40px"></div><p class="muted bold">Плыть по течению</p><h1 class="h1 mt8">Хочешь ответить на другой вопрос?</h1><p class="lead mt8">Все ответы хранятся в твоём дневнике.</p>
      <div style="display:grid;place-items:center;flex:1">${A.notebook(170)}</div>
      <div class="bottom-cta"><button class="btn btn-dark" data-act="more">Окей, давай ещё</button><button class="btn btn-ghost mt8" data-act="fin">Пока я закончил</button></div></div>`,
    actions: {
      more: (t, e, r) => { let q; do q = SJ.rand(C.journalQuestions); while (q === r.query.q); SJ.go('journal-edit/new?q=' + encodeURIComponent(q) + '&chain=1', { replace: true }); },
      fin: (t, e, r) => {
        const q = r.query.q, st = SJ.state;
        if (Date.now() - (st.lastRatingAt || 0) < 14 * 864e5) return SJ.afterActivity('__back');
        st.lastRatingAt = Date.now(); SJ.save();
        const d = SJ.sheet(`<p class="muted bold">Оцени вопрос ⭐</p><h2 class="h2 mt8">Тебе понравился этот вопрос?</h2><p class="small muted mt8">${E(q)}</p><div class="stars mt20">${[1, 2, 3, 4, 5].map((n) => `<button data-act="st" data-n="${n}">${I('star', 'xl', 1.6)}</button>`).join('')}</div><button class="btn btn-ghost mt8" data-act="close">Пропустить</button>`,
          { st: (b, ev, close, ov) => { const n = +b.dataset.n; ov.querySelectorAll('.stars button').forEach((x, i) => { x.classList.toggle('on', i < n); x.querySelector('svg').setAttribute('fill', i < n ? 'currentColor' : 'none'); }); SJ.state.ratings[q] = n; SJ.save(); setTimeout(close, 450); } },
          { onClose: () => { SJ.toast('Спасибо! Запись сохранена'); SJ.afterActivity('__back'); } });
      },
    },
  });

  /* =================== ТЕСТЫ =================== */
  SJ.route('tests', {
    render: () => `${SJ.topbar({ right: SJ.infoBtn() })}<h1 class="h1">Отчёты о самочувствии</h1><p class="muted mt8">Пойми своё внутреннее «я», следи за прогрессом и узнай, когда стоит обратиться за поддержкой.</p>
      <div class="pick-grid two mt24" style="gap:12px">${C.tests.map((t) => { const last = SJ.state.tests.filter((x) => x.testId === t.id).sort((a, b) => b.ts - a.ts)[0]; return `<button class="card tap" style="text-align:left;padding:14px;display:flex;flex-direction:column;min-height:210px" data-go="test/${t.id}"><span class="xs bold faint">${t.min} минут</span><div style="display:grid;place-items:center;flex:1">${A.blob(t.id, t.pal, 92)}</div><b style="line-height:1.25">${E(t.title)}</b>${last ? `<span class="xs bold brand-t mt4">Последний: ${last.score} · ${SJ.fmtDate(last.ts, 1)}</span>` : ''}</button>`; }).join('')}</div>
      <div class="notice mt24">${I('info', 'sm')}<span class="small">Тесты помогают наблюдать за состоянием, но не ставят диагноз. В кризисной ситуации обратись к <a href="#/helplines">телефонам доверия</a>.</span></div>`,
    mount() { SJ.introOnce('tests', SJ.intros.tests); },
    actions: { info: () => SJ.stories(SJ.intros.tests()) },
  });
  SJ.route('test', {
    render: (a) => {
      const t = C.tests.find((x) => x.id === a[0]); if (!t) return '';
      const hist = SJ.state.tests.filter((x) => x.testId === t.id);
      return `<div class="flex-screen">${SJ.topbar({ right: SJ.infoBtn() })}<h1 class="h1">${E(t.title)}</h1>
        <div class="row mt12 small bold muted" style="gap:16px"><span class="row" style="gap:6px">${I('clock', 'sm')} ${t.min} минут</span><span class="row" style="gap:6px">${I('calendar', 'sm')} ${t.freq}</span></div>
        <div class="card mt20" style="display:grid;place-items:center;height:190px;background:linear-gradient(140deg,var(--brand-soft),var(--surface))">${A.blob(t.id, t.pal, 150)}</div>
        <p class="mt20" style="font-size:16px;line-height:1.6">${E(t.about)}</p><p class="small faint mt8">${E(t.short)} · ${t.items.length} вопросов</p>
        <div class="bottom-cta"><button class="btn btn-dark" data-go="test-run/${t.id}">Начать</button>${hist.length ? `<button class="btn btn-ghost mt8" data-go="test-history/${t.id}">Смотреть историю результатов (${hist.length})</button>` : ''}</div></div>`;
    },
    actions: { info: () => SJ.stories(SJ.intros.tests()) },
  });
  SJ.route('test-run', {
    render: () => '<div id="tr" class="root-fill"></div>',
    cls: 'flush',
    mount(el, a) { el._t = C.tests.find((x) => x.id === a[0]); el._ans = []; el._i = 0; drawQ(el); },
    actions: {
      x: async () => { if (SJ.current.el._ans.length && !(await SJ.confirm({ title: 'Прервать тест?', text: 'Ответы не сохранятся.', ok: 'Прервать' }))) return; SJ.back(); },
      prevQ: () => { const el = SJ.current.el; if (el._i === 0) return SJ.back(); el._i--; drawQ(el); },
      ans: (t) => { const el = SJ.current.el; el._ans[el._i] = +t.dataset.v; t.parentElement.querySelectorAll('.option').forEach((o) => o.classList.toggle('sel', o === t)); el.querySelector('#tcont').disabled = false; SJ.vibrate(8); },
      cont: () => nextQ(SJ.current.el),
    },
  });
  function drawQ(el) {
    const t = el._t, i = el._i, cur = el._ans[i];
    el.querySelector('#tr').innerHTML = `<div class="glow soft"></div><div class="flex-screen" style="padding:0 20px">
      <div class="ob-top"><button class="icon-btn" data-act="prevQ">${I('chevron-left', '', 2.2)}</button><div class="ob-progress"><div class="bar" style="width:140px"><i style="width:${((i + 1) / t.items.length) * 100}%"></i></div></div><button class="icon-btn" data-act="x">${I('x')}</button></div>
      <p class="muted">${E(t.prompt)}</p><h1 class="h2 mt8" style="line-height:1.3">${E(t.items[i])}</h1><p class="xs bold faint mt8">Вопрос ${i + 1} из ${t.items.length}</p>
      <div class="options mt24">${t.scale.map((s) => `<button class="option ${cur === s[1] ? 'sel' : ''}" data-act="ans" data-v="${s[1]}" style="padding:15px 16px">${E(s[0])}</button>`).join('')}</div>
      <div class="bottom-cta"><button class="btn btn-dark" id="tcont" data-act="cont" ${cur == null ? 'disabled' : ''}>${i === t.items.length - 1 ? 'Завершить' : 'Продолжить'}</button></div></div>`;
  }
  function nextQ(el) {
    if (el._ans[el._i] == null) return;
    if (el._i < el._t.items.length - 1) { el._i++; drawQ(el); return; }
    finishTest(el);
  }
  async function finishTest(el) {
    const t = el._t, raw = el._ans.reduce((s, v) => s + v, 0), score = raw * (t.mult || 1);
    const band = t.bands.find((b) => score >= b[0] && score <= b[1]) || t.bands[t.bands.length - 1];
    const crisis = t.crisisItem != null && el._ans[t.crisisItem] > 0;
    const res = { id: SJ.uid(), testId: t.id, ts: Date.now(), score, band: band[2], level: band[3], answers: el._ans, crisis };
    // экран обработки
    const steps = ['Анализируем твои ответы', 'Готовим отчёт', 'Подбираем рекомендации'];
    const root = el.querySelector('#tr');
    const paint = (k) => { root.innerHTML = `<div class="flex-screen center-t" style="padding:0 20px;justify-content:center;align-items:center"><div class="float">${A.clipboard(140)}</div><h1 class="h1 mt24">${k >= 3 ? 'Твой отчёт готов' : 'Готово'}</h1><p class="muted mt8">Узнай о себе больше</p><div class="check-list mt24" style="text-align:left">${steps.map((s, j) => `<div class="ci ${j < k ? 'done' : j === k ? 'run' : ''}"><span class="s">${j < k ? I('check', 'xs', 3) : ''}</span>${s}</div>`).join('')}</div></div>`; };
    for (let k = 0; k <= 3; k++) { paint(k); await SJ.sleep(650); if (SJ.current.el !== el) return; }
    SJ.state.tests.push(res); SJ.completeTask('tests'); SJ.save();
    SJ.go('test-result/' + res.id, { replace: true });
  }
  SJ.crisisCard = () => {
    const h = CFG.helplines[SJ.state.settings.country] || CFG.helplines.KG;
    return `<div class="crisis"><div class="h3">Если тебе сейчас очень тяжело</div><p class="small mt8" style="opacity:.85">Ты не один. Позвони — специалисты выслушают и помогут. Если есть угроза жизни, звони 112.</p>
      <div class="mt12">${h.items.slice(0, 3).map((x) => `<div class="phone-row"><div class="grow"><div class="bold small">${E(x.title)}</div>${x.note ? `<div class="xs" style="opacity:.7">${E(x.note)}</div>` : ''}</div><a href="tel:${E(x.phone)}" class="btn btn-brand sm">${I('phone', 'xs')} ${E(x.phone)}</a></div>`).join('')}</div>
      <button class="btn btn-ghost sm mt8" style="color:#fff;padding:0" data-go="country">Другая страна</button></div>`;
  };
  SJ.route('test-result', {
    render: (a) => {
      const r = SJ.state.tests.find((x) => x.id === a[0]); if (!r) return `${SJ.topbar()}<div class="empty">Результат не найден</div>`;
      const t = C.tests.find((x) => x.id === r.testId), tier = r.level < 0.45 ? 'low' : r.level < 0.75 ? 'mid' : 'high';
      const prev = SJ.state.tests.filter((x) => x.testId === t.id && x.ts < r.ts).sort((x, y) => y.ts - x.ts)[0];
      return `${SJ.topbar({ right: `<button class="icon-btn" data-act="share">${I('share')}</button>` })}
        <div class="row" style="align-items:flex-start"><div class="grow"><div class="stat">${r.score} ${t.id === 'who5' ? '<span class="h3">из 100</span>' : `<span class="h3">${SJ.plural(r.score, ['балл', 'балла', 'баллов'])}</span>`}</div><h1 class="h2 mt8">${E(r.band)}</h1><div class="row small bold faint mt8" style="gap:6px">${I('calendar', 'xs')} ${SJ.fmtDate(r.ts)}, ${SJ.fmtTime(r.ts)}</div></div>${A.mascot(r.level, 110)}</div>
        <div class="card mt16"><div class="xs bold faint">${E(t.title)} · ${E(t.short)}</div><div class="mood-bar mt12"><i style="width:${Math.round(r.level * 100)}%"></i></div><div class="row between xs bold faint mt8"><span>Нужно внимание</span><span>Всё хорошо</span></div>${prev ? `<p class="small mt12">Прошлый результат: <b>${prev.score}</b> (${SJ.fmtDate(prev.ts)})</p>` : ''}</div>
        ${r.crisis ? `<div class="mt16">${SJ.crisisCard()}</div>` : ''}
        <h3 class="h3 mt24">Что это означает?</h3><p class="mt8" style="line-height:1.6">${E(t.explain[tier])}</p>
        ${tier === 'low' && !r.crisis ? `<div class="mt16">${SJ.crisisCard()}</div>` : ''}
        <h3 class="h3 mt24">Рекомендуемые действия</h3><div class="card mt12">${C.recommend[tier].map((x, i) => `<div class="row ${i ? 'mt12' : ''}"><span style="color:var(--brand-deep)">${I('circle-check', 'sm')}</span><span class="small bold">${E(x)}</span></div>`).join('')}</div>
        <h3 class="h3 mt24">Позволь ${E(APP)} помочь</h3>
        <div class="hscroll mt12"><button class="card dark" style="width:200px;text-align:left" data-go="helplines">${I('phone', 'lg')}<div class="h4 mt16" style="color:#fff">Телефоны доверия</div><div class="xs mt4" style="opacity:.7">Срочная помощь — быстро</div></button>
        <button class="card brand" style="width:200px;text-align:left" data-go="affirmations">${SJ.toolIcon('affirmations', 40)}<div class="h4 mt12">Практика аффирмаций</div><div class="xs mt4">Настрой себя на позитив</div></button>
        <button class="card" style="width:200px;text-align:left" data-go="breath/release">${SJ.toolIcon('breathing', 40)}<div class="h4 mt12">Дыхание</div><div class="xs mt4 muted">Пара минут спокойствия</div></button></div>
        <p class="xs faint mt16">* ${E(APP)} не является медицинской организацией или медицинским инструментом. Тест используется для самонаблюдения и не заменяет клиническую оценку и диагноз.</p>
        <div class="bottom-cta"><button class="btn btn-outline" data-go="test-run/${t.id}" data-replace>Пройти тест ещё раз</button><button class="btn btn-dark mt8" data-act="fin">Закончить</button></div>`;
    },
    actions: {
      fin: () => SJ.afterActivity('tests'),
      share: (b, e, r) => { const x = SJ.state.tests.find((y) => y.id === r.args[0]); const t = C.tests.find((y) => y.id === x.testId); SJ.share(`Мой результат теста «${t.title}» в ${APP}: ${x.score} — ${x.band}`); },
    },
  });
  SJ.route('test-history', {
    render: (a) => {
      const t = C.tests.find((x) => x.id === a[0]); if (!t) return '';
      const h = SJ.state.tests.filter((x) => x.testId === t.id).sort((x, y) => x.ts - y.ts);
      return `${SJ.topbar()}<h1 class="h1">История результатов</h1><p class="muted mt8">${E(t.title)}</p>
        ${h.length > 1 ? `<div class="card mt16">${SJ.chart.line(h.map((r) => ({ label: SJ.fmtDate(r.ts, 1), value: r.score, tip: SJ.fmtDate(r.ts) + ': ' + r.score + ' — ' + r.band })), { min: 0, max: t.max, yTicks: [0, t.max / 2, t.max] })}</div>` : ''}
        <div class="cards mt16">${[...h].reverse().map((r) => `<button class="card tap row" style="text-align:left" data-go="test-result/${r.id}">${A.mascot(r.level, 48)}<div class="grow"><div class="bold">${r.score} ${t.id === 'who5' ? 'из 100' : SJ.plural(r.score, ['балл', 'балла', 'баллов'])} <span class="faint small">(${E(r.band)})</span></div><div class="xs faint bold">${SJ.fmtDateY(r.ts)}</div></div>${I('chevron-right', 'sm')}</button>`).join('')}</div>`;
    },
  });
})();
