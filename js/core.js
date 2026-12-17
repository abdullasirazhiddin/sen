/* =========================================================
   Sen Jurek — ядро: хранилище, медиа, маршрутизация, UI-примитивы
   ========================================================= */
(function () {
  'use strict';
  const SJ = (window.SJ = window.SJ || {});
  SJ.version = '1.6.0';
  const KEY = 'senjurek.v1';

  /* ---------------- Утилиты ---------------- */
  SJ.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  SJ.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  SJ.pad = (n) => String(n).padStart(2, '0');
  SJ.today = (d = new Date()) => d.getFullYear() + '-' + SJ.pad(d.getMonth() + 1) + '-' + SJ.pad(d.getDate());
  SJ.dayKey = (ts) => SJ.today(new Date(ts));
  SJ.keyToDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  SJ.addDays = (k, n) => { const d = SJ.keyToDate(k); d.setDate(d.getDate() + n); return SJ.today(d); };
  SJ.hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  SJ.seeded = (seed) => { let s = typeof seed === 'number' ? seed : SJ.hash(String(seed)); return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  SJ.pickBy = (arr, seed) => arr[SJ.hash(String(seed)) % arr.length];
  SJ.rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
  SJ.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  SJ.plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; };
  const MONTHS_G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MONTHS_S = ['янв.', 'февр.', 'мар.', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сент.', 'окт.', 'нояб.', 'дек.'];
  const MONTHS_N = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  SJ.WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  // для казахского и английского даты форматирует браузер (Intl), для русского — свои формы месяцев
  const intl = (o) => { const l = SJ.lang ? SJ.lang() : 'ru'; if (l === 'ru') return null; try { return new Intl.DateTimeFormat(SJ.langInfo(l).locale, o); } catch (e) { return null; } };
  // казахские названия месяцев (у браузеров краткая форма для kk — «М12», поэтому свои)
  const KK_M = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
  const KK_S = ['қаң.', 'ақп.', 'нау.', 'сәу.', 'мам.', 'мау.', 'шіл.', 'там.', 'қыр.', 'қаз.', 'қар.', 'жел.'];
  const lng = () => (SJ.lang ? SJ.lang() : 'ru');
  SJ.monthName = (i) => { const l = lng(); if (l === 'kk') return KK_M[i].charAt(0).toUpperCase() + KK_M[i].slice(1); const f = intl({ month: 'long' }); if (!f) return MONTHS_N[i]; const s = f.format(new Date(2024, i, 15)); return s.charAt(0).toUpperCase() + s.slice(1); };
  SJ.fmtDate = (ts, short) => { const d = new Date(ts), l = lng(); if (l === 'kk') return d.getDate() + ' ' + (short ? KK_S : KK_M)[d.getMonth()]; const f = intl({ day: 'numeric', month: short ? 'short' : 'long' }); if (f) return f.format(d); return d.getDate() + ' ' + (short ? MONTHS_S : MONTHS_G)[d.getMonth()]; };
  SJ.fmtDateY = (ts) => { const d = new Date(ts), l = lng(); if (l === 'kk') return d.getFullYear() + ' ж. ' + d.getDate() + ' ' + KK_M[d.getMonth()]; const f = intl({ day: 'numeric', month: 'long', year: 'numeric' }); if (f) return f.format(d); return d.getDate() + ' ' + MONTHS_G[d.getMonth()] + ' ' + d.getFullYear(); };
  SJ.fmtTime = (ts) => { const d = new Date(ts); return SJ.pad(d.getHours()) + ':' + SJ.pad(d.getMinutes()); };
  SJ.mmss = (s) => { s = Math.max(0, Math.round(s)); return SJ.pad(Math.floor(s / 60)) + ':' + SJ.pad(s % 60); };
  SJ.fmtDur = (s) => { s = Math.round(s); const m = Math.floor(s / 60), r = s % 60; if (!m) return r + ' с'; if (m >= 60) return Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин'; return m + ' мин' + (r ? ' ' + r + ' с' : ''); };
  SJ.relDay = (ts) => { const k = SJ.dayKey(ts), t = SJ.today(); if (k === t) return 'Сегодня'; if (k === SJ.addDays(t, -1)) return 'Вчера'; return SJ.fmtDate(ts); };
  SJ.ago = (ts) => { const m = Math.round((Date.now() - ts) / 60000); if (m < 1) return 'только что'; if (m < 60) return m + ' ' + SJ.plural(m, ['минуту', 'минуты', 'минут']) + ' назад'; const h = Math.round(m / 60); if (h < 24) return h + ' ' + SJ.plural(h, ['час', 'часа', 'часов']) + ' назад'; return SJ.fmtDate(ts); };
  SJ.weekStart = (d = new Date()) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; };
  SJ.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  SJ.vibrate = (p) => { try { if (SJ.state.settings.vibration && navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
  SJ.firstName = () => (SJ.state.profile.name || '').trim() || 'друг';

  /* ---------------- Состояние ---------------- */
  const DEFAULTS = () => ({
    v: 1,
    createdAt: Date.now(),
    onboarded: false,
    profile: { name: '', gender: '', birthYear: '', avatar: '', email: '' },
    quiz: {},
    program: { id: 'my', startedAt: Date.now(), tasksPerDay: 4, goals: ['stress'], enabled: { mood: true, journal: true, tests: true, breathing: true, quotes: true, affirmations: true, challenges: true, articles: true, meditation: true } },
    settings: {
      theme: 'light', icon: 'original', lang: 'ru', langChosen: false, country: '', shake: true, sound: true, vibration: true, voice: true,
      pinEnabled: false, pinHash: '',
      notif: { enabled: false, sleep: '23:00', wake: '07:30', moodPerDay: 2, streak: true, asked: false },
    },
    tips: { home: 0 },
    moods: [], journal: [], notes: [], tests: [], breathing: [], meditations: [], sounds: [],
    challenges: { active: null, history: [] },
    community: { answers: {}, reactions: {}, comments: {} },
    favorites: [],
    tasks: {},
    streak: { count: 0, best: 0, last: '', days: [] },
    seen: {},
    chat: [], chatAccepted: false, chatId: '', chatGone: [], // chatId — какой общий разговор Lupil mind показан в Sen; chatGone — удалённые здесь разговоры (ещё не отправлены в Диск)
    read: [],
    ratings: {},
  });
  function merge(base, extra) {
    if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return extra === undefined ? base : extra;
    const out = Array.isArray(base) ? [] : { ...base };
    for (const k of Object.keys(extra)) {
      out[k] = base && typeof base[k] === 'object' && base[k] && !Array.isArray(base[k]) ? merge(base[k], extra[k]) : extra[k];
    }
    return out;
  }
  SJ.load = () => {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    SJ.state = merge(DEFAULTS(), raw || {});
    if (!SJ.state.settings.country || !(window.SJ_CONFIG.helplines || {})[SJ.state.settings.country]) SJ.state.settings.country = SJ.guessCountry();
  };
  /* дополнить состояние значениями по умолчанию (например, после загрузки из Google Диска) */
  SJ.normalize = (raw) => merge(DEFAULTS(), raw || {});
  /* страна по умолчанию — по часовому поясу устройства */
  SJ.guessCountry = () => {
    let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    const map = [[/Almaty|Qyzylorda|Aqtobe|Aqtau|Atyrau|Oral|Qostanay/, 'KZ'], [/Bishkek/, 'KG'], [/Tashkent|Samarkand/, 'UZ'], [/Dushanbe/, 'TJ'], [/Minsk/, 'BY'], [/Kyiv|Kiev|Zaporozhye|Uzhgorod/, 'UA'], [/Baku/, 'AZ'], [/Istanbul/, 'TR'], [/Berlin|Busingen/, 'DE'], [/London/, 'GB'], [/^America\//, 'US'], [/Moscow|Samara|Yekaterinburg|Omsk|Novosibirsk|Krasnoyarsk|Irkutsk|Yakutsk|Vladivostok|Magadan|Kamchatka|Kaliningrad|Volgograd|Saratov|Ulyanovsk|Astrakhan|Kirov|Barnaul|Tomsk|Novokuznetsk|Chita|Sakhalin|Srednekolymsk|Anadyr/, 'RU']];
    const hit = map.find(([re]) => re.test(tz));
    const H = window.SJ_CONFIG.helplines || {};
    return hit && H[hit[1]] ? hit[1] : H.KZ ? 'KZ' : Object.keys(H)[0];
  };
  /* страна по геолокации: координаты → код страны (BigDataCloud, без ключа);
     если сервис недоступен — ближайший крупный город из встроенного списка */
  const GEO_CITIES = {
    KZ: [[43.24, 76.89], [51.17, 71.45], [42.32, 69.59], [50.28, 57.21], [49.8, 73.1], [49.95, 82.61], [47.1, 51.92], [53.21, 63.63], [52.29, 76.97], [44.85, 65.51], [42.9, 71.37], [43.65, 51.17], [51.23, 51.37], [54.87, 69.15], [50.41, 80.23], [43.3, 68.25], [45.02, 78.37], [47.78, 67.71]],
    KG: [[42.87, 74.59], [40.51, 72.8], [40.93, 73.0], [42.49, 78.39], [41.43, 75.99], [42.52, 72.24], [40.06, 70.82], [42.84, 75.29], [42.65, 77.08]],
    UZ: [[41.3, 69.24], [39.65, 66.96], [39.77, 64.42], [41.0, 71.67], [40.78, 72.34], [40.39, 71.78], [42.46, 59.6], [38.86, 65.79], [37.22, 67.28], [41.55, 60.63], [40.1, 65.37], [40.12, 67.84]],
    TJ: [[38.56, 68.79], [40.28, 69.62], [37.91, 69.78], [37.84, 68.78], [37.49, 71.55], [39.91, 69.0], [39.5, 67.61]],
    RU: [[55.76, 37.62], [59.94, 30.31], [55.03, 82.92], [56.84, 60.61], [55.79, 49.12], [53.2, 50.15], [54.99, 73.37], [47.24, 39.71], [56.01, 92.85], [43.12, 131.89], [52.29, 104.28], [48.48, 135.08], [51.77, 55.1], [55.16, 61.4], [53.35, 83.78], [48.71, 44.51], [46.35, 48.04], [54.71, 20.51], [68.97, 33.07], [62.03, 129.73], [57.15, 65.53], [45.04, 38.98], [51.53, 46.03], [55.44, 65.34], [52.03, 113.5], [54.74, 55.97], [58.01, 56.25], [56.48, 84.95]],
    BY: [[53.9, 27.56], [52.44, 30.98], [52.1, 23.69], [53.68, 23.83], [55.19, 30.2], [53.9, 30.33]],
    UA: [[50.45, 30.52], [49.99, 36.23], [49.84, 24.03], [46.48, 30.72], [48.46, 35.05], [47.84, 35.14], [49.23, 28.47], [51.5, 31.29], [48.62, 22.29], [49.59, 34.55]],
    AZ: [[40.41, 49.87], [40.68, 46.36], [40.59, 49.67], [38.75, 48.85], [39.21, 45.41], [41.19, 47.17]],
    TR: [[41.01, 28.98], [39.93, 32.86], [38.42, 27.14], [36.9, 30.71], [37.0, 35.32], [41.0, 39.72], [39.9, 41.27], [37.91, 40.24], [38.5, 43.38], [41.29, 36.33], [37.87, 32.48], [37.07, 37.38]],
    DE: [[52.52, 13.4], [53.55, 9.99], [48.14, 11.58], [50.94, 6.96], [50.11, 8.68], [48.78, 9.18], [51.05, 13.74], [51.34, 12.37], [52.37, 9.73], [49.45, 11.08], [53.08, 8.8], [54.32, 10.14], [47.99, 7.84], [54.09, 12.1]],
    GB: [[51.51, -0.13], [53.48, -2.24], [52.49, -1.89], [55.86, -4.25], [55.95, -3.19], [51.48, -3.18], [54.6, -5.93], [53.8, -1.55], [51.45, -2.59], [54.98, -1.62], [57.15, -2.09], [50.38, -4.14], [57.48, -4.22]],
    US: [[40.71, -74.01], [34.05, -118.24], [41.88, -87.63], [29.76, -95.37], [33.45, -112.07], [39.74, -104.99], [47.61, -122.33], [25.76, -80.19], [33.75, -84.39], [32.78, -96.8], [44.98, -93.27], [42.36, -71.06], [37.77, -122.42], [39.1, -94.58], [40.76, -111.89], [45.78, -108.5], [61.22, -149.9], [21.31, -157.86], [29.95, -90.07], [42.33, -83.05], [35.08, -106.65], [43.62, -116.2], [36.16, -86.78], [35.47, -97.52], [46.81, -100.78]],
  };
  const geoNearest = (lat, lon) => {
    const rad = Math.PI / 180; let best = null, bd = Infinity;
    for (const [cc, pts] of Object.entries(GEO_CITIES)) for (const [a, b] of pts) {
      const d = 6371 * Math.acos(Math.min(1, Math.sin(lat * rad) * Math.sin(a * rad) + Math.cos(lat * rad) * Math.cos(a * rad) * Math.cos((lon - b) * rad)));
      if (d < bd) { bd = d; best = cc; }
    }
    return bd <= 300 ? best : null;
  };
  SJ.detectCountry = (silent, onPos) => new Promise((resolve) => {
    const done = () => { if (onPos) { onPos(); onPos = null; } };
    const H = window.SJ_CONFIG.helplines || {};
    if (!navigator.geolocation) { done(); if (!silent) SJ.toast('Геолокация недоступна в этом браузере'); return resolve(null); }
    navigator.geolocation.getCurrentPosition(async (pos) => {
      done();
      const { latitude: lat, longitude: lon } = pos.coords;
      let cc = null;
      try {
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 6000);
        const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ru`, { signal: ctl.signal });
        clearTimeout(to); if (r.ok) cc = ((await r.json()).countryCode || '').toUpperCase() || null;
      } catch (e) {}
      if (!cc) cc = geoNearest(lat, lon);
      if (cc && H[cc]) {
        SJ.state.settings.country = cc; SJ.state.settings.countrySource = 'geo'; SJ.save();
        SJ.toast(`${H[cc].flag || ''} Страна по умолчанию: ${H[cc].name}`);
        resolve(cc);
      } else { SJ.toast('Твоей страны пока нет в списке — её можно выбрать в «Телефонах доверия»'); resolve(null); }
    }, () => { done(); if (!silent) SJ.toast('Доступ к геолокации не разрешён. Страну можно выбрать вручную.'); resolve(null); },
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 6 * 3600e3 });
  });
  let saveT = null;
  SJ.editSeq = 0; // растёт при каждом изменении записей — синхронизация так видит правки, сделанные во время обмена
  /* quiet — служебное сохранение (токены, итог синхронизации): не запускает новую синхронизацию */
  SJ.save = (now, quiet) => {
    clearTimeout(saveT);
    const doit = () => { try { localStorage.setItem(KEY, JSON.stringify(SJ.state)); } catch (e) { SJ.toast('Не удалось сохранить: память браузера заполнена'); } };
    if (now) doit(); else saveT = setTimeout(doit, 150);
    if (quiet) return;
    SJ.editSeq++;
    if (SJ.syncSoon && SJ.state.client && SJ.state.client.id) SJ.syncSoon();
    if (SJ.sync && SJ.sync.soon) SJ.sync.soon();
  };
  window.addEventListener('pagehide', () => SJ.save(true));
  SJ.resetAll = async () => { localStorage.removeItem(KEY); localStorage.removeItem('senjurek.syncbase'); await SJ.media.clear(); SJ.load(); };

  /* ---------------- Медиа (IndexedDB) ---------------- */
  SJ.media = {
    _db: null, _urls: {},
    open() {
      if (this._db) return Promise.resolve(this._db);
      return new Promise((res, rej) => {
        if (!window.indexedDB) return rej(new Error('no idb'));
        const r = indexedDB.open('senjurek-media', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' });
        r.onsuccess = () => { this._db = r.result; res(this._db); };
        r.onerror = () => rej(r.error);
      });
    },
    async _tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('files', mode); const st = tx.objectStore('files'); const out = fn(st); tx.oncomplete = () => res(out && out.result !== undefined ? out.result : out); tx.onerror = () => rej(tx.error); }); },
    async put(blob, id) { id = id || SJ.uid(); await this._tx('readwrite', (st) => st.put({ id, blob, type: blob.type })); return id; },
    async get(id) { const r = await this._tx('readonly', (st) => st.get(id)); return r ? r.blob : null; },
    async url(id) { if (this._urls[id]) return this._urls[id]; const b = await this.get(id); if (!b) return ''; return (this._urls[id] = URL.createObjectURL(b)); },
    async del(id) { if (!id) return; try { await this._tx('readwrite', (st) => st.delete(id)); } catch (e) {} if (this._urls[id]) { URL.revokeObjectURL(this._urls[id]); delete this._urls[id]; } },
    async all() { return (await this._tx('readonly', (st) => st.getAll())) || []; },
    async keys() { return (await this._tx('readonly', (st) => st.getAllKeys())) || []; },
    async clear() { try { await this._tx('readwrite', (st) => st.clear()); } catch (e) {} },
  };
  SJ.compressImage = (file, max = 1280) => new Promise((res) => {
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob((b) => res(b || file), 'image/jpeg', 0.84);
    };
    img.onerror = () => { URL.revokeObjectURL(u); res(file); };
    img.src = u;
  });
  SJ.fillMedia = async (root) => {
    const els = root.querySelectorAll('[data-media]');
    for (const el of els) {
      const u = await SJ.media.url(el.dataset.media);
      if (!u) continue;
      if (el.tagName === 'IMG') el.src = u; else if (el.tagName === 'AUDIO') el.src = u;
    }
  };

  /* ---------------- Иконки ---------------- */
  SJ.icon = (n, cls = '', sw = 1.9) => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(window.SJ_ICONS || {})[n] || ''}</svg>`;

  /* ---------------- Цветные иконки инструментов (assets/tools/*.svg) ---------------- */
  // Подключаются через <img>, чтобы id градиентов в разных SVG не конфликтовали.
  SJ.TOOL_ICONS = ['mood', 'journal', 'notebook', 'tests', 'breathing', 'affirmations', 'quotes', 'challenges', 'meditation', 'sounds', 'community', 'articles', 'firstaid', 'program', 'mind', 'lupil'];
  // старые имена Lucide → инструмент (для данных, где иконка задана строкой)
  SJ.TOOL_BY_ICON = { smile: 'mood', 'notebook-pen': 'journal', notebook: 'notebook', 'clipboard-list': 'tests', wind: 'breathing', 'message-circle': 'affirmations', quote: 'quotes', flag: 'challenges', 'flower-2': 'meditation', headphones: 'sounds', users: 'community', newspaper: 'articles', 'life-buoy': 'firstaid', sparkles: 'program' };
  // настроение 0–100 → грустное / нормальное / хорошее (те же границы, что у C.moodWords)
  SJ.moodKind = (v) => (v < 35 ? 'sad' : v < 55 ? 'medium' : 'happy');
  // последняя отметка настроения за день (или null)
  SJ.dayMood = (key) => { const m = (SJ.state.moods || []).filter((x) => SJ.dayKey(x.ts) === key); return m.length ? m.reduce((a, b) => (b.ts > a.ts ? b : a)).value : null; };
  SJ.todayMood = () => SJ.dayMood(SJ.today());
  // иконка задания плана: цветная для инструментов, Lucide на плашке для остального
  SJ.taskIcon = (t, size = 36, key = SJ.today()) => (t.type === 'mood' ? SJ.moodIcon(SJ.dayMood(key), size)
    : SJ.isToolIcon(t.type) ? SJ.toolIcon(t.type, size) : null);
  const toolImg = (file, size, cls) => `<img class="tool-ic ${cls}" src="assets/tools/${file}.svg" width="${size}" height="${size}" alt="" draggable="false" decoding="async">`;
  SJ.moodIcon = (v, size = 32, cls = '') => toolImg('mood-' + SJ.moodKind(v == null ? 80 : v), size, cls);
  // key — инструмент ('journal') или имя Lucide ('wind'); иконка трекера настроения повторяет сегодняшнее настроение
  SJ.toolIcon = (key, size = 32, cls = '') => {
    const k = SJ.TOOL_BY_ICON[key] || key;
    if (k === 'mood') return SJ.moodIcon(SJ.todayMood(), size, cls);
    return SJ.TOOL_ICONS.includes(k) ? toolImg(k, size, cls) : SJ.icon(key, cls);
  };
  SJ.isToolIcon = (key) => SJ.TOOL_ICONS.includes(SJ.TOOL_BY_ICON[key] || key);
  // цвет инструмента по его иконке: 'g' — зелёные, 'o' — оранжевые, '' — не инструмент
  SJ.GREEN_TOOLS = ['mood', 'journal', 'notebook', 'tests', 'community', 'lupil']; // lupil — Lupil mind, в Sen всегда зелёный
  SJ.toolTone = (key) => { const k = SJ.TOOL_BY_ICON[key] || key; return SJ.GREEN_TOOLS.includes(k) ? 'g' : SJ.TOOL_ICONS.includes(k) ? 'o' : ''; };

  /* ---------------- Маршрутизация ---------------- */
  SJ.screens = {};
  SJ.route = (name, def) => { SJ.screens[name] = def; };
  SJ._stack = [];
  SJ._leave = [];
  SJ.onLeave = (fn) => SJ._leave.push(fn);
  SJ.parse = (h) => {
    h = (h || location.hash || '').replace(/^#\/?/, '');
    const [p, q] = h.split('?');
    const parts = p.split('/').filter(Boolean).map(decodeURIComponent);
    const query = {}; (q || '').split('&').filter(Boolean).forEach((kv) => { const [k, v] = kv.split('='); query[decodeURIComponent(k)] = decodeURIComponent(v || ''); });
    return { name: parts[0] || '', args: parts.slice(1), query, path: p + (q ? '?' + q : '') };
  };
  SJ.go = (path, opts = {}) => {
    if (opts.replace) { SJ._stack[SJ._stack.length - 1] = path; location.replace('#/' + path); }
    else { SJ._stack.push(path); location.hash = '#/' + path; }
  };
  SJ.back = (fallback = 'plan') => {
    if (SJ._stack.length > 1) { SJ._goingBack = true; history.back(); }
    else { SJ._stack = [fallback]; location.replace('#/' + fallback); }
  };
  SJ.reset = (path) => { const cur = SJ.parse().path; SJ._stack = [path]; location.replace('#/' + path); if (cur === path) SJ.render(true); };
  SJ.refresh = () => SJ.render(true);

  SJ.render = (same) => {
    const app = document.getElementById('app');
    let r = SJ.parse();
    // синхронизация стека при «назад» из браузера
    const st = SJ._stack;
    const isBack = SJ._goingBack || (st.length > 1 && st[st.length - 2] === r.path);
    if (!same) {
      if (isBack && st.length > 1 && st[st.length - 2] === r.path) st.pop();
      else if (st[st.length - 1] !== r.path) st.push(r.path);
    }
    SJ._goingBack = false;
    // охранники
    const guard = SJ.guard ? SJ.guard(r) : null;
    if (guard && guard !== r.path) { SJ.reset(guard); return; }
    let def = SJ.screens[r.name];
    if (!def) { SJ.reset(SJ.state.onboarded ? 'plan' : 'splash'); return; }
    // уход со старого экрана
    SJ._leave.splice(0).forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    app.querySelectorAll('.overlay,.stories,.player,.menu,.lightbox,.coach').forEach((o) => { if (!o.dataset.keep) o.remove(); });
    const old = app.querySelector('.screen');
    const el = document.createElement('div');
    el.className = 'screen ' + (def.cls || '') + (def.tab ? ' with-tabs' : '') + (isBack && !same ? ' back-anim' : '') + (same ? ' no-anim' : '');
    el._acts = def.actions ? bindActs(def.actions, r) : {};
    SJ.current = { def, r, el };
    let html = '';
    try { html = def.render ? def.render(r.args, r.query) : ''; } catch (e) { console.error(e); html = `<div class="empty"><b>Что-то пошло не так</b><span class="small">${SJ.esc(e.message)}</span><button class="btn btn-dark sm" data-go="plan">На главную</button></div>`; }
    el.innerHTML = html;
    if (old) old.replaceWith(el); else app.prepend(el);
    let tb = app.querySelector('.tabbar');
    if (def.tab) {
      const t = SJ.tabbar(def.tab);
      if (tb) tb.outerHTML = t; else app.insertAdjacentHTML('beforeend', t);
    } else if (tb) tb.remove();
    const top = el.querySelector('.topbar');
    if (top) el.addEventListener('scroll', () => top.classList.toggle('solid', el.scrollTop > 6), { passive: true });
    if (!same) el.scrollTop = 0;
    try { def.mount && def.mount(el, r.args, r.query); } catch (e) { console.error(e); }
    SJ.fillMedia(el);
    SJ.bindCharts(el);
    if (SJ.updateMini) SJ.updateMini();
  };
  function bindActs(acts, r) { const o = {}; for (const k in acts) o[k] = (t, e) => acts[k](t, e, r); return o; }

  // делегирование кликов
  document.addEventListener('click', (e) => {
    const app = document.getElementById('app');
    if (!app || !app.contains(e.target)) return;
    const im = e.target.closest('img[data-media]');
    if (im && !e.target.closest('.rm') && !im.closest('.lightbox')) {
      e.preventDefault(); e.stopPropagation();
      const row = im.closest('.media-row');
      const imgs = row ? [...row.querySelectorAll('img[data-media]')] : [im];
      SJ.lightbox(imgs.map((x) => x.dataset.media), Math.max(0, imgs.indexOf(im)));
      return;
    }
    const back = e.target.closest('[data-back]');
    if (back) { e.preventDefault(); SJ.back(back.dataset.back || undefined); return; }
    const go = e.target.closest('[data-go]');
    if (go && !e.target.closest('[data-act]')) { e.preventDefault(); const p = go.dataset.go; if (go.dataset.replace !== undefined) SJ.go(p, { replace: true }); else SJ.go(p); return; }
    const a = e.target.closest('[data-act]');
    if (a) {
      let host = a; while (host && !host._acts) host = host.parentElement;
      const fn = (host && host._acts[a.dataset.act]) || (SJ.current && SJ.current.el._acts[a.dataset.act]);
      if (fn) { e.preventDefault(); fn(a, e); }
    }
  });
  document.addEventListener('change', (e) => {
    const a = e.target.closest('[data-change]');
    if (!a) return;
    let host = a; while (host && !host._acts) host = host.parentElement;
    const fn = (host && host._acts[a.dataset.change]) || (SJ.current && SJ.current.el._acts[a.dataset.change]);
    if (fn) fn(a, e);
  });

  /* ---------------- UI-примитивы ---------------- */
  SJ.topbar = (o = {}) => {
    const back = o.back === false ? '<span style="width:44px"></span>' : o.back === 'close'
      ? `<button class="icon-btn" ${o.backAct ? `data-act="${o.backAct}"` : 'data-back'} aria-label="Закрыть">${SJ.icon('x')}</button>`
      : `<button class="icon-btn" ${o.backAct ? `data-act="${o.backAct}"` : 'data-back'} aria-label="Назад">${SJ.icon('chevron-left', '', 2.2)}</button>`;
    return `<div class="topbar ${o.solid ? 'solid' : ''}">${back}<div class="title">${o.title ? SJ.esc(o.title) : ''}</div>${o.right || '<span style="width:44px"></span>'}</div>`;
  };
  SJ.infoBtn = (act = 'info') => `<button class="icon-btn" data-act="${act}" aria-label="Подробнее">${SJ.icon('info')}</button>`;
  SJ.tabbar = (active) => {
    const t = (id, ic, label) => `<button class="tab ${active === id ? 'active' : ''}" data-go="${id}"><span class="tab-ic">${SJ.icon(ic)}</span>${label}</button>`;
    return `<nav class="tabbar">${t('plan', 'heart', 'План')}${t('explore', 'layout-grid', 'Изучить')}<button class="tab" data-act="quickAdd" aria-label="Добавить"><span class="tab-plus">${SJ.icon('plus', '', 2.4)}</span></button>${t('timeline', 'chart-no-axes-column', 'График')}${t('insights', 'user', 'Обзор')}</nav>`;
  };
  SJ.switchHTML = (act, on, extra = '') => `<label class="switch"><input type="checkbox" ${on ? 'checked' : ''} data-change="${act}" ${extra}><span class="track"></span><span class="knob"></span></label>`;

  SJ.toast = (msg, ms = 2200) => {
    const app = document.getElementById('app');
    app.querySelectorAll('.toast').forEach((t) => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; app.appendChild(t);
    setTimeout(() => t.remove(), ms);
  };
  SJ.overlay = (inner, acts = {}, o = {}) => {
    const app = document.getElementById('app');
    const ov = document.createElement('div');
    ov.className = 'overlay' + (o.center ? ' center' : '');
    if (o.keep) ov.dataset.keep = '1';
    ov.innerHTML = inner;
    const close = (v) => { ov.remove(); o.onClose && o.onClose(v); };
    ov._acts = { close: () => close(), ...Object.fromEntries(Object.entries(acts).map(([k, f]) => [k, (t, e) => f(t, e, close, ov)])) };
    ov.addEventListener('click', (e) => { if (e.target === ov && o.dismiss !== false) close(); });
    app.appendChild(ov);
    SJ.fillMedia(ov);
    return { el: ov, close };
  };
  SJ.sheet = (html, acts, o = {}) => SJ.overlay(`<div class="sheet"><div class="grab"></div>${html}</div>`, acts, o);
  SJ.dialog = (html, acts, o = {}) => SJ.overlay(`<div class="dialog ${o.dark ? 'dark' : ''}">${html}</div>`, acts, { ...o, center: true });
  SJ.confirm = (o) => new Promise((res) => {
    let done = false;
    const d = SJ.dialog(`<h3 class="h3">${SJ.esc(o.title)}</h3>${o.text ? `<p class="muted mt8">${SJ.esc(o.text)}</p>` : ''}
      <div class="col mt20"><button class="btn ${o.danger ? 'btn-dark' : 'btn-dark'} md" data-act="ok">${SJ.esc(o.ok || 'Да')}</button><button class="btn btn-ghost" data-act="no">${SJ.esc(o.cancel || 'Отмена')}</button></div>`,
      { ok: (t, e, close) => { done = true; close(); res(true); }, no: (t, e, close) => { done = true; close(); res(false); } },
      { onClose: () => { if (!done) res(false); } });
  });
  SJ.menu = (anchor, items) => {
    const app = document.getElementById('app');
    app.querySelectorAll('.menu').forEach((m) => m.remove());
    const m = document.createElement('div'); m.className = 'menu';
    m.innerHTML = items.map((it, i) => `<button data-i="${i}" class="${it.danger ? 'danger' : ''}">${SJ.icon(it.icon, 'sm')}${SJ.esc(it.label)}</button>`).join('');
    app.appendChild(m);
    const ar = anchor.getBoundingClientRect(), pr = app.getBoundingClientRect();
    const top = Math.min(ar.bottom - pr.top + 6, pr.height - m.offsetHeight - 12);
    m.style.top = (top < 10 ? ar.top - pr.top - m.offsetHeight - 6 : top) + 'px';
    m.style.right = Math.max(12, pr.right - ar.right) + 'px';
    const off = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', off, true); } };
    setTimeout(() => document.addEventListener('pointerdown', off, true), 0);
    m.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; m.remove(); document.removeEventListener('pointerdown', off, true); items[+b.dataset.i].fn(); });
  };

  /* Подсказки-«прожектор»: затемняют экран и подсвечивают один элемент */
  SJ.coach = (steps) => new Promise((resolve) => {
    const app = document.getElementById('app');
    const el = document.createElement('div'); el.className = 'coach';
    el.innerHTML = `<div class="coach-hole"></div><div class="coach-card"><div class="row between"><span class="xs bold faint cn"></span><button class="link-skip small bold faint" data-skip>Пропустить</button></div><div class="h4 mt8 ct"></div><p class="small muted mt4 cx"></p><button class="btn btn-dark sm mt16 cnext" style="width:100%"></button></div>`;
    app.appendChild(el);
    const hole = el.querySelector('.coach-hole'), card = el.querySelector('.coach-card');
    let i = -1, target = null;
    const place = () => {
      if (!target || !target.isConnected) return;
      const r = target.getBoundingClientRect(), a = app.getBoundingClientRect(), st = steps[i], pad = st.pad ?? 8;
      const H = a.height, M = 14, cardH = card.offsetHeight || 190;
      const x = r.left - a.left - pad, w = r.width + pad * 2;
      let y1 = Math.max(8, r.top - a.top - pad), y2 = Math.min(H - 8, r.bottom - a.top + pad);
      if (H - y2 < cardH + M * 2 && y1 < cardH + M * 2) y2 = Math.max(y1 + 120, H - cardH - M * 2);
      Object.assign(hole.style, { left: x + 'px', top: y1 + 'px', width: w + 'px', height: y2 - y1 + 'px', borderRadius: (st.radius ?? 20) + 'px' });
      card.style.top = card.style.bottom = '';
      if (H - y2 >= cardH + M * 2) card.style.top = y2 + M + 'px'; else card.style.bottom = H - y1 + M + 'px';
    };
    const show = (k) => {
      i = k;
      if (i >= steps.length) { finish(); return; }
      target = app.querySelector(steps[i].target);
      if (!target) return show(i + 1);
      const scr = target.closest('.screen');
      if (scr) {
        const r = target.getBoundingClientRect(), sr = scr.getBoundingClientRect();
        if (r.height > sr.height * 0.4) {
          // высокий блок (весь план): даём экрану прокрутиться так, чтобы блок встал под верхний край
          if (!scr.querySelector('.coach-spacer')) { const sp = document.createElement('div'); sp.className = 'coach-spacer'; sp.style.height = '70vh'; scr.appendChild(sp); }
          scr.scrollTop += r.top - sr.top - 12;
        }
        else if (r.top < sr.top + 70 || r.bottom > sr.bottom - 100) scr.scrollTop += r.top - sr.top - sr.height / 3;
      }
      card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
      el.querySelector('.cn').textContent = (i + 1) + ' из ' + steps.length;
      el.querySelector('.ct').textContent = steps[i].title;
      el.querySelector('.cx').textContent = steps[i].text;
      el.querySelector('.cnext').textContent = i === steps.length - 1 ? 'Понятно' : 'Дальше';
      requestAnimationFrame(place);
    };
    const onR = () => place();
    window.addEventListener('resize', onR);
    const finish = () => {
      window.removeEventListener('resize', onR); el.classList.add('out');
      app.querySelectorAll('.coach-spacer').forEach((sp) => { const scr = sp.parentElement; sp.remove(); if (scr) scr.scrollTo({ top: 0, behavior: 'smooth' }); });
      setTimeout(() => el.remove(), 220); resolve();
    };
    el.addEventListener('click', (e) => { if (e.target.closest('.cnext')) show(i + 1); else if (e.target.closest('[data-skip]')) finish(); });
    show(0);
  });

  /* Просмотр фото на весь экран: листание, увеличение двойным нажатием */
  SJ.lightbox = (ids, start = 0) => {
    const app = document.getElementById('app');
    const el = document.createElement('div'); el.className = 'lightbox';
    let i = start, zoom = false, sx = 0, dx = 0, down = false;
    el.innerHTML = `<div class="lb-top"><span class="lb-n small bold"></span><button class="icon-btn" data-x aria-label="Закрыть" style="color:#fff">${SJ.icon('x')}</button></div>
      <div class="lb-stage"><img alt="Фото"></div>
      ${ids.length > 1 ? `<button class="lb-nav l" data-p aria-label="Предыдущее">${SJ.icon('chevron-left')}</button><button class="lb-nav r" data-n aria-label="Следующее">${SJ.icon('chevron-right')}</button>` : ''}`;
    app.appendChild(el);
    const img = el.querySelector('img'), n = el.querySelector('.lb-n');
    const show = async (k) => { i = (k + ids.length) % ids.length; zoom = false; img.style.transform = ''; img.src = await SJ.media.url(ids[i]); n.textContent = ids.length > 1 ? i + 1 + ' / ' + ids.length : ''; };
    const close = () => { document.removeEventListener('keydown', key); el.remove(); };
    const key = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); };
    document.addEventListener('keydown', key);
    el.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) close(); if (e.target.closest('[data-n]')) show(i + 1); if (e.target.closest('[data-p]')) show(i - 1); });
    img.addEventListener('dblclick', (e) => { zoom = !zoom; const r = img.getBoundingClientRect(); img.style.transformOrigin = `${e.clientX - r.left}px ${e.clientY - r.top}px`; img.style.transform = zoom ? 'scale(2.2)' : ''; });
    const stage = el.querySelector('.lb-stage');
    stage.addEventListener('pointerdown', (e) => { if (zoom) return; down = true; sx = e.clientX; dx = 0; });
    stage.addEventListener('pointermove', (e) => { if (!down) return; dx = e.clientX - sx; img.style.transform = `translateX(${dx}px)`; });
    const up = () => { if (!down) return; down = false; if (Math.abs(dx) > 60 && ids.length > 1) show(i + (dx < 0 ? 1 : -1)); else img.style.transform = ''; };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    show(i);
  };

  /* Истории — обучающие слайды как в оригинальном флоу */
  SJ.stories = (o) => new Promise((resolve) => {
    const app = document.getElementById('app');
    const el = document.createElement('div'); el.className = 'stories';
    let i = 0, t0 = 0, raf = 0, paused = false; const DUR = o.duration || 6500;
    const n = o.slides.length;
    el.innerHTML = `<div class="story-bars">${o.slides.map(() => '<span><i></i></span>').join('')}</div>
      <div class="story-head"><span class="badge">${SJ.art.logo(18)}</span><span class="grow">${SJ.esc(o.title || '')}</span><button class="icon-btn" data-x aria-label="Закрыть" style="color:inherit">${SJ.icon('x')}</button></div>
      <div class="story-body"></div><div class="story-cta"></div>
      <div class="story-tap l"></div><div class="story-tap r"></div>`;
    app.appendChild(el);
    const body = el.querySelector('.story-body'), cta = el.querySelector('.story-cta'), bars = el.querySelectorAll('.story-bars i');
    const finish = (v) => { cancelAnimationFrame(raf); el.remove(); resolve(v); };
    const show = (k) => {
      i = SJ.clamp(k, 0, n - 1); t0 = performance.now();
      const s = o.slides[i];
      body.innerHTML = `<h1 class="h1 rise">${s.title}</h1>${s.text ? `<p class="lead rise">${s.text}</p>` : ''}<div class="story-art fade-in">${s.art || ''}</div>`;
      const last = i === n - 1;
      cta.innerHTML = last && o.cta ? `<button class="btn btn-dark" data-cta>${SJ.esc(o.cta)}</button>${o.secondary ? `<button class="btn btn-ghost" data-sec>${SJ.esc(o.secondary)}</button>` : ''}` : '';
      bars.forEach((b, j) => (b.style.width = j < i ? '100%' : '0%'));
    };
    const tick = (now) => {
      if (!paused) {
        const p = (now - t0) / DUR; bars[i].style.width = Math.min(100, p * 100) + '%';
        if (p >= 1) { if (i < n - 1) show(i + 1); else if (!o.cta) return finish('done'); }
      } else t0 += 16;
      raf = requestAnimationFrame(tick);
    };
    el.querySelector('.story-tap.l').onclick = () => show(i - 1);
    el.querySelector('.story-tap.r').onclick = () => (i < n - 1 ? show(i + 1) : !o.cta && finish('done'));
    el.querySelector('[data-x]').onclick = () => finish('close');
    el.addEventListener('pointerdown', (e) => { if (e.target.closest('.story-tap')) paused = true; });
    el.addEventListener('pointerup', () => (paused = false));
    cta.addEventListener('click', (e) => { if (e.target.closest('[data-cta]')) finish('cta'); if (e.target.closest('[data-sec]')) finish('secondary'); });
    show(0); raf = requestAnimationFrame(tick);
  });
  SJ.introOnce = async (key, slidesFn) => {
    if (SJ.state.seen[key]) return null;
    SJ.state.seen[key] = 1; SJ.save();
    return SJ.stories(slidesFn());
  };

  /* ---------------- Тема, иконка, безопасность ---------------- */
  SJ.applyTheme = () => {
    const t = SJ.state.settings.theme;
    const dark = t === 'dark' || (t === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? '#121212' : '#F5F4F0';
  };
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => SJ.applyTheme());
  SJ.applyIcon = () => {
    const svg = SJ.art.appIcon(SJ.state.settings.icon, 64);
    let l = document.querySelector('link[rel="icon"]');
    if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l); }
    l.type = 'image/svg+xml'; l.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  SJ.sha = async (s) => {
    try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sj:' + s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
    catch (e) { return 'h' + SJ.hash('sj:' + s); }
  };
  SJ.share = async (text, title = 'Sen') => {
    if (SJ.t) { text = SJ.t(text); title = SJ.t(title); }
    try { if (navigator.share) { await navigator.share({ title, text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); SJ.toast('Текст скопирован — можно вставить в сообщение'); } catch (e) { SJ.toast('Поделиться не получилось'); }
  };
  SJ.download = (name, text, type = 'application/json') => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  SJ.blobToDataURL = (b) => new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
  SJ.exportAll = async () => {
    const files = await SJ.media.all().catch(() => []);
    const media = [];
    for (const f of files) media.push({ id: f.id, data: await SJ.blobToDataURL(f.blob) });
    SJ.download('sen-jurek-backup-' + SJ.today() + '.json', JSON.stringify({ app: 'sen-jurek', version: SJ.version, exportedAt: new Date().toISOString(), state: SJ.state, media }, null, 1));
  };
  SJ.importAll = async (file) => {
    const data = JSON.parse(await file.text());
    if (!data || data.app !== 'sen-jurek' || !data.state) throw new Error('Это не файл резервной копии Sen');
    await SJ.media.clear();
    localStorage.removeItem('senjurek.syncbase'); // после восстановления из файла — объединить с Google Диском, ничего не удаляя
    for (const m of data.media || []) { const b = await (await fetch(m.data)).blob(); await SJ.media.put(b, m.id); }
    SJ.state = merge(DEFAULTS(), data.state); SJ.save(true);
  };

  /* ---------------- Активность, стрик, задачи ---------------- */
  /* Стрик и «Запас воды»: каждый активный день даёт каплю (максимум 5),
     каждый пропущенный день расходует каплю и сохраняет стрик */
  SJ.WATER_MAX = 5;
  const gapDays = (a, b) => Math.round((SJ.keyToDate(b) - SJ.keyToDate(a)) / 864e5) - 1;
  SJ.markActive = () => {
    const s = SJ.state.streak, t = SJ.today();
    if (s.last === t) return false;
    s.water = s.water || 0; s.frozen = s.frozen || []; SJ._waterUsed = 0;
    if (!s.last) s.count = 1;
    else {
      const gap = gapDays(s.last, t);
      if (gap <= 0) s.count += 1;
      else if (s.water >= gap) { s.water -= gap; for (let i = 1; i <= gap; i++) s.frozen.push(SJ.addDays(s.last, i)); s.count += 1; SJ._waterUsed = gap; }
      else { s.count = 1; s.water = 0; }
    }
    s.best = Math.max(s.best, s.count); s.last = t;
    if (!s.days.includes(t)) s.days.push(t);
    s.days = s.days.slice(-400); s.frozen = s.frozen.slice(-60);
    SJ.save(); SJ._celebrate = true;
    return true;
  };
  SJ.streakNow = () => { const s = SJ.state.streak; if (!s.last) return 0; const gap = gapDays(s.last, SJ.today()); return gap <= 0 || (s.water || 0) >= gap ? s.count : 0; };
  SJ.waterNow = () => { const s = SJ.state.streak, w = s.water || 0; if (!s.last) return w; const gap = Math.max(0, gapDays(s.last, SJ.today())); return gap <= w ? w - gap : 0; };
  // простое задание приносит 1 каплю воды, большое (челлендж, медитация, тест, дневник) — 2
  SJ.taskWater = (type) => ((SJ.C && SJ.C.taskTypes[type]) || {}).water || 1;
  SJ.completeTask = (type, extra) => {
    const day = SJ.state.tasks[SJ.today()], fresh = [];
    if (day) day.list.forEach((tk) => { if (tk.type === type && (!extra || !tk.ref || tk.ref === extra) && !day.done[tk.key]) { day.done[tk.key] = Date.now(); fresh.push(tk); } });
    SJ.markActive();
    if (fresh.length) {
      const s = SJ.state.streak, before = s.water || 0;
      s.water = Math.min(SJ.WATER_MAX, before + fresh.reduce((a, tk) => a + (tk.water || SJ.taskWater(tk.type)), 0));
      SJ._waterGain = (SJ._waterGain || 0) + (s.water - before);
    }
    SJ.save();
  };
  // после завершения активности: показываем празднование стрика один раз в день
  SJ.afterActivity = (path = '__back') => {
    if (SJ._celebrate) { SJ._celebrate = false; SJ.go('streak?celebrate=1&next=' + encodeURIComponent(path), { replace: true }); }
    else if (path === '__back') SJ.back();
    else if (path === '__home') SJ.reset('plan');
    else SJ.go(path, { replace: true });
  };
  SJ.isFav = (type, id) => SJ.state.favorites.some((f) => f.type === type && f.id === id);
  SJ.toggleFav = (type, id) => {
    const f = SJ.state.favorites, i = f.findIndex((x) => x.type === type && x.id === id);
    if (i >= 0) f.splice(i, 1); else f.unshift({ type, id, ts: Date.now() });
    SJ.save(); return i < 0;
  };

  /* статистика недели */
  SJ.weekStats = (offset = 0) => {
    const ws = SJ.weekStart(); ws.setDate(ws.getDate() + offset * 7);
    const a = ws.getTime(), b = a + 7 * 864e5;
    const inW = (x) => x.ts >= a && x.ts < b;
    const st = SJ.state;
    const moods = st.moods.filter(inW);
    return {
      start: a, end: b - 1, moods, moodCount: moods.length,
      moodAvg: moods.length ? Math.round(moods.reduce((s, m) => s + m.value, 0) / moods.length) : null,
      journal: st.journal.filter(inW).length, notes: st.notes.filter(inW).length,
      tests: st.tests.filter(inW).length,
      breath: st.breathing.filter(inW).reduce((s, x) => s + x.seconds, 0),
      med: st.meditations.filter(inW).reduce((s, x) => s + x.seconds, 0),
      days: st.streak.days.filter((d) => { const t = SJ.keyToDate(d).getTime(); return t >= a && t < b; }).length,
    };
  };

  /* ---------------- Графики (одна серия, тонкие линии, подсказки) ---------------- */
  SJ.chart = {};
  // ширина системы координат графика: на планшете и компьютере шире, чтобы график не растягивался в высоту
  SJ.chartW = () => (window.innerWidth >= 768 ? 600 : 320);
  const chartH = (h) => Math.round(SJ.chartW() > 320 ? h * 1.2 : h);
  const C_LINE = () => (document.documentElement.dataset.theme === 'dark' ? '#C9E3A6' : '#5E8A34');
  SJ.chart.line = (pts, o = {}) => {
    // pts: [{label, value|null, tip}]
    const W = SJ.chartW(), H = chartH(o.h || 150), pl = o.pl ?? 28, pr = 10, pt = 12, pb = 24;
    const min = o.min ?? 0, max = o.max ?? 100, n = pts.length;
    const x = (i) => pl + (n === 1 ? (W - pl - pr) / 2 : (i * (W - pl - pr)) / (n - 1));
    const y = (v) => pt + (1 - (v - min) / (max - min)) * (H - pt - pb);
    let grid = '', path = '', area = '', dots = '', hits = '';
    (o.yTicks || [0, 50, 100]).forEach((v) => { grid += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/>`; });
    (o.yLabels || []).forEach((l) => { grid += l.img ? `<image href="${l.img}" x="${pl - 8 - (l.s || 20)}" y="${y(l.v) - (l.s || 20) / 2}" width="${l.s || 20}" height="${l.s || 20}"/>` : `<text x="${pl - 8}" y="${y(l.v) + 4}" text-anchor="end" font-size="12">${l.t}</text>`; });
    let seg = [];
    const segs = [];
    pts.forEach((p, i) => { if (p.value == null) { if (seg.length) segs.push(seg); seg = []; } else seg.push([x(i), y(p.value), i]); });
    if (seg.length) segs.push(seg);
    segs.forEach((s) => {
      path += 'M' + s.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L');
      if (s.length > 1) area += `M${s[0][0]} ${H - pb} L` + s.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L') + ` L${s[s.length - 1][0]} ${H - pb} Z`;
    });
    pts.forEach((p, i) => {
      if (p.value != null) dots += `<circle cx="${x(i)}" cy="${y(p.value)}" r="4.5" fill="${C_LINE()}" stroke="var(--surface)" stroke-width="2"/>`;
      const w = (W - pl - pr) / Math.max(1, n - 1);
      hits += `<rect x="${x(i) - w / 2}" y="0" width="${w}" height="${H}" fill="transparent" data-tip="${SJ.esc(p.tip || (p.value == null ? p.label + ': нет данных' : p.label + ': ' + p.value))}" data-x="${x(i)}" data-y="${p.value == null ? H - pb : y(p.value)}"/>`;
    });
    const labels = pts.map((p, i) => (n <= 8 || i % Math.ceil(n / 7) === 0 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="11">${SJ.esc(p.label)}</text>` : '')).join('');
    const gid = 'cf' + Math.random().toString(36).slice(2, 8);
    const fill = o.fade ? `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B0D382" stop-opacity=".55"/><stop offset="1" stop-color="#B0D382" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#${gid})"/>` : `<path d="${area}" fill="var(--brand)" opacity=".28"/>`;
    return `<div class="chart" style="position:relative"><svg viewBox="0 0 ${W} ${H}" width="100%" style="overflow:visible;color:var(--ink-3);fill:currentColor;font-family:inherit;font-weight:600">${grid}${fill}<path d="${path}" fill="none" stroke="${C_LINE()}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><line class="xh" x1="0" x2="0" y1="${pt}" y2="${H - pb}" stroke="var(--ink-3)" stroke-dasharray="3 3" opacity="0"/>${dots}${labels}${hits}</svg></div>`;
  };
  SJ.chart.bars = (pts, o = {}) => {
    const W = SJ.chartW(), H = chartH(o.h || 140), pb = 22, n = pts.length, max = o.max || Math.max(1, ...pts.map((p) => p.value));
    const bw = Math.min(26, ((W - 20) / n) * 0.55), gap = (W - 20) / n;
    let out = '';
    pts.forEach((p, i) => {
      const h = Math.max(p.value ? 4 : 0, (p.value / max) * (H - pb - 10)), cx = 10 + gap * i + gap / 2;
      out += `<rect x="${cx - bw / 2}" y="${H - pb - h}" width="${bw}" height="${h}" rx="4" fill="${C_LINE()}" opacity="${p.value ? 1 : 0}"/>`;
      out += `<rect x="${cx - gap / 2}" y="0" width="${gap}" height="${H}" fill="transparent" data-tip="${SJ.esc(p.tip || p.label + ': ' + p.value)}" data-x="${cx}" data-y="${H - pb - h}"/>`;
      out += `<text x="${cx}" y="${H - 5}" text-anchor="middle" font-size="11">${SJ.esc(p.label)}</text>`;
    });
    return `<div class="chart" style="position:relative"><svg viewBox="0 0 ${W} ${H}" width="100%" style="overflow:visible;color:var(--ink-3);fill:currentColor;font-weight:600"><line x1="10" x2="${W - 10}" y1="${H - pb}" y2="${H - pb}" stroke="var(--line)"/>${out}</svg></div>`;
  };
  SJ.chart.radar = (axes, size = 260, prev) => {
    const c = size / 2, r = size / 2 - 50, n = axes.length;
    const pt = (i, k) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [c + Math.cos(a) * r * k, c + Math.sin(a) * r * k]; };
    let rings = '';
    [0.25, 0.5, 0.75, 1].forEach((k) => { rings += `<polygon points="${axes.map((_, i) => pt(i, k).join(',')).join(' ')}" fill="none" stroke="var(--line-2)" stroke-width="1"/>`; });
    const poly = axes.map((a, i) => pt(i, Math.max(0.08, a.value)).join(',')).join(' ');
    if (prev && prev.length === n) rings += `<polygon points="${prev.map((a, i) => pt(i, Math.max(0.08, a.value)).join(',')).join(' ')}" fill="none" stroke="var(--ink-3)" stroke-width="1.6" stroke-dasharray="4 4" stroke-linejoin="round"/>`;
    const labels = axes.map((a, i) => { const [x, y] = pt(i, 1.2); const anc = x > c + 20 ? 'start' : x < c - 20 ? 'end' : 'middle'; return `<text x="${x + (anc === 'start' ? -6 : anc === 'end' ? 6 : 0)}" y="${y + 4}" text-anchor="${anc}" font-size="12" font-weight="700" fill="var(--ink-2)">${SJ.esc(a.label)}</text>`; }).join('');
    const dots = axes.map((a, i) => { const [x, y] = pt(i, Math.max(0.08, a.value)); return `<circle cx="${x}" cy="${y}" r="4.5" fill="${C_LINE()}" stroke="var(--surface)" stroke-width="2"/><circle cx="${x}" cy="${y}" r="16" fill="transparent" data-tip="${SJ.esc(a.label)}: ${Math.round(a.value * 100)}%" data-x="${x}" data-y="${y}"/>`; }).join('');
    return `<div class="chart" style="position:relative;max-width:${size}px;margin:0 auto"><svg viewBox="0 0 ${size} ${size}" width="100%" style="overflow:visible">${rings}<polygon points="${poly}" fill="var(--brand)" fill-opacity=".55" stroke="${C_LINE()}" stroke-width="2" stroke-linejoin="round"/>${dots}${labels}</svg></div>`;
  };
  SJ.bindCharts = (root) => {
    root.querySelectorAll('.chart').forEach((ch) => {
      if (ch._b) return; ch._b = 1;
      const svg = ch.querySelector('svg'); let tip = null;
      const xh = svg.querySelector('.xh');
      const show = (rect) => {
        const vb = svg.viewBox.baseVal, k = svg.getBoundingClientRect().width / vb.width;
        if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; ch.appendChild(tip); }
        tip.textContent = rect.dataset.tip; tip.style.left = rect.dataset.x * k + 'px'; tip.style.top = rect.dataset.y * k + 'px';
        if (xh) { xh.setAttribute('x1', rect.dataset.x); xh.setAttribute('x2', rect.dataset.x); xh.setAttribute('opacity', '.8'); }
      };
      const hide = () => { if (tip) { tip.remove(); tip = null; } if (xh) xh.setAttribute('opacity', '0'); };
      svg.querySelectorAll('[data-tip]').forEach((r) => { r.addEventListener('pointerenter', () => show(r)); r.addEventListener('pointerdown', () => show(r)); });
      svg.addEventListener('pointerleave', hide);
    });
  };
})();
