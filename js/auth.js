/* =========================================================
   Sen Jurek — вход через Google

   Сейчас включён только вход через Google — на всех устройствах.
   Код для Facebook и Apple ID оставлен выключенным: чтобы включить их позже,
   добавьте 'facebook' и/или 'apple' в PROVIDERS ниже и задайте ключи на сервере.

   Если на сервере задан GOOGLE_CLIENT_SECRET (googleSync), вход Google идёт переходом на страницу Google
   и обратно (без всплывающего окна) и заодно даёт доступ к скрытой папке приложения в Google Диске —
   так записи синхронизируются между устройствами (js/sync.js).

   Публичные идентификаторы сервисов приходят с сервера (GET api/auth). Токен сервиса проверяет
   сервер (POST api/auth) и возвращает подтверждённую личность: идентификатор профиля, ключ доступа,
   email и имя. Пароль от аккаунта приложение никогда не видит — вход идёт в окне самого сервиса.
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, CFG = window.SJ_CONFIG;
  const EP = (CFG.auth && CFG.auth.endpoint) || 'api/auth';

  /* ---------- устройство ---------- */
  SJ.platform = () => {
    const ua = navigator.userAgent || '';
    const pf = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    if (/android/i.test(ua) || /android/i.test(pf)) return 'android';
    if (/iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(pf) && navigator.maxTouchPoints > 1)) return 'ios'; // iPadOS выдаёт себя за Mac
    if (/Mac/i.test(pf) || /Macintosh|Mac OS X/i.test(ua)) return 'mac';
    return 'other';
  };
  SJ.isApple = () => ['ios', 'mac'].includes(SJ.platform());
  const PROVIDERS = ['google'];
  SJ.authProviders = () => PROVIDERS.slice();

  const PROV = {
    google: { name: 'Google', label: 'Продолжить с Google' },
    facebook: { name: 'Facebook', label: 'Продолжить с Facebook' },
    apple: { name: 'Apple ID', label: 'Продолжить с Apple' },
  };
  SJ.providerName = (p) => (PROV[p] || {}).name || p;
  /* логотипы — по правилам оформления кнопок входа каждого сервиса */
  const LOGO = {
    google: '<svg class="auth-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>',
    facebook: '<svg class="auth-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07"/></svg>',
    apple: '<svg class="auth-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.15 6.9c-.95 0-2.42-1.08-3.96-1.04-2.04.03-3.91 1.18-4.96 3.01-2.12 3.68-.55 9.1 1.52 12.09 1.01 1.45 2.21 3.09 3.79 3.04 1.52-.07 2.09-.99 3.94-.99 1.83 0 2.35.99 3.96.95 1.64-.03 2.68-1.48 3.68-2.95 1.16-1.69 1.64-3.33 1.66-3.42-.04-.01-3.18-1.22-3.22-4.86-.03-3.04 2.48-4.49 2.6-4.56-1.43-2.09-3.62-2.32-4.39-2.38-2-.16-3.68 1.09-4.62 1.09zm3.38-3.07c.84-1.01 1.4-2.43 1.25-3.83-1.21.05-2.66.81-3.53 1.82-.78.9-1.46 2.34-1.27 3.71 1.34.1 2.71-.69 3.55-1.7z"/></svg>',
  };
  SJ.providerLogo = (p) => LOGO[p] || '';
  /* кнопки входа для текущего устройства */
  const PROV_KEYS = Object.keys(PROV);
  SJ.authButtons = (act = 'auth') => {
    const on = known && PROV_KEYS.some((p) => known[p]);
    return `<div class="auth-btns">${SJ.authProviders().map((p) => `<button class="auth-btn auth-${p}" data-act="${act}" data-p="${p}" ${on && !known[p] ? 'hidden' : ''}>${LOGO[p]}<span>${PROV[p].label}</span></button>`).join('')}</div>`;
  };

  /* ---------- настройки и библиотеки сервисов ---------- */
  const online = () => /^https?:$/.test(location.protocol);
  try { localStorage.removeItem('senjurek.fbtest'); } catch (e) {} // старая тестовая отметка Facebook больше не нужна
  let cfgP = null;
  const getCfg = () => cfgP || (cfgP = (online() ? fetch(EP, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})) : Promise.resolve({}))
    .catch(() => ({}))
    .then((d) => {
      Object.keys(PROV).forEach((p) => { if (!PROVIDERS.includes(p)) d[p] = null; });
      if (!PROVIDERS.some((p) => d[p])) setTimeout(() => { cfgP = null; }, 30000);
      return d;
    }));

  const scripts = {};
  const load = (src) => scripts[src] || (scripts[src] = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = res;
    s.onerror = () => { delete scripts[src]; s.remove(); rej(new Error('Не удалось открыть вход. Проверь интернет и попробуй ещё раз.')); };
    document.head.appendChild(s);
  }));
  const loc = () => ({ kk: 'kk_KZ', ru: 'ru_RU', en: 'en_US' })[SJ.lang ? SJ.lang() : 'ru'] || 'ru_RU';
  const rnd = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const cancel = () => Object.assign(new Error('cancel'), { code: 'cancel' });

  let fbInit = null, appleInit = null;
  const READY = {
    google: (id, c) => (c && c.googleSync ? Promise.resolve() : load('https://accounts.google.com/gsi/client')),
    facebook: (appId) => fbInit || (fbInit = load(`https://connect.facebook.net/${loc()}/sdk.js`).then(() => {
      window.FB.init({ appId, version: 'v21.0', cookie: false, xfbml: false });
    }).catch((e) => { fbInit = null; throw e; })),
    apple: () => appleInit || (appleInit = load(`https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/${loc() === 'en_US' ? 'en_US' : 'ru_RU'}/appleid.auth.js`).catch((e) => { appleInit = null; throw e; })),
  };
  /* Окно входа должно открыться сразу после нажатия, иначе браузер его заблокирует.
     Поэтому библиотеки загружаются заранее — когда на экране появляются кнопки входа. */
  /* Если подключён хотя бы один сервис, кнопки ещё не подключённых (например, Apple ID) прячутся.
     Пока не подключено ничего, кнопки видны и честно отвечают «пока не подключён». */
  let known = null;
  const hideOff = (root = document) => {
    if (!known || !PROV_KEYS.some((p) => known[p])) return;
    root.querySelectorAll('.auth-btn').forEach((b) => { if (!known[b.dataset.p]) b.hidden = true; });
  };
  SJ.authPrepare = () => getCfg().then((c) => {
    known = c; hideOff();
    SJ.authProviders().forEach((p) => c[p] && READY[p](c[p], c).catch(() => {}));
    return c;
  });

  const FLOW = {
    google: (clientId) => new Promise((res, rej) => {
      const tc = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: 'openid email profile', prompt: 'select_account',
        callback: (r) => (r && r.access_token ? res({ token: r.access_token }) : rej(r && r.error === 'access_denied' ? cancel() : new Error('Google не подтвердил вход'))),
        error_callback: (e) => rej(e && /popup_closed|popup_failed_to_open/.test(e.type) ? (e.type === 'popup_closed' ? cancel() : new Error('Браузер заблокировал окно входа. Разреши всплывающие окна и попробуй ещё раз.')) : new Error('Google не подтвердил вход')),
      });
      tc.requestAccessToken();
    }),
    facebook: () => new Promise((res, rej) => {
      window.FB.login((r) => (r && r.authResponse && r.authResponse.accessToken ? res({ token: r.authResponse.accessToken }) : rej(cancel())), { scope: 'public_profile,email' });
    }),
    apple: async (clientId) => {
      const nonce = rnd();
      window.AppleID.auth.init({ clientId, scope: 'name email', redirectURI: location.origin + '/', state: rnd(), nonce, usePopup: true });
      try {
        const r = await window.AppleID.auth.signIn();
        const n = r.user && r.user.name ? [r.user.name.firstName, r.user.name.lastName].filter(Boolean)[0] || '' : '';
        return { token: r.authorization.id_token, nonce, name: n };
      } catch (e) {
        throw e && /popup_closed_by_user|user_cancelled_authorize/.test(e.error || '') ? cancel() : new Error('Apple не подтвердил вход');
      }
    },
  };

  /* ---------- вход Google с синхронизацией: переход на страницу Google и обратно ---------- */
  const PK = 'senjurek.authPending';
  const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  const redirectUri = () => location.origin + '/';
  const startRedirect = (clientId, ctx) => {
    const state = rnd();
    try { localStorage.setItem(PK, JSON.stringify(Object.assign({ state, at: Date.now(), hash: location.hash || '#/welcome' }, ctx || {}))); } catch (e) {}
    const q = new URLSearchParams({
      client_id: clientId, redirect_uri: redirectUri(), response_type: 'code', state,
      scope: 'openid email profile ' + DRIVE_SCOPE, access_type: 'offline', prompt: 'consent select_account', include_granted_scopes: 'true',
    });
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + q);
    return new Promise(() => {}); // страница уходит на Google
  };
  SJ.syncAvailable = () => !!(known && known.googleSync);

  /* возвращение со страницы Google: убрать код из адреса и закончить вход.
     Вызывается при запуске до первой отрисовки; возвращает Promise или null. */
  SJ.authResume = () => {
    const q = new URLSearchParams(location.search);
    const code = q.get('code'), state = q.get('state'), err = q.get('error');
    if (!state || (!code && !err)) return null;
    let pend = null;
    try { pend = JSON.parse(localStorage.getItem(PK) || 'null'); localStorage.removeItem(PK); } catch (e) {}
    const ok = pend && pend.state === state && Date.now() - pend.at < 30 * 60e3;
    history.replaceState(null, '', location.pathname + (ok && /^#\//.test(pend.hash) ? pend.hash : '#/splash'));
    if (!ok) return Promise.resolve(SJ.toast('Вход не завершён. Попробуй ещё раз.'));
    if (err) return Promise.resolve(err === 'access_denied' ? null : SJ.toast('Google не подтвердил вход'));
    return (async () => {
      SJ.busy && SJ.busy(true, 'Входим через Google…');
      let d = {};
      try {
        const v = await fetch(EP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'google', code, redirectUri: redirectUri() }) });
        d = await v.json().catch(() => ({}));
        if (!v.ok || !d.ok) throw new Error(d.error || 'Не удалось подтвердить вход');
      } catch (e) { SJ.busy && SJ.busy(false); SJ.toast(e.message && !/fetch/i.test(e.message) ? e.message : 'Не удалось войти. Проверь интернет.'); return; }
      try { await (AFTER[pend.ctx] || AFTER.login)(d, pend); } finally { SJ.busy && SJ.busy(false); }
    })();
  };
  /* что делать после возвращения: зависит от того, где нажали «Войти» */
  const AFTER = {
    login: (who) => SJ.loginDone(who),
    auth: async (who, pend) => {
      SJ.applyIdentity(who);
      if (!SJ.state.profile.name && who.name) SJ.state.profile.name = who.name;
      if (SJ.saveConsents) SJ.saveConsents({ news: !!pend.news });
      if (SJ.syncOn()) await SJ.sync.run({ initial: true });
      if (SJ.state.onboarded && pend.later && pend.gate) { SJ.reset('plan'); if (SJ.syncOn()) setTimeout(() => SJ.toast('Готово! Записи сохранены в твоём Google Диске', 2600), 400); }
      else if (SJ.state.onboarded && pend.later) { SJ.toast('Профиль сохранён'); SJ.reset('account'); }
      else if (SJ.state.onboarded) SJ.welcomeBack(); // в Google Диске нашлись записи с другого устройства
      else { SJ.state.onboarded = true; SJ.save(true); SJ.reset('plan'); }
      syncNote(who);
    },
    reconnect: async (who) => {
      const c = SJ.state.client || {};
      if (!SJ.state.onboarded) return SJ.loginDone(who); // вход с первого экрана, доступ к Диску дали со второй попытки
      if (c.id && c.id !== who.id) { SJ.toast('Это другой аккаунт Google. Выйди из аккаунта, чтобы войти в другой.'); return; }
      SJ.applyIdentity(who);
      if (SJ.syncOn()) { await SJ.sync.run(); SJ.toast('Синхронизация с Google Диском включена'); } else syncNote(who);
      if (SJ.parse().name === 'connect' && SJ.syncOn()) SJ.reset(SJ.state.onboarded ? 'plan' : 'welcome'); else SJ.refresh();
    },
  };
  /* пользователь не разрешил доступ к Google Диску (галочка на странице Google) */
  const syncNote = (who) => { if (who && who.drive && !who.drive.ok) setTimeout(() => SJ.toast('Без доступа к Google Диску Sen не может сохранять записи'), 600); };

  /* вход: окно сервиса → проверка на сервере → { provider, id, token, email, name } */
  SJ.signIn = async (p, ctx) => {
    const c = await getCfg();
    if (!PROV[p] || !c[p]) throw Object.assign(new Error(`Вход через ${PROV[p] ? PROV[p].name : p} пока не подключён`), { code: 'off' });
    if (p === 'google' && c.googleSync) return startRedirect(c.google, ctx);
    await READY[p](c[p], c);
    const r = await FLOW[p](c[p]);
    const v = await fetch(EP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: p, token: r.token, nonce: r.nonce || '', name: r.name || '' }) }).catch(() => null);
    const d = v ? await v.json().catch(() => ({})) : {};
    if (!v || !v.ok || !d.ok) throw new Error(d.error || 'Не удалось подтвердить вход. Проверь интернет.');
    return d;
  };

  /* то же с индикатором на кнопке и понятными сообщениями; при отмене — тихо */
  SJ.authWith = async (p, btn, ctx) => {
    if (btn) { if (btn.classList.contains('busy')) return null; btn.classList.add('busy'); }
    try { return await SJ.signIn(p, ctx); }
    catch (e) { if (e.code !== 'cancel') SJ.toast(e.message || 'Не удалось войти'); return null; }
    finally { if (btn) btn.classList.remove('busy'); }
  };

  /* запомнить вход в профиле устройства */
  SJ.applyIdentity = (who) => {
    const st = SJ.state;
    st.client = Object.assign(st.client || {}, {
      id: who.id, token: who.token, provider: who.provider, email: who.email || '', authName: who.name || '',
      signedInAt: new Date().toISOString(), withdrawn: false, pendingDelete: false, syncedFp: '',
    });
    if (who.drive) st.client.drive = { at: who.drive.at || '', exp: who.drive.exp || 0, rt: who.drive.rt || '', ok: !!who.drive.ok };
    delete st.client.contact; delete st.client.contactType; delete st.client.contactOwner;
    SJ.save(true);
  };
  SJ.signedIn = () => { const c = SJ.state.client || {}; return !!(c.provider && c.id && c.token && !c.withdrawn); };

  /* сразу на сегодняшний план с приветствием */
  SJ.welcomeBack = () => {
    SJ.reset('plan');
    const n = SJ.state.profile.name;
    setTimeout(() => SJ.toast(n ? `С возвращением, ${n}! Записи загружены` : 'Записи загружены', 2600), 400);
  };

  /* вошли, а в Google Диске пока пусто: записи, вероятно, ещё не отправлены с другого устройства.
     Окно само проверяет Диск каждые несколько секунд и, как только записи появятся, открывает план. */
  const waitForRecords = (who) => {
    let timer = 0;
    const s = SJ.sheet(`<div class="auth-done"><span class="auth-ic auth-google">${LOGO.google}</span>
        <h3 class="h3 mt12">В Google Диске пока нет твоих записей</h3>
        <div class="auth-done-who" translate="no"><b>${SJ.esc(who.name || '')}</b><span>${SJ.esc(who.email || '')}</span></div>
        <p class="muted small mt12">Записи есть на другом устройстве? Открой там Sen и войди в этот же аккаунт Google — записи появятся здесь сами, окно можно не закрывать.</p>
        <p class="muted small mt8">Впервые в Sen? Начни знакомство — это займёт пару минут.</p></div>
        <div class="col mt20"><button class="btn btn-dark md" data-act="again">Проверить снова</button><button class="btn btn-ghost" data-act="start">Начать знакомство</button></div>`,
    {
      again: (b) => check(b),
      start: (b, e, close) => { close(); SJ.go('ob-name'); },
    }, { onClose: () => clearInterval(timer) });
    const check = async (btn) => {
      if (btn) btn.classList.add('busy');
      const r = await SJ.sync.run();
      if (btn) btn.classList.remove('busy');
      if (!s.el.isConnected) return;
      if (SJ.state.onboarded) { s.close(); SJ.welcomeBack(); }
      else if (btn) SJ.toast(r && r.error ? SJ.syncStatusText() : 'Пока пусто. Проверь, что на другом устройстве включена синхронизация');
    };
    timer = setInterval(() => { if (!s.el.isConnected) clearInterval(timer); else check(); }, 8000);
  };

  /* вход с экрана приветствия: записи найдены — сразу на план, нет — ждём их или знакомимся */
  SJ.loginDone = async (who) => {
    const st = SJ.state;
    SJ.applyIdentity(who);
    if (SJ.syncOn && SJ.syncOn()) {
      SJ.busy && SJ.busy(true, 'Загружаем твои записи…');
      let r = null;
      try { r = await SJ.sync.run({ initial: true }); } finally { SJ.busy && SJ.busy(false); }
      if (SJ.state.onboarded) { SJ.welcomeBack(); return; }
      if (r && !r.error) { if (!st.profile.name && who.name) { st.profile.name = who.name; SJ.save(true); } waitForRecords(who); return; }
    }
    syncNote(who);
    if (SJ.needAccount && SJ.needAccount()) { SJ.reset('connect'); return; } // без доступа к Google Диску дальше нельзя
    const prof = SJ.fetchProfile ? await SJ.fetchProfile() : null;
    if (prof && prof.name) {
      st.profile.name = prof.name;
      if (prof.birthYear) st.profile.birthYear = prof.birthYear;
      if (prof.country && !st.settings.country) st.settings.country = prof.country;
      if (prof.consents && prof.consents.pd) st.client.consents = prof.consents;
      st.onboarded = true; SJ.save(true);
      if (prof.lang && prof.lang !== SJ.lang() && SJ.i18n) await SJ.i18n.set(prof.lang, { refresh: false });
      SJ.reset('plan');
      setTimeout(() => SJ.toast(`С возвращением, ${st.profile.name}!`), 400);
      return;
    }
    if (!st.profile.name && who.name) st.profile.name = who.name;
    SJ.save(true);
    // новый пользователь: сразу к знакомству (имя уже подставлено) и окно — с каким аккаунтом связан профиль
    SJ.go('ob-name');
    setTimeout(() => SJ.sheet(`<div class="auth-done"><span class="auth-ic auth-${who.provider}">${LOGO[who.provider] || ''}</span>
        <h3 class="h3 mt12">Вход через ${PROV[who.provider] ? PROV[who.provider].name : who.provider}</h3>
        <div class="auth-done-who" translate="no"><b>${SJ.esc(who.name || '')}</b><span>${SJ.esc(who.email || '')}</span></div>
        <p class="muted small mt12">Сохраним твой профиль в этом аккаунте: имя, год рождения и настройки. Email нужен, чтобы войти с другого устройства и связаться с тобой по вопросам сервиса.</p></div>
        <button class="btn btn-dark mt20" data-act="close">Продолжить</button>`, {}), 450);
  };
})();
