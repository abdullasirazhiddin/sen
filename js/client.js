/* =========================================================
   Sen Jurek — профиль клиента: отправка в базу и отзыв согласия
   В базу уходят только имя, год рождения, контакт, язык, страна и сведения о согласиях.
   Дневник, настроение, ответы на тесты и чат остаются на устройстве.
   Если база недоступна, профиль ждёт на устройстве и отправляется при следующей возможности.
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, CFG = window.SJ_CONFIG;
  const cfg = CFG.clients || {};
  const online = () => !!(cfg.enabled && cfg.endpoint && /^https?:$/.test(location.protocol));

  const payload = () => {
    const st = SJ.state, c = st.client;
    return {
      id: c.id, token: c.token, name: (st.profile.name || '').trim(), birthYear: +st.profile.birthYear || null,
      contactType: c.contactType, contact: c.contact, contactOwner: c.contactOwner || 'self',
      lang: SJ.lang(), country: st.settings.country || '', consents: c.consents || {}, app: SJ.version,
    };
  };
  const fingerprint = (p) => String(SJ.hash(JSON.stringify({ ...p, token: '', app: '' })));

  let busy = false;
  SJ.syncClient = async () => {
    const c = SJ.state.client;
    if (!c || busy || !online()) return;
    busy = true;
    try {
      if (c.pendingDelete) { await SJ.deleteClient(true); return; }
      if (!c.id || c.withdrawn || !c.contact) return;
      const p = payload(), fp = fingerprint(p);
      if (fp === c.syncedFp) return;
      const r = await fetch(cfg.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
      if (r.ok) { c.syncedFp = fp; c.syncedAt = Date.now(); c.lastError = ''; SJ.save(); }
      else { const d = await r.json().catch(() => ({})); c.lastError = d.error || 'HTTP ' + r.status; SJ.save(); }
    } catch (e) { c.lastError = 'offline'; }
    finally { busy = false; }
  };
  /* после любых изменений профиля — проверить, не нужно ли обновить запись в базе */
  let soon = 0;
  SJ.syncSoon = () => { clearTimeout(soon); soon = setTimeout(SJ.syncClient, 2500); };
  window.addEventListener('online', () => SJ.syncSoon());

  /* отзыв согласия: профиль удаляется с сервера, на устройстве остаются только записи */
  SJ.deleteClient = async (retry) => {
    const st = SJ.state, c = st.client;
    if (!c || !c.id) return true;
    const finish = () => { st.client = { withdrawn: true, withdrawnAt: new Date().toISOString() }; SJ.save(true); return true; };
    if (!c.syncedAt) return finish(); // на сервер профиль не попадал
    c.pendingDelete = true; SJ.save(true);
    if (!online()) return false;
    try {
      const r = await fetch(cfg.endpoint, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: c.id, token: c.token }) });
      if (r.ok) return finish();
    } catch (e) {}
    if (!retry) SJ.toast('Нет связи с сервером — удалим профиль, как только появится интернет');
    return false;
  };
})();
