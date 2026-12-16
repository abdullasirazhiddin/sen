/* =========================================================
   Sen Jurek — запуск приложения, напоминания, встряхивание
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, CFG = window.SJ_CONFIG;

  /* ---------- Напоминания ---------- */
  SJ.notify = async (title, body) => {
    title = SJ.t(title); body = SJ.t(body);
    if (!('Notification' in window) || Notification.permission !== 'granted') { SJ.toast(body); return; }
    const opts = { body, icon: 'assets/icons/icon-192.png', badge: 'assets/icons/icon-192.png', tag: 'sen-jurek' };
    try { const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); if (reg) { await reg.showNotification(title, opts); return; } } catch (e) {}
    try { new Notification(title, opts); } catch (e) { SJ.toast(body); }
  };
  SJ.enableNotifications = async () => {
    if (!('Notification' in window)) { SJ.toast('Этот браузер не поддерживает уведомления'); return false; }
    let p = Notification.permission;
    if (p === 'default') { try { p = await Notification.requestPermission(); } catch (e) {} }
    if (p !== 'granted') { SJ.toast('Уведомления не разрешены в браузере'); return false; }
    SJ.state.settings.notif.enabled = true; SJ.save(); SJ.scheduleNotifications(); SJ.toast('Напоминания включены');
    return true;
  };
  let timers = [];
  SJ.scheduleNotifications = () => {
    timers.forEach(clearTimeout); timers = [];
    const n = SJ.state.settings.notif; if (!n.enabled || !SJ.state.onboarded) return;
    const now = new Date();
    const at = (hhmm, addMin = 0) => { const [h, m] = String(hhmm || '09:00').split(':').map(Number); const d = new Date(); d.setHours(h, m + addMin, 0, 0); return d; };
    const plan = [[at(n.wake, 15), 'Доброе утро ☀️', 'Как ты себя чувствуешь после сна? Отметь настроение.']];
    const w = at(n.wake), s = at(n.sleep); if (s <= w) s.setDate(s.getDate() + 1);
    for (let i = 1; i < n.moodPerDay; i++) plan.push([new Date(w.getTime() + ((s - w) * i) / n.moodPerDay), 'Как ты сейчас?', 'Минутка для себя: отметь настроение в ' + CFG.appName + '.']);
    plan.push([at(n.sleep, -45), 'Пора замедлиться 🌙', 'Попробуй дыхание 4-7-8 или медитацию перед сном.']);
    if (n.streak) plan.push([at('20:00'), 'Не потеряй стрик 🌱', 'Открой ' + CFG.appName + ' и выполни одну задачу.', 'streak']);
    plan.forEach(([t, title, body, kind]) => {
      const ms = t - now;
      if (ms > 0 && ms < 864e5) timers.push(setTimeout(() => { if (kind === 'streak' && SJ.state.streak.last === SJ.today()) return; SJ.notify(title, body); }, ms));
    });
    const mid = new Date(); mid.setHours(24, 0, 5, 0); timers.push(setTimeout(SJ.scheduleNotifications, mid - now));
  };

  /* ---------- Встряхивание → Первая помощь ---------- */
  let shakeOn = false, lastShake = 0, hits = [];
  const onMotion = (e) => {
    const a = e.accelerationIncludingGravity || e.acceleration; if (!a || a.x == null) return;
    const g = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
    if (g > 25) {
      const now = Date.now(); hits = hits.filter((t) => now - t < 900); hits.push(now);
      if (hits.length >= 3 && now - lastShake > 5000 && SJ.state.onboarded && SJ._unlocked !== false) { lastShake = now; hits = []; SJ.vibrate(80); if (SJ.parse().name !== 'firstaid') SJ.go('firstaid'); }
    }
  };
  SJ.initShake = () => {
    const on = SJ.state.settings.shake && 'DeviceMotionEvent' in window;
    if (on && !shakeOn) { window.addEventListener('devicemotion', onMotion); shakeOn = true; }
    else if (!on && shakeOn) { window.removeEventListener('devicemotion', onMotion); shakeOn = false; }
  };

  /* ---------- Блокировка при возвращении в приложение ---------- */
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    const s = SJ.state.settings;
    if (document.hidden) { hiddenAt = Date.now(); SJ.save(true); return; }
    if (s.pinEnabled && s.pinHash && hiddenAt && Date.now() - hiddenAt > 60000 && SJ.parse().name !== 'lock') {
      SJ._unlocked = false; SJ.audio.stop(); SJ.reset('lock?next=' + encodeURIComponent(SJ.parse().path || 'plan'));
    }
  });

  /* ---------- Переезд на новый адрес ----------
     На прежнем адресе (CFG.movedFrom) Sen предлагает открыть основной (CFG.website).
     Браузер хранит данные отдельно для каждого адреса, поэтому записи переходят через Google Диск:
     окно появляется, только когда записи уже в Диске (или их ещё нет), — иначе сначала вход здесь. */
  const MOVED_KEY = 'senjurek.movedShown';
  const MAIN = ['welcome', 'plan', 'explore', 'timeline', 'insights'];
  SJ.movedHost = () => !!CFG.website && (CFG.movedFrom || []).includes(location.hostname);
  SJ.movedNotice = (force) => {
    if (!SJ.movedHost() || SJ._unlocked === false) return;
    if (!force) {
      try { if (sessionStorage.getItem(MOVED_KEY)) return; } catch (e) {}
      if (!MAIN.includes(SJ.parse().name || '')) return;
      if (SJ.state.onboarded && !(SJ.syncOn && SJ.syncOn())) return; // записи ещё только на этом устройстве
      if (document.querySelector('#app .overlay, #app .coach')) return;
    }
    try { sessionStorage.setItem(MOVED_KEY, '1'); } catch (e) {}
    const url = CFG.website.replace(/\/+$/, '') + '/', host = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const synced = SJ.state.onboarded;
    SJ.sheet(`<div class="moved"><span class="auth-ic sync-ic">${SJ.icon('globe')}</span>
      <h3 class="h3 mt16">${SJ.esc(SJ.t('{0} переехал на новый адрес').replace('{0}', CFG.appName))}</h3>
      <p class="moved-host mt8" translate="no">${SJ.esc(host)}</p>
      <p class="small muted mt12">${synced ? 'Твои записи уже в Google Диске. Открой новый адрес и войди тем же аккаунтом Google — всё вернётся.' : 'Открой новый адрес — дальше всё работает там.'}</p>
      <p class="small muted mt8">Если Sen установлен на экран «Домой», установи его заново с нового адреса, а старый значок удали.</p>
      <div class="col mt20"><button class="btn btn-dark" data-act="go">Открыть новый адрес</button><button class="btn btn-ghost" data-act="close">Позже</button></div></div>`, {
      go: async (t) => {
        t.disabled = true;
        if (SJ.syncOn && SJ.syncOn()) { try { await Promise.race([SJ.sync.run(), new Promise((r) => setTimeout(r, 6000))]); } catch (e) {} }
        location.href = url;
      },
    });
  };
  if (SJ.movedHost()) window.addEventListener('hashchange', () => setTimeout(() => SJ.movedNotice(), 900));

  /* ---------- Запуск ---------- */
  SJ.load();
  SJ._unlocked = !(SJ.state.settings.pinEnabled && SJ.state.settings.pinHash);
  SJ.applyTheme();
  SJ.applyIcon();
  SJ.initShake();
  const start = () => {
    window.addEventListener('hashchange', () => SJ.render());
    const resumed = SJ.authResume ? SJ.authResume() : null; // возвращение со страницы входа Google
    const h = location.hash.replace(/^#\/?/, '');
    if (!h) location.replace('#/splash');
    SJ.render();
    SJ.scheduleNotifications();
    if (SJ.syncClient) SJ.syncClient();
    if (!resumed && SJ.syncOn && SJ.syncOn()) setTimeout(() => SJ.sync.run(), 1200);
    if (SJ.movedHost()) setTimeout(() => SJ.movedNotice(), 2200);
  };
  // сначала загружается словарь выбранного языка (для русского — сразу)
  SJ.i18n.init().then(start, start);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
