/* =========================================================
   Sen Jurek — вход через Google, Facebook и Apple ID

   Набор кнопок зависит от устройства:
     iPhone, iPad, Mac                      → Google, Facebook и Apple ID
     Android, Windows, Linux и другие ОС   → Google и Facebook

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
  SJ.authProviders = () => (SJ.isApple() ? ['google', 'facebook', 'apple'] : ['google', 'facebook']);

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
  /* Пока приложение Facebook не прошло проверку Meta, вход через него работает только у администраторов
     и проверяющих Meta. Для них кнопка включается ссылкой ?fbtest=1 (выключается ?fbtest=0),
     остальные пользователи её не видят. */
  const FBT = 'senjurek.fbtest';
  try {
    const m = location.search.match(/[?&]fbtest=([01])\b/);
    if (m) { if (m[1] === '1') localStorage.setItem(FBT, '1'); else localStorage.removeItem(FBT); }
  } catch (e) {}
  const fbTest = () => { try { return localStorage.getItem(FBT) === '1'; } catch (e) { return false; } };
  let cfgP = null;
  const getCfg = () => cfgP || (cfgP = (online() ? fetch(EP, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})) : Promise.resolve({}))
    .catch(() => ({}))
    .then((d) => {
      if (d.facebook && d.facebookLive === false && !fbTest()) d.facebook = null;
      if (!d.google && !d.facebook && !d.apple) setTimeout(() => { cfgP = null; }, 30000);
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
    google: () => load('https://accounts.google.com/gsi/client'),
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
    SJ.authProviders().forEach((p) => c[p] && READY[p](c[p]).catch(() => {}));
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

  /* вход: окно сервиса → проверка на сервере → { provider, id, token, email, name } */
  SJ.signIn = async (p) => {
    const c = await getCfg();
    if (!PROV[p] || !c[p]) throw Object.assign(new Error(`Вход через ${PROV[p] ? PROV[p].name : p} пока не подключён`), { code: 'off' });
    await READY[p](c[p]);
    const r = await FLOW[p](c[p]);
    const v = await fetch(EP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: p, token: r.token, nonce: r.nonce || '', name: r.name || '' }) }).catch(() => null);
    const d = v ? await v.json().catch(() => ({})) : {};
    if (!v || !v.ok || !d.ok) throw new Error(d.error || 'Не удалось подтвердить вход. Проверь интернет.');
    return d;
  };

  /* то же с индикатором на кнопке и понятными сообщениями; при отмене — тихо */
  SJ.authWith = async (p, btn) => {
    if (btn) { if (btn.classList.contains('busy')) return null; btn.classList.add('busy'); }
    try { return await SJ.signIn(p); }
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
    delete st.client.contact; delete st.client.contactType; delete st.client.contactOwner;
    SJ.save(true);
  };
  SJ.signedIn = () => { const c = SJ.state.client || {}; return !!(c.provider && c.id && c.token && !c.withdrawn); };

  /* вход с экрана приветствия: профиль найден — сразу в приложение, нет — знакомимся */
  SJ.loginDone = async (who) => {
    const st = SJ.state;
    SJ.applyIdentity(who);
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
