/* =========================================================
   Sen Jurek — синхронизация записей через Google Диск пользователя

   Где хранится: скрытая папка приложения (appDataFolder) в Google Диске самого человека.
   Её не видно в списке файлов, доступ к ней есть только у Sen Jurek, место — из бесплатных 15 ГБ
   аккаунта Google. Сервер Sen Jurek записи не получает: приложение обменивается ими с Google напрямую,
   а сервер только выдаёт короткий токен доступа (api/auth, action: refresh).

   Что лежит в папке:
     sen-jurek-state.json — записи и настройки (дневник, заметки, настроение, тесты, колесо баланса,
                            программа, избранное, чат…) без PIN-кода, напоминаний и данных входа;
     m-<id>               — фото и голосовые заметки (по одному файлу на каждое).

   Слияние трёхстороннее: «база» — то, что было в Диске после прошлой синхронизации этого устройства.
   Что изменилось только на одной стороне — берётся оттуда; удалённое на одной стороне — удаляется;
   если одну и ту же запись изменили на двух устройствах — остаётся более поздняя правка.
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, CFG = window.SJ_CONFIG;
  const EP = (CFG.auth && CFG.auth.endpoint) || 'api/auth';
  const API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3';
  const STATE_FILE = 'sen-jurek-state.json', MEDIA = 'm-', BASE_KEY = 'senjurek.syncbase';
  const LOCAL_SETTINGS = ['pinEnabled', 'pinHash', 'notif', 'countrySource']; // у каждого устройства свои
  const LIST_ROUTES = ['plan', 'explore', 'timeline', 'insights', 'profile', 'account', 'notes', 'journal', 'tests', 'test-history', 'favorites', 'balance', 'mood', 'challenges', 'program'];

  const httpOk = () => /^https?:$/.test(location.protocol);
  const drv = () => (SJ.state.client || {}).drive || null;
  SJ.syncOn = () => !!(SJ.signedIn && SJ.signedIn() && drv() && drv().rt && drv().ok);
  const fail = (code, msg) => Object.assign(new Error(msg || code), { code });

  /* ---------- индикатор ожидания ---------- */
  SJ.busy = (on, text) => {
    const app = document.getElementById('app') || document.body;
    let b = document.getElementById('sjBusy');
    if (!on) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'sjBusy'; b.className = 'sj-busy'; app.appendChild(b); }
    b.innerHTML = `<div class="sj-busy-card"><span class="sj-spin"></span><span>${SJ.esc(SJ.t ? SJ.t(text || 'Подожди немного…') : text || '')}</span></div>`;
  };

  /* ---------- токен Google Диска ---------- */
  let tokP = null;
  const token = async (force) => {
    const d = drv();
    if (!d || !d.rt) throw fail('off');
    if (!force && d.at && d.exp - Date.now() > 120e3) return d.at;
    if (tokP) return tokP;
    tokP = (async () => {
      const c = SJ.state.client;
      let r, j = {};
      try {
        r = await fetch(EP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'refresh', id: c.id, token: c.token, rt: d.rt }) });
        j = await r.json().catch(() => ({}));
      } catch (e) { throw fail('offline'); }
      if (!r.ok || !j.at) {
        if (j.code === 'revoked') { d.ok = false; d.at = ''; SJ.save(true, true); }
        throw fail(j.code || 'temp', j.error);
      }
      d.at = j.at; d.exp = j.exp; SJ.save(true, true);
      return j.at;
    })().finally(() => { tokP = null; });
    return tokP;
  };
  const gfetch = async (url, opt = {}, retry = true) => {
    const t = await token();
    let r;
    try { r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({}, opt.headers || {}, { Authorization: 'Bearer ' + t }) })); }
    catch (e) { throw fail('offline'); }
    if (r.status === 401 && retry) { await token(true); return gfetch(url, opt, false); }
    if (!r.ok) throw Object.assign(fail(r.status === 403 || r.status === 507 ? 'quota' : 'http', 'Google Drive ' + r.status), { status: r.status });
    return r;
  };

  /* ---------- Google Диск: список, чтение, запись, удаление ---------- */
  const list = async () => {
    let files = [], page = '';
    do {
      const q = new URLSearchParams({ spaces: 'appDataFolder', fields: 'nextPageToken,files(id,name,size,modifiedTime)', pageSize: '1000' });
      if (page) q.set('pageToken', page);
      const j = await (await gfetch(`${API}/files?${q}`)).json();
      files = files.concat(j.files || []); page = j.nextPageToken || '';
    } while (page);
    return files;
  };
  const read = (id) => gfetch(`${API}/files/${encodeURIComponent(id)}?alt=media`);
  /* возвращает { id, modifiedTime } */
  const upload = async (name, blob, id) => {
    const meta = id ? {} : { name, parents: ['appDataFolder'] };
    if (!id && blob.size > 4.5e6) { // большие голосовые заметки — загрузкой по частям
      const s = await gfetch(`${UP}/files?uploadType=resumable&fields=id,modifiedTime`, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': blob.type || 'application/octet-stream' }, body: JSON.stringify(meta) });
      const loc = s.headers.get('Location');
      if (!loc) throw fail('http', 'upload');
      const r = await fetch(loc, { method: 'PUT', body: blob }).catch(() => null);
      if (!r || !r.ok) throw fail('http', 'upload');
      return r.json().catch(() => ({}));
    }
    const bd = 'sjb' + Math.random().toString(36).slice(2);
    const body = new Blob([`--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${bd}\r\nContent-Type: ${blob.type || 'application/octet-stream'}\r\n\r\n`, blob, `\r\n--${bd}--`]);
    const url = id ? `${UP}/files/${encodeURIComponent(id)}?uploadType=multipart&fields=id,modifiedTime` : `${UP}/files?uploadType=multipart&fields=id,modifiedTime`;
    const r = await gfetch(url, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${bd}` }, body });
    return r.json();
  };
  const remove = (id) => gfetch(`${API}/files/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});

  /* ---------- слияние ---------- */
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const canon = (v) => (Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
    : isObj(v) ? '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}'
      : JSON.stringify(v === undefined ? null : v));
  const eq = (a, b) => a === b || canon(a) === canon(b);
  const keyOf = (x) => (isObj(x) ? (x.id != null ? 'i:' + x.id : x.ts != null ? 't:' + x.ts : 'h:' + canon(x)) : 'v:' + canon(x));
  const tsOf = (x) => (isObj(x) ? +(x.edited || x.updatedAt || x.editedAt || x.ts || x.createdAt || 0) : 0);
  const empty = (v) => v === '' || v == null || v === false || (Array.isArray(v) && !v.length) || (isObj(v) && !Object.keys(v).length);
  const MAXNUM = new Set(['count', 'best', 'water']);

  /* first — первая синхронизация устройства (базы нет): в спорных значениях побеждает Диск,
     а при first === 'l' — это устройство (см. prefer ниже) */
  function merge3(b, l, r, path, first) {
    if (eq(l, r)) return l;
    if (l === undefined) return b !== undefined && eq(b, r) ? undefined : r;
    if (r === undefined) return b !== undefined && eq(b, l) ? undefined : l;
    if (b !== undefined && eq(b, l)) return r;
    if (b !== undefined && eq(b, r)) return l;
    if (isObj(l) && isObj(r)) {
      const bb = isObj(b) ? b : undefined, out = {};
      for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
        const v = merge3(bb ? bb[k] : undefined, l[k], r[k], path + '.' + k, first);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (Array.isArray(l) && Array.isArray(r)) return mergeArr(Array.isArray(b) ? b : [], l, r, first);
    if (path === '.onboarded') return !!(l || r);
    if ((path === '.createdAt' || path === '.program.startedAt') && typeof l === 'number' && typeof r === 'number') return Math.min(l, r);
    if (MAXNUM.has(path.split('.').pop()) && typeof l === 'number' && typeof r === 'number') return Math.max(l, r);
    if (first === 'l') return empty(l) ? r : l;
    if (first) return empty(r) ? l : r;
    return l; // одно и то же поле изменили на двух устройствах — остаётся значение этого устройства
  }
  function mergeItem(b, l, r) {
    if (eq(l, r)) return l;
    if (l === undefined) return b !== undefined && eq(b, r) ? undefined : r;
    if (r === undefined) return b !== undefined && eq(b, l) ? undefined : l;
    if (b !== undefined && eq(b, l)) return r;
    if (b !== undefined && eq(b, r)) return l;
    return tsOf(r) > tsOf(l) ? r : l;
  }
  function mergeArr(b, l, r) {
    if ([...b, ...l, ...r].every((x) => x === null || typeof x !== 'object')) {
      const B = new Set(b.map(canon)), L = new Set(l.map(canon)), R = new Set(r.map(canon)), seen = new Set(), out = [];
      for (const x of [...l, ...r]) {
        const k = canon(x); if (seen.has(k)) continue; seen.add(k);
        const inL = L.has(k), inR = R.has(k), inB = B.has(k);
        if ((inL && inR) || (inL && !inB) || (inR && !inB)) out.push(x);
      }
      return out;
    }
    const mb = new Map(b.map((x) => [keyOf(x), x])), ml = new Map(l.map((x) => [keyOf(x), x])), mr = new Map(r.map((x) => [keyOf(x), x]));
    const keys = [...ml.keys()];
    for (const k of mr.keys()) if (!ml.has(k)) keys.push(k);
    const out = [];
    for (const k of keys) { const v = mergeItem(mb.get(k), ml.get(k), mr.get(k)); if (v !== undefined) out.push(v); }
    // порядок по времени, как был на устройстве (по возрастанию или по убыванию)
    if (out.length > 1 && out.every((x) => isObj(x) && typeof x.ts === 'number')) {
      const ref = l.length > 1 ? l : r, desc = ref.length > 1 && ref[0].ts > ref[ref.length - 1].ts;
      out.sort((x, y) => (desc ? y.ts - x.ts : x.ts - y.ts));
    }
    return out;
  }
  SJ._merge3 = merge3; // для проверок
  /* чьи значения главнее при первой синхронизации устройства: профиль, где знакомство пройдено,
     а если пройдено на обоих — тот, что начат раньше (исходный) */
  const since = (x) => +((x.program && x.program.startedAt) || x.createdAt || 0) || Infinity;
  const prefer = (l, r) => (r.onboarded && !l.onboarded ? 'r' : l.onboarded && !r.onboarded ? 'l' : since(l) < since(r) ? 'l' : 'r');
  SJ._prefer = prefer;

  /* ---------- что синхронизируется ---------- */
  const pick = (st) => {
    const o = JSON.parse(JSON.stringify(st));
    delete o.client; delete o.v;
    if (o.settings) LOCAL_SETTINGS.forEach((k) => delete o.settings[k]);
    const cs = st.client && st.client.consents;
    if (cs && cs.pd) o.account = { consents: cs };
    return o;
  };
  /* применить результат к состоянию устройства (на месте, чтобы ссылки на SJ.state не устарели) */
  const apply = async (merged) => {
    const st = SJ.state, oldLang = st.settings.lang;
    const next = SJ.normalize(JSON.parse(JSON.stringify(merged)));
    const acc = next.account; delete next.account;
    const keepSettings = {};
    LOCAL_SETTINGS.forEach((k) => { if (k in st.settings) keepSettings[k] = st.settings[k]; });
    next.settings = Object.assign({}, next.settings, keepSettings);
    for (const k of Object.keys(next)) if (k !== 'client' && k !== 'v') st[k] = next[k];
    if (acc && acc.consents && st.client && !(st.client.consents && st.client.consents.pd)) st.client.consents = acc.consents;
    SJ.save(true, true);
    if (st.settings.lang && st.settings.lang !== oldLang && SJ.i18n && SJ.i18n.set) { try { await SJ.i18n.set(st.settings.lang, { refresh: false }); } catch (e) {} }
    if (SJ.applyTheme) SJ.applyTheme();
    if (SJ.applyIcon) SJ.applyIcon();
  };
  const loadBase = () => { try { return JSON.parse(localStorage.getItem(BASE_KEY) || 'null'); } catch (e) { return null; } };
  /* mod — время изменения файла в Диске, когда его содержимое совпадало с state: если оно то же, файл не скачиваем */
  const saveBase = (account, state, mod) => { try { localStorage.setItem(BASE_KEY, JSON.stringify({ account, state, mod: mod || '' })); } catch (e) { localStorage.removeItem(BASE_KEY); } };

  /* ---------- фото и голосовые заметки ---------- */
  async function syncMedia(files, merged) {
    const json = JSON.stringify(merged);
    const used = (id) => json.includes('"' + id + '"');
    const remote = new Map(files.filter((f) => f.name.startsWith(MEDIA)).map((f) => [f.name.slice(MEDIA.length), f.id]));
    const local = new Set((await SJ.media.keys().catch(() => [])).map(String));
    for (const id of local) {
      if (!used(id) || remote.has(id)) continue;
      const blob = await SJ.media.get(id);
      if (blob) remote.set(id, (await upload(MEDIA + id, blob)).id);
    }
    for (const [id, fid] of remote) {
      if (used(id) && !local.has(id)) { const blob = await (await read(fid)).blob(); await SJ.media.put(blob, id); }
    }
    return [...remote].filter(([id]) => !used(id)).map(([, fid]) => fid); // файлы удалённых записей
  }

  /* ---------- один проход синхронизации ---------- */
  const status = { state: 'idle', at: 0, error: '' };
  SJ.syncStatus = () => status;
  const setStatus = (s, e) => {
    status.state = s; if (s === 'ok') { status.at = Date.now(); status.error = ''; }
    if (e) status.error = e.code || 'error';
    document.querySelectorAll('[data-sync-status]').forEach((el) => { el.textContent = SJ.t ? SJ.t(statusText()) : statusText(); });
  };
  const statusText = () => (status.state === 'busy' ? 'Синхронизация…'
    : status.state === 'error' ? (status.error === 'offline' ? 'Нет интернета — синхронизируем позже' : status.error === 'revoked' ? 'Нет доступа к Google Диску' : status.error === 'quota' ? 'В Google Диске закончилось место' : 'Не получилось — попробуем позже')
      : status.at ? `Синхронизировано ${SJ.ago(status.at)}` : 'Включена');
  SJ.syncStatusText = statusText;

  async function pass({ initial } = {}) {
    if (!SJ.syncOn() || !httpOk()) return { skipped: true };
    setStatus('busy');
    try {
      const account = SJ.state.client.id;
      const seq = SJ.editSeq, local = pick(SJ.state), wasOnboarded = !!SJ.state.onboarded;
      const files = await list();
      const sf = files.find((f) => f.name === STATE_FILE);
      const base = loadBase(), b = base && base.account === account ? base.state : undefined;
      // файл в Диске не менялся с прошлого обмена: его содержимое — это база
      const same = !!(sf && b !== undefined && base.mod && sf.modifiedTime === base.mod);
      if (same && eq(local, b)) { setStatus('ok'); return { changed: false, onboarded: !!b.onboarded }; } // нечего делать
      const remote = same ? { app: 'sen-jurek', state: b } : sf ? (await (await read(sf.id)).json().catch(() => null)) : null;
      const rs = remote && remote.app === 'sen-jurek' && isObj(remote.state) ? remote.state : null;
      // знакомство здесь ещё не пройдено, а в Диске пусто — сохранять пока нечего
      if (!rs && !local.onboarded) { setStatus('ok'); return { changed: false, onboarded: false, empty: true }; }
      const merged = rs ? merge3(b, local, rs, '', b === undefined && prefer(local, rs)) : local;
      const garbage = await syncMedia(files, merged);
      let mod = sf ? sf.modifiedTime : '';
      if (!rs || !eq(merged, rs)) {
        const body = new Blob([JSON.stringify({ app: 'sen-jurek', v: 1, at: Date.now(), device: navigator.userAgent.slice(0, 80), state: merged })], { type: 'application/json' });
        mod = (await upload(STATE_FILE, body, sf && sf.id)).modifiedTime || '';
      }
      saveBase(account, merged, mod);
      for (const fid of garbage) await remove(fid);
      let changed = false;
      if (!eq(merged, local)) {
        // если, пока шёл обмен, на устройстве что-то изменили — сохранить и эти правки
        const now = pick(SJ.state);
        const finalState = SJ.editSeq === seq || eq(now, local) ? merged : merge3(local, now, merged, '', false);
        await apply(finalState);
        changed = true;
        if (!initial) {
          if (!wasOnboarded && SJ.state.onboarded) arrived(); // записи пришли с другого устройства, пока здесь шло знакомство
          else if (SJ.current && LIST_ROUTES.includes(SJ.parse().name) && !document.querySelector('.overlay, .sheet')) SJ.refresh();
        }
      }
      if (SJ.editSeq !== seq) again = true;
      setStatus('ok');
      return { changed, onboarded: !!SJ.state.onboarded };
    } catch (e) {
      setStatus('error', e);
      return { error: e };
    }
  }

  /* знакомство на этом устройстве ещё не пройдено, а в Диске появились записи другого устройства —
     сразу на сегодняшний план, без тестов */
  const START = /^(splash|breathe|welcome|ob-|quiz)/;
  function arrived() {
    if (SJ._unlocked === false) return;
    if (!START.test(SJ.parse().name || '')) { SJ.refresh(); return; }
    document.querySelectorAll('#app .overlay').forEach((o) => o.remove());
    if (SJ.welcomeBack) SJ.welcomeBack(); else SJ.reset('plan');
  }

  let running = null, again = false, soonT = 0, lastRun = 0;
  SJ.sync = {
    run(opts) {
      if (running) { again = true; return running; }
      running = pass(opts).finally(() => {
        running = null; lastRun = Date.now();
        if (again) { again = false; SJ.sync.soon(1500); }
      });
      return running;
    },
    soon(ms = 4000) {
      if (!SJ.syncOn()) return;
      clearTimeout(soonT); soonT = setTimeout(() => SJ.sync.run(), ms);
    },
    /* удалить копию из Google Диска (при «Удалить все данные» и отзыве согласия) */
    async wipeRemote() {
      if (!SJ.syncOn()) return true;
      try { const files = await list(); for (const f of files) await remove(f.id); localStorage.removeItem(BASE_KEY); return true; }
      catch (e) { return false; }
    },
    forget() { clearTimeout(soonT); localStorage.removeItem(BASE_KEY); status.state = 'idle'; status.at = 0; },
  };

  /* ---------- предложить включить синхронизацию ----------
     Устройство, где вошли через Google до появления синхронизации (или не дали доступ к Диску),
     само о ней не узнает — поэтому раз в день (без входа — раз в две недели) показываем короткое окно. */
  const NUDGE = 'senjurek.syncNudge', MAIN = ['plan', 'explore', 'timeline', 'insights'];
  SJ.syncNudge = async (tries = 0) => {
    if (!httpOk() || SJ.syncOn() || !SJ.state.onboarded) return;
    const c = SJ.state.client || {}, signed = SJ.signedIn();
    if (signed && c.provider !== 'google') return;
    let last = 0; try { last = +localStorage.getItem(NUDGE) || 0; } catch (e) {}
    if (Date.now() - last < (signed ? 1 : 14) * 864e5) return;
    if (!signed && Date.now() - (+SJ.state.createdAt || 0) < 3 * 864e5) return; // только что выбрал(а) «без сохранения» — не торопить
    const cfg = SJ.authPrepare ? await SJ.authPrepare().catch(() => null) : null;
    if (!cfg || !cfg.googleSync || SJ.syncOn()) return;
    if (SJ._unlocked === false || !MAIN.includes(SJ.parse().name) || document.querySelector('#app .overlay, #app .coach')) {
      if (tries < 10) setTimeout(() => SJ.syncNudge(tries + 1), 6000);
      return;
    }
    try { localStorage.setItem(NUDGE, String(Date.now())); } catch (e) {}
    const denied = signed && c.drive && !c.drive.ok;
    SJ.sheet(`<div class="auth-done"><span class="auth-ic sync-ic">${SJ.icon('cloud')}</span>
        <h3 class="h3 mt12">${signed ? 'Включи синхронизацию' : 'Записи на всех устройствах'}</h3>
        <p class="muted small mt12">${signed ? 'Сейчас твои записи есть только на этом устройстве. ' : ''}Дневник, заметки с аудио, тесты, колесо баланса и выполненные задания сохранятся в твоём Google Диске и появятся на телефоне, планшете и компьютере, где ты войдёшь в этот аккаунт.</p>
        ${denied ? '<p class="muted small mt8">На странице Google оставь отмеченным доступ к Google Диску.</p>' : ''}</div>
        <div class="col mt20"><button class="btn btn-dark md" data-act="on">${signed ? 'Включить синхронизацию' : 'Войти через Google'}</button><button class="btn btn-ghost" data-act="close">Позже</button></div>`,
    { on: (b, e, close) => { if (signed) SJ.authWith('google', b, { ctx: 'reconnect' }); else { close(); SJ.go('ob-account'); } } });
  };

  /* ---------- выход из аккаунта ---------- */
  SJ.signOut = async (wipe) => {
    const st = SJ.state, lang = SJ.lang();
    SJ.sync.forget();
    if (wipe) {
      await SJ.resetAll();
      SJ.state.settings.lang = lang; SJ.state.settings.langChosen = true; SJ.save(true, true);
      SJ._unlocked = true; SJ.applyTheme(); SJ.applyIcon();
      SJ.reset('welcome');
    } else {
      st.client = { signedOutAt: new Date().toISOString() };
      SJ.save(true, true);
      SJ.refresh();
    }
    SJ.toast('Ты вышел(ла) из аккаунта');
  };
  SJ.signOutFlow = async () => {
    const sync = SJ.syncOn();
    const pick = await new Promise((res) => {
      let done = false;
      const fin = (v) => (t, e, close) => { done = true; close(); res(v); };
      SJ.dialog(`<h3 class="h3">Выйти из аккаунта?</h3>
        <p class="muted mt8">${sync ? 'Записи сохранены в твоём Google Диске и вернутся, когда ты снова войдёшь — на этом или другом устройстве.' : 'Записи на этом устройстве останутся. Войти снова можно в любой момент.'}</p>
        <div class="col mt20">${sync ? '<button class="btn btn-dark md" data-act="wipe">Выйти и очистить устройство</button><button class="btn btn-ghost" data-act="keep">Выйти, записи оставить здесь</button>' : '<button class="btn btn-dark md" data-act="keep">Выйти из аккаунта</button>'}
        <button class="btn btn-ghost" data-act="no">Отмена</button></div>`,
      { wipe: fin('wipe'), keep: fin('keep'), no: fin('') }, { onClose: () => { if (!done) res(''); } });
    });
    if (!pick) return;
    if (pick === 'wipe') {
      SJ.busy(true, 'Сохраняем последние изменения…');
      const r = await SJ.sync.run();
      SJ.busy(false);
      if (r && r.error && !(await SJ.confirm({ title: 'Не всё сохранено в Google Диске', text: 'Последние изменения не удалось отправить. Если выйти сейчас и убрать записи, эти изменения пропадут.', ok: 'Всё равно выйти', cancel: 'Отмена' }))) return;
    }
    await SJ.signOut(pick === 'wipe');
  };

  /* ---------- когда синхронизировать ----------
     Пока приложение открыто — примерно раз в 40 секунд (если в Диске ничего не менялось, это один короткий запрос),
     при возвращении в приложение — сразу, после правок — через 4 секунды. */
  const wake = () => { if (!document.hidden && Date.now() - lastRun > 10e3) SJ.sync.soon(600); };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('focus', wake);
  window.addEventListener('online', () => SJ.sync.soon(1500));
  setInterval(() => { if (!document.hidden && !running && Date.now() - lastRun > 40e3) SJ.sync.run(); }, 10e3);
})();
