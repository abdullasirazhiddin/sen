/* =========================================================
   Sen Jurek — языки интерфейса: қазақша, русский, English
   Исходный текст приложения написан по-русски. Для казахского и английского
   подключается словарь js/lang/<код>.js: «русская строка» → перевод.
   Переводчик проходит по готовой странице (тексты, подсказки, подписи)
   и следит за изменениями, поэтому экраны не нужно переписывать.
   В словаре можно писать шаблоны:
     {name} — имя пользователя,  # — любое число (или #1, #2 — по порядку),
     {0}, {1} — любой фрагмент (он тоже переводится, если есть в словаре).
   Чтобы текст не переводился (записи пользователя, ответы ИИ), у элемента
   ставится атрибут translate="no".
   ========================================================= */
(function () {
  'use strict';
  const SJ = (window.SJ = window.SJ || {});
  window.SJ_DICT = window.SJ_DICT || {};

  /* ---------- языки ---------- */
  SJ.LANGS = [
    { id: 'kk', code: 'KZ', name: 'Қазақша', hello: 'Қазақша сөйлесейік', html: 'kk', locale: 'kk-KZ' },
    { id: 'ru', code: 'RU', name: 'Русский', hello: 'Говорим по-русски', html: 'ru', locale: 'ru-RU' },
    { id: 'en', code: 'EN', name: 'English', hello: "Let's speak English", html: 'en', locale: 'en-GB' },
  ];
  SJ.langInfo = (id) => SJ.LANGS.find((l) => l.id === id) || SJ.LANGS[1];
  SJ.lang = () => {
    const l = SJ.state && SJ.state.settings && SJ.state.settings.lang;
    return SJ.LANGS.some((x) => x.id === l) ? l : 'ru';
  };

  /* ---------- круглые флаги (SVG: эмодзи-флаги не отображаются в Windows) ---------- */
  let fid = 0;
  SJ.flag = (id, size = 22) => {
    const k = 'fl' + ++fid, c = `<clipPath id="${k}"><circle cx="15" cy="15" r="15"/></clipPath>`;
    let g = '';
    if (id === 'ru') g = '<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#0039A6"/><rect y="20" width="30" height="10" fill="#D52B1E"/>';
    else if (id === 'en') g = '<rect width="30" height="30" fill="#012169"/><path d="M-6 0 36 30M36 0-6 30" stroke="#fff" stroke-width="6"/><path d="M-6 0 36 30M36 0-6 30" stroke="#C8102E" stroke-width="2.4"/><path d="M15 0v30M0 15h30" stroke="#fff" stroke-width="9"/><path d="M15 0v30M0 15h30" stroke="#C8102E" stroke-width="5"/>';
    else {
      let rays = '';
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x1 = 16 + Math.cos(a) * 5.6, y1 = 12.5 + Math.sin(a) * 5.6, x2 = 16 + Math.cos(a) * 7.4, y2 = 12.5 + Math.sin(a) * 7.4; rays += `M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}`; }
      g = `<rect width="30" height="30" fill="#00AFCA"/><circle cx="16" cy="12.5" r="4.4" fill="#FEC50C"/><path d="${rays}" stroke="#FEC50C" stroke-width="1.2" stroke-linecap="round"/><path d="M9.5 21.2c2.2 1.7 4.4 2.2 6.5 2.2s4.3-.5 6.5-2.2" stroke="#FEC50C" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M5 4v22" stroke="#FEC50C" stroke-width="1.3" stroke-dasharray="1.6 1.2"/>`;
    }
    return `<svg class="flag" viewBox="0 0 30 30" width="${size}" height="${size}" aria-hidden="true"><defs>${c}</defs><g clip-path="url(#${k})">${g}</g><circle cx="15" cy="15" r="14.5" fill="none" stroke="rgba(0,0,0,.12)"/></svg>`;
  };

  /* ---------- язык браузера ---------- */
  SJ.detectLang = () => {
    const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'ru']).map((x) => String(x).toLowerCase().split(/[-_]/)[0]);
    for (const b of list) if (b === 'kk' || b === 'ru' || b === 'en') return b;
    // точного совпадения нет: в странах, где привычен русский, — русский, иначе английский
    for (const b of list) if (['ky', 'uz', 'tg', 'tk', 'be', 'uk', 'az', 'hy', 'ka', 'mn'].includes(b)) return 'ru';
    return 'en';
  };

  /* ---------- словарь ---------- */
  const CYR = /[А-Яа-яЁё]/;
  let dict = null, templates = [], numKeys = null, cache = new Map(), outs = new Set();
  const compile = (d) => {
    dict = d || null; cache = new Map(); templates = []; numKeys = new Map(); outs = new Set();
    if (!dict) return;
    for (const k in dict) {
      outs.add(dict[k]);
      if (/\{\d\}/.test(k)) {
        const groups = [];
        const re = k.split(/(\{\d\}|#\d?)/).map((p) => {
          let m = /^\{(\d)\}$/.exec(p); if (m) { groups.push({ s: +m[1] }); return '(.+?)'; }
          if (/^#\d?$/.test(p)) { groups.push({ num: true }); return '(\\d+(?:[.,]\\d+)?)'; }
          return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        }).join('');
        templates.push({ re: new RegExp('^' + re + '$'), groups, out: dict[k] });
      } else if (k.includes('#')) numKeys.set(k, dict[k]);
    }
    templates.sort((a, b) => b.re.source.length - a.re.source.length);
  };
  const fillNums = (out, nums) => { let i = 0; return out.replace(/#(\d)?/g, (m, n) => (n ? nums[+n - 1] : nums[i++]) ?? m); };
  /* в английском — правильное число после цифры: 1 minute / 5 minutes */
  const EN_UNITS = { minute: 'minutes', hour: 'hours', day: 'days', week: 'weeks', month: 'months', year: 'years', second: 'seconds', time: 'times', entry: 'entries', note: 'notes', task: 'tasks', practice: 'practices', session: 'sessions', breath: 'breaths', cycle: 'cycles', point: 'points', test: 'tests', record: 'records', mark: 'marks', reply: 'replies', challenge: 'challenges', step: 'steps', article: 'articles', meditation: 'meditations', sound: 'sounds', exercise: 'exercises', question: 'questions', answer: 'answers', word: 'words', drop: 'drops', item: 'items', min: 'min' };
  const EN_SING = Object.fromEntries(Object.entries(EN_UNITS).map(([a, b]) => [b, a]));
  const enPlural = (s) => s.replace(/\b(\d+)(\s+)([a-z]+)\b/g, (m, n, sp, w) => {
    if (+n === 1 && EN_SING[w]) return n + sp + EN_SING[w];
    if (+n !== 1 && EN_UNITS[w]) return n + sp + EN_UNITS[w];
    return m;
  });

  function lookup(key, strict) {
    if (!dict || !key) return null;
    const ck = strict ? '\u0001' + key : key;
    if (cache.has(ck)) return cache.get(ck);
    let out = null;
    if (Object.prototype.hasOwnProperty.call(dict, key)) out = dict[key];
    // имя пользователя → {name}
    const nm = SJ.state && SJ.state.profile && (SJ.state.profile.name || '').trim();
    const fn = nm && SJ.firstName ? SJ.firstName() : '';
    let k2 = key;
    if (out == null && nm) {
      for (const n of [nm, fn]) if (n && key.includes(n)) { k2 = key.split(n).join('{name}'); break; }
      if (k2 !== key && Object.prototype.hasOwnProperty.call(dict, k2)) out = dict[k2];
    }
    // числа → #
    if (out == null && /\d/.test(k2)) {
      const nums = [], k3 = k2.replace(/\d+(?:[.,]\d+)?/g, (m) => { nums.push(m); return '#'; });
      if (numKeys.has(k3)) out = fillNums(numKeys.get(k3), nums);
    }
    // абзац из нескольких предложений: если каждое предложение есть в словаре
    let sent = null;
    if (out == null && /[.!?…]\s/.test(key)) {
      const parts = key.split(/(?<=[.!?…])\s+(?=[«"(\p{Lu}\d])/u);
      if (parts.length > 1 && parts.length < 16) {
        // жадно: сначала самые длинные цепочки предложений (в словаре бывают ключи из 2–3 предложений)
        const tr = []; let i = 0, all = true, any = false;
        while (i < parts.length) {
          let j = parts.length, t = null;
          for (; j > i; j--) { if (j - i === parts.length) continue; t = lookup(parts.slice(i, j).join(' '), true); if (t != null) break; }
          if (t != null) { tr.push(t); any = true; i = j; } else { tr.push(parts[i]); all = false; i++; }
        }
        if (all) out = tr.join(' '); else if (any) sent = tr.join(' ');
      }
    }
    // шаблоны с {0}
    if (out == null) {
      for (const t of templates) {
        const m = t.re.exec(k2);
        if (!m) continue;
        const strs = {}, nums = [];
        t.groups.forEach((g, i) => { if (g.num) nums.push(m[i + 1]); else strs[g.s] = m[i + 1]; });
        out = fillNums(t.out.replace(/\{(\d)\}/g, (x, n) => { const v = strs[n]; if (v == null) return x; const tv = lookup(v.trim()); return tv != null ? tv : v; }), nums);
        break;
      }
    }
    // «😊 радость», «• Пункт» — переводим текст после значка
    if (out == null) {
      const m = /^([^\p{L}\d«“"(]+)(\p{L}[\s\S]*)$/u.exec(key);
      if (m) { const t = lookup(m[2], strict); if (t != null) out = m[1] + t; }
    }
    // со строчной буквы: «радость» → как «Радость»
    if (out == null && /^\p{Ll}/u.test(key)) {
      const t = lookup(key.charAt(0).toUpperCase() + key.slice(1), strict);
      if (t != null) out = t.charAt(0).toLocaleLowerCase(SJ.lang()) + t.slice(1);
    }
    // без конечной точки / двоеточия
    if (out == null && /[.!?…:]$/.test(key) && key.length > 2) {
      const t = lookup(key.slice(0, -1), strict);
      if (t != null) out = /[.!?…:]$/.test(t) ? t : t + key.slice(-1);
    }
    // перечисление через запятую и «и»
    if (out == null && /, | и | · /.test(key) && key.length < 200) {
      const parts = key.split(/(, | и | · )/);
      let hit = 0, n = 0;
      const tr = parts.map((p, i) => { if (i % 2) return p === ' и ' ? ' ' + (lookup('и') || 'и') + ' ' : p; n++; if (!CYR.test(p)) { hit++; return p; } const t = lookup(p, true); if (t != null) { hit++; return t; } return p; });
      if (hit === n) out = tr.join('');
    }
    // «Подпись: значение»
    if (out == null) {
      const m = /^([^:]{1,40}): (.+)$/.exec(key);
      if (m) {
        const l = lookup(m[1] + ':', true) ?? ((x) => (x == null ? null : x + ':'))(lookup(m[1], true));
        const r = CYR.test(m[2]) ? lookup(m[2], true) : m[2];
        if (l != null && r != null) out = l + ' ' + r;
      }
    }
    // частичный перевод абзаца лучше, чем никакого
    if (out == null && sent && !strict) out = sent;
    if (out != null) {
      if (k2 !== key && nm) out = out.split('{name}').join(k2 === key ? nm : (key.includes(nm) ? nm : fn));
      if (SJ.lang() === 'en') out = enPlural(out);
    }
    if (cache.size > 6000) cache.clear();
    cache.set(ck, out);
    return out;
  }

  /* перевод строки для кода (сообщения бота, уведомления, «Поделиться») */
  SJ.t = (s) => {
    if (s == null || SJ.lang() === 'ru' || !dict) return s;
    const str = String(s);
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(str);
    const key = m[2].replace(/[ \t]+/g, ' ');
    let out = lookup(key);
    if (out == null && key.includes('\n')) out = key.split('\n').map((line) => (line.trim() ? lookup(line.trim()) ?? line : line)).join('\n');
    return out == null ? str : m[1] + out + m[3];
  };

  /* ---------- перевод страницы ---------- */
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  const skip = (el) => !el || (el.closest && el.closest('[translate="no"],script,style,textarea'));
  function trNode(n) {
    const v = n.nodeValue;
    if (!v || n.__sj === v || !CYR.test(v)) return;
    if (skip(n.parentElement)) return;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(v);
    const key = m[2].replace(/\s+/g, ' ');
    if (outs.has(key)) { n.__sj = v; return; }
    const out = lookup(key);
    if (out != null && out !== key) n.nodeValue = m[1] + out + m[3];
    else if (SJ.i18n.debug && out == null) SJ.i18n.misses.add(key);
    n.__sj = n.nodeValue;
  }
  function trAttrs(el) {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v || !CYR.test(v) || outs.has(v)) continue;
      const done = el.__sja || (el.__sja = {});
      if (done[a] === v) continue; // уже переведено — не трогаем, иначе наблюдатель зациклится
      const out = lookup(v.trim().replace(/\s+/g, ' '));
      if (out != null && out !== v) { done[a] = out; el.setAttribute(a, out); }
      else { done[a] = v; if (SJ.i18n.debug && out == null) SJ.i18n.misses.add(v.trim()); }
    }
  }
  function apply(root) {
    if (!dict || SJ.lang() === 'ru' || !root) return;
    if (root.nodeType === 3) return trNode(root);
    if (root.nodeType !== 1) return;
    if (root.tagName === 'TEXTAREA' || root.tagName === 'INPUT') { if (!skip(root.parentElement)) trAttrs(root); return; }
    if (skip(root)) return;
    trAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => {
        if (n.nodeType !== 1) return NodeFilter.FILTER_ACCEPT;
        if (n.getAttribute('translate') === 'no' || /^(SCRIPT|STYLE)$/.test(n.tagName)) return NodeFilter.FILTER_REJECT;
        if (n.tagName === 'TEXTAREA') { trAttrs(n); return NodeFilter.FILTER_REJECT; }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) trNode(n); else trAttrs(n); }
  }
  let obs = null;
  function watch() {
    const app = document.getElementById('app');
    if (obs || !app) return;
    obs = new MutationObserver((list) => {
      if (!dict || SJ.lang() === 'ru') return;
      for (const r of list) {
        if (r.type === 'characterData') trNode(r.target);
        else if (r.type === 'attributes') trAttrs(r.target);
        else r.addedNodes.forEach(apply);
      }
    });
    obs.observe(app, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  /* ---------- загрузка и смена языка ---------- */
  const loading = {};
  function loadDict(id) {
    if (id === 'ru') return Promise.resolve(null);
    if (window.SJ_DICT[id]) return Promise.resolve(window.SJ_DICT[id]);
    if (loading[id]) return loading[id];
    return (loading[id] = new Promise((res) => {
      const s = document.createElement('script');
      s.src = 'js/lang/' + id + '.js?v=' + (SJ.version || '1');
      s.onload = () => res(window.SJ_DICT[id] || null);
      s.onerror = () => { delete loading[id]; res(null); };
      document.head.appendChild(s);
    }));
  }
  const META = {
    ru: ['Sen Jurek — забота о себе каждый день', 'Sen Jurek помогает справляться со стрессом: трекер настроения, умный дневник, дыхание, медитации, звуки для сна и поддержка.'],
    kk: ['Sen Jurek — күн сайын өзіңе қамқорлық', 'Sen Jurek стресті жеңуге көмектеседі: көңіл-күй трекері, ақылды күнделік, тыныс алу, медитация, ұйқыға арналған дыбыстар және қолдау.'],
    en: ['Sen Jurek — everyday self-care', 'Sen Jurek helps you cope with stress: mood tracker, smart journal, breathing, meditations, sleep sounds and support.'],
  };
  function setDocLang(id) {
    document.documentElement.lang = SJ.langInfo(id).html;
    const m = META[id] || META.ru;
    document.title = m[0];
    const d = document.querySelector('meta[name="description"]'); if (d) d.setAttribute('content', m[1]);
  }
  SJ.i18n = {
    debug: false,
    misses: new Set(),
    apply,
    lookup,
    /* при самом первом запуске язык берётся из браузера */
    init() {
      const s = SJ.state.settings;
      if (!s.langChosen && !SJ.state.onboarded && !s.langAuto) { s.lang = SJ.detectLang(); s.langAuto = true; SJ.save(); }
      if (!SJ.LANGS.some((x) => x.id === s.lang)) s.lang = 'ru';
      setDocLang(s.lang);
      return loadDict(s.lang).then((d) => { compile(d); watch(); });
    },
    async set(id, opts = {}) {
      if (!SJ.LANGS.some((x) => x.id === id)) return;
      const d = await loadDict(id);
      if (id !== 'ru' && !d) { SJ.toast('Не удалось загрузить язык. Проверь соединение с интернетом.'); return; }
      const s = SJ.state.settings;
      s.lang = id; if (opts.chosen !== false) s.langChosen = true; SJ.save(true);
      compile(d); watch(); setDocLang(id);
      if (opts.refresh !== false && SJ.refresh) SJ.refresh();
    },
  };

  /* ---------- выбор языка: список и временная плашка ---------- */
  SJ.langOptions = (cur, act = 'lang') => `<div class="lang-list">${SJ.LANGS.map((l) => `<button class="lang-opt ${l.id === cur ? 'sel' : ''}" data-act="${act}" data-lang="${l.id}" translate="no">${SJ.flag(l.id, 34)}<span class="grow"><b>${l.name}</b><span class="lang-code">${l.code}</span></span><span class="lang-check">${SJ.icon ? SJ.icon('check', 'xs', 3) : '✓'}</span></button>`).join('')}</div>`;
  SJ.langSheet = () => SJ.sheet(`<h3 class="h3">Язык приложения</h3><p class="small muted mt8">Сменить язык можно в любой момент в настройках.</p><div class="mt16">${SJ.langOptions(SJ.lang(), 'pickLang')}</div>`,
    { pickLang: async (t, e, close) => { close(); await SJ.i18n.set(t.dataset.lang); } });
  /* плашка «🌐 [флаг] KZ» в правом верхнем углу — только во время первого знакомства */
  SJ.langPill = (inline) => {
    if (SJ.state.onboarded) return inline ? '' : '<span style="width:44px"></span>';
    const l = SJ.langInfo(SJ.lang());
    const pill = `<button class="lang-pill ${inline ? 'inline' : ''}" aria-label="Язык: ${l.name}" translate="no">${SJ.icon ? SJ.icon('globe', 'xs', 2) : ''}${SJ.flag(l.id, 18)}<b>${l.code}</b></button>`;
    return inline ? pill : `<span class="lp-slot">${pill}</span>`;
  };
  // нажатие на плашку работает на любом экране
  document.addEventListener('click', (e) => {
    const p = e.target.closest && e.target.closest('.lang-pill');
    if (p) { e.preventDefault(); e.stopPropagation(); SJ.langSheet(); }
  }, true);
})();
