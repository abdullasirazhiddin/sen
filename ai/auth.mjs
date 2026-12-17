/* =========================================================
   Sen Jurek — вход через Google (Facebook и Apple ID выключены): облачная функция /api/auth (Vercel и Netlify)

   Приложение получает токен от сервиса входа, а эта функция проверяет его у самого сервиса
   и возвращает подтверждённую личность: короткий идентификатор профиля (хэш), email и имя.
   Пароли и токены сервисов нигде не сохраняются.

   Настройки хостинга (Settings → Environment Variables):
     GOOGLE_CLIENT_ID     идентификатор клиента OAuth из Google Cloud Console (…apps.googleusercontent.com)
     FACEBOOK_APP_ID      идентификатор приложения Meta for Developers
     APPLE_CLIENT_ID      Services ID из Apple Developer (например kz.senjurek.web)
   Необязательно:
     AUTH_SECRET          длинная случайная строка — подписывает ключ доступа к профилю. Если не задана,
                          ключ подписи выводится из GEMINI_API_KEY (он уже есть на сервере). Если когда-нибудь
                          меняете ключ Gemini, сначала задайте AUTH_SECRET — иначе сохранённые профили станут недоступны.
     FACEBOOK_APP_SECRET  секрет приложения Meta. Без него токен Facebook проверяется запросом /app.
     GOOGLE_CLIENT_SECRET секрет клиента OAuth Google. С ним включается синхронизация записей через
                          скрытую папку приложения в Google Диске пользователя (без него — только вход).
   Если сервис не настроен, его кнопка показывает «пока не подключён».

   Запросы:
     GET                                  — какие сервисы подключены (публичные идентификаторы)
     POST { provider, token, nonce?, name? } → { ok, provider, id, token, email, name }
     POST { provider: 'google', code, redirectUri } → то же + drive: { at, exp, rt, ok }
     POST { action: 'refresh', id, token, rt }       → { ok, at, exp } — новый токен Google Диска

   Записи пользователя этот сервер не получает: приложение обменивается ими с Google Диском напрямую.
   Ключ обновления Google (refresh token) не хранится: он зашифрован и лежит только у пользователя.
   ========================================================= */

/* Публичные идентификаторы (не секреты — их видит любой посетитель страницы входа).
   Переменные окружения с теми же именами важнее. */
const PUBLIC = {
};
/* Включённые способы входа. Сейчас только Google. Чтобы вернуть Facebook или Apple ID, задайте
   AUTH_PROVIDERS=google,facebook (и ключи этого сервиса) и добавьте его в PROVIDERS в js/auth.js. */
const enabled = (env) => String(env.AUTH_PROVIDERS || 'google').split(',').map((s) => s.trim()).filter(Boolean);
const withDefaults = (env) => ({ ...PUBLIC, ...Object.fromEntries(Object.entries(env || {}).filter(([, v]) => v !== undefined && v !== '')) });

const enc = new TextEncoder();
const hits = new Map();

const json = (status, obj, extra = {}) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
});

/* Сайты бренда Sen Jurek, которым можно обращаться к этому серверу с другого адреса.
   Lupil mind живёт на своём сайте, но входит через общий клиент Google бренда и общий сервер.
   Дополнительные адреса — в ALLOWED_ORIGINS (через запятую). */
export const BRAND_ORIGINS = ['https://lupil-mind-by-senjurek.vercel.app'];
export const brandOrigins = (env = {}) => [...BRAND_ORIGINS, ...String(env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean)];
export const corsHeaders = (origin) => ({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' });

function rateOk(ip, perHour = 30) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (recent.length >= perHour) { hits.set(ip, recent); return false; }
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64bytes = (s) => {
  const t = String(s).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const b64json = (s) => JSON.parse(new TextDecoder().decode(b64bytes(s)));
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const okEmail = (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v || '') ? String(v).toLowerCase().slice(0, 120) : '');
// фото профиля Google — только ссылка на googleusercontent.com (без кавычек и пробелов)
const okPic = (v) => (/^https:\/\/[a-z0-9-]+\.googleusercontent\.com\/[^\s"'<>]{1,400}$/.test(v || '') ? String(v) : '');
const timeout = () => AbortSignal.timeout(8000);

/* ---------- ключ доступа к профилю ---------- */
export async function identityId(provider, sub) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(`sen-jurek:${provider}:${sub}`))).slice(0, 40);
}
/* секрет подписи: AUTH_SECRET, а если его нет — производный от ключа Gemini (отдельная «соль», ключ не раскрывается) */
export function authSecret(env = {}) {
  const s = String(env.AUTH_SECRET || '').trim();
  if (s.length >= 16) return s;
  const g = String(env.GEMINI_API_KEY || '').trim();
  return g.length >= 16 ? 'sen-jurek-auth/v1:' + g : '';
}
export async function proofFor(env, id) {
  const secret = authSecret(env);
  if (!secret) return '';
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode('client:' + id)));
}
/* ключ профиля выдаётся только после проверки входа — подделать его без AUTH_SECRET нельзя */
export async function verifyProof(env, id, token) {
  const want = await proofFor(env, id);
  if (!want || typeof token !== 'string' || token.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

/* ---------- проверка у сервисов ---------- */
async function google(env, d) {
  const id = String(env.GOOGLE_CLIENT_ID || '');
  const info = await fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(d.token), { signal: timeout() });
  const t = await info.json().catch(() => ({}));
  if (!info.ok || (t.aud !== id && t.azp !== id)) throw new Error('Google не подтвердил вход');
  const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + d.token }, signal: timeout() });
  const u = await r.json().catch(() => ({}));
  if (!r.ok || !u.sub) throw new Error('Google не подтвердил вход');
  return { sub: u.sub, email: u.email_verified === false ? '' : okEmail(u.email), name: clip(u.given_name || u.name, 60), picture: okPic(u.picture) };
}

async function facebook(env, d) {
  const app = String(env.FACEBOOK_APP_ID || ''), secret = String(env.FACEBOOK_APP_SECRET || '');
  let userId = '';
  if (secret) {
    const dbg = await fetch(`https://graph.facebook.com/debug_token?input_token=${encodeURIComponent(d.token)}&access_token=${encodeURIComponent(app + '|' + secret)}`, { signal: timeout() });
    const t = (await dbg.json().catch(() => ({}))).data || {};
    if (!dbg.ok || !t.is_valid || String(t.app_id) !== app) throw new Error('Facebook не подтвердил вход');
    userId = String(t.user_id || '');
  } else {
    // без секрета: Facebook сам сообщает, какому приложению выдан токен
    const a = await fetch(`https://graph.facebook.com/v21.0/app?fields=id&access_token=${encodeURIComponent(d.token)}`, { signal: timeout() });
    const t = await a.json().catch(() => ({}));
    if (!a.ok || String(t.id) !== app) throw new Error('Facebook не подтвердил вход');
  }
  const r = await fetch(`https://graph.facebook.com/v21.0/me?fields=id,first_name,name,email&access_token=${encodeURIComponent(d.token)}`, { signal: timeout() });
  const u = await r.json().catch(() => ({}));
  if (!r.ok || !u.id || (userId && String(u.id) !== userId)) throw new Error('Facebook не подтвердил вход');
  return { sub: String(u.id), email: okEmail(u.email), name: clip(u.first_name || u.name, 60) };
}

let appleKeys = null, appleAt = 0;
async function apple(env, d) {
  const id = String(env.APPLE_CLIENT_ID || '');
  const parts = String(d.token).split('.');
  if (parts.length !== 3) throw new Error('Apple не подтвердил вход');
  const head = b64json(parts[0]), body = b64json(parts[1]);
  if (head.alg !== 'RS256' || body.iss !== 'https://appleid.apple.com' || body.aud !== id || !(body.exp * 1000 > Date.now())) throw new Error('Apple не подтвердил вход');
  if (d.nonce && body.nonce && body.nonce !== d.nonce) throw new Error('Apple не подтвердил вход');
  if (!appleKeys || Date.now() - appleAt > 3600e3 || !appleKeys.some((k) => k.kid === head.kid)) {
    const r = await fetch('https://appleid.apple.com/auth/keys', { signal: timeout() });
    appleKeys = ((await r.json().catch(() => ({}))).keys) || []; appleAt = Date.now();
  }
  const jwk = appleKeys.find((k) => k.kid === head.kid);
  if (!jwk) throw new Error('Apple не подтвердил вход');
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64bytes(parts[2]), enc.encode(parts[0] + '.' + parts[1]));
  if (!ok || !body.sub) throw new Error('Apple не подтвердил вход');
  // имя Apple передаёт только приложению и только при первом входе
  return { sub: String(body.sub), email: okEmail(body.email), name: clip(d.name, 60) };
}

/* ---------- Google Диск: код входа → токены, обновление токена без базы данных ---------- */
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const syncReady = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const b64url = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function rtKey(env) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('sen-jurek-drive-rt/v1:' + authSecret(env)));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
/* refresh token шифруется и привязывается к профилю: без ключа профиля он бесполезен */
async function sealRt(env, id, rt) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, await rtKey(env), enc.encode(rt)));
  const out = new Uint8Array(iv.length + ct.length); out.set(iv); out.set(ct, iv.length);
  return b64url(out);
}
async function openRt(env, id, sealed) {
  const b = b64bytes(sealed);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: enc.encode(id) }, await rtKey(env), b.slice(12));
  return new TextDecoder().decode(pt);
}
async function tokenCall(env, params) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: timeout(),
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, ...params }),
  });
  const t = await r.json().catch(() => ({}));
  return { ok: r.ok && !!t.access_token, t };
}
async function googleCode(env, d, host, site = '') {
  let redirect;
  try { redirect = new URL(String(d.redirectUri || '')); } catch (e) { throw new Error('Неверный запрос входа'); }
  // адрес возврата — этот сайт или сайт бренда, с которого пришёл запрос (например, Lupil mind)
  if ((redirect.host !== host && redirect.origin !== site) || !/^https?:$/.test(redirect.protocol)) throw new Error('Неверный запрос входа');
  const { ok, t } = await tokenCall(env, { code: d.code, redirect_uri: redirect.href, grant_type: 'authorization_code' });
  if (!ok) throw new Error('Google не подтвердил вход');
  const who = await google(env, { token: t.access_token });
  const granted = String(t.scope || '').split(' ').includes(DRIVE_SCOPE);
  return { who, drive: { at: t.access_token, exp: Date.now() + (+t.expires_in || 3600) * 1000, rt: t.refresh_token || '', ok: granted && !!t.refresh_token } };
}

const PROVIDERS = {
  google: { ready: (e) => !!e.GOOGLE_CLIENT_ID, pub: (e) => e.GOOGLE_CLIENT_ID, check: google },
  facebook: { ready: (e) => !!e.FACEBOOK_APP_ID, pub: (e) => e.FACEBOOK_APP_ID, check: facebook },
  apple: { ready: (e) => !!e.APPLE_CLIENT_ID, pub: (e) => e.APPLE_CLIENT_ID, check: apple },
};

export async function handleAuth(request, rawEnv = {}, ip = '') {
  const env = withDefaults(rawEnv);
  const secretOk = !!authSecret(env);
  const origin = (request.headers.get('origin') || '').replace(/\/$/, '');
  const host = request.headers.get('host') || new URL(request.url).host;
  let cross = false;
  try { cross = !!origin && new URL(origin).host !== host; } catch (e) { cross = true; }
  const site = cross && brandOrigins(env).includes(origin) ? origin : ''; // разрешённый сайт бренда
  const H = site ? corsHeaders(site) : {};
  const reply = (status, obj) => json(status, obj, H);
  if (request.method === 'OPTIONS') return site ? new Response(null, { status: 204, headers: H }) : reply(403, { error: 'Запрос с чужого сайта' });
  if (request.method === 'GET') {
    const out = { ok: true };
    for (const [k, p] of Object.entries(PROVIDERS)) out[k] = secretOk && enabled(env).includes(k) && p.ready(env) ? String(p.pub(env)) : null;
    out.googleSync = !!out.google && syncReady(env);
    return reply(200, out);
  }
  if (request.method !== 'POST') return reply(405, { error: 'Метод не поддерживается' });

  if (cross && !site) return reply(403, { error: 'Запрос с чужого сайта' });
  const raw = await request.text();
  if (raw.length > 8192) return reply(413, { error: 'Слишком большой запрос' });
  let d;
  try { d = JSON.parse(raw); } catch (e) { return reply(400, { error: 'Неверный формат запроса' }); }

  /* новый токен Google Диска для синхронизации (раз в час на устройство) */
  if (d && d.action === 'refresh') {
    if (!rateOk('r:' + (ip || 'unknown'), 600)) return reply(429, { error: 'Слишком много запросов. Попробуй позже.' });
    if (!secretOk || !syncReady(env)) return reply(503, { error: 'Синхронизация пока не подключена', code: 'off' });
    if (typeof d.rt !== 'string' || d.rt.length > 2048 || !(await verifyProof(env, String(d.id || ''), d.token))) return reply(401, { error: 'Войди снова', code: 'revoked' });
    let rt;
    try { rt = await openRt(env, String(d.id), d.rt); } catch (e) { return reply(401, { error: 'Войди снова', code: 'revoked' }); }
    const { ok, t } = await tokenCall(env, { refresh_token: rt, grant_type: 'refresh_token' }).catch(() => ({ ok: false, t: {} }));
    if (!ok) return t.error === 'invalid_grant' ? reply(401, { error: 'Доступ к Google Диску отозван — войди снова', code: 'revoked' }) : reply(502, { error: 'Google недоступен. Попробуй позже.', code: 'temp' });
    return reply(200, { ok: true, at: t.access_token, exp: Date.now() + (+t.expires_in || 3600) * 1000 });
  }

  if (!rateOk(ip || 'unknown')) return reply(429, { error: 'Слишком много попыток входа. Попробуй позже.' });

  /* вход Google с кодом: заодно выдаются токены для Google Диска */
  if (d && d.provider === 'google' && typeof d.code === 'string') {
    if (d.code.length < 10 || d.code.length > 2048) return reply(400, { error: 'Неверный запрос входа' });
    if (!secretOk || !enabled(env).includes('google') || !syncReady(env)) return reply(503, { error: 'Этот способ входа пока не подключён' });
    try {
      const { who, drive } = await googleCode(env, d, host, site);
      const id = await identityId('google', who.sub);
      if (drive.rt) drive.rt = await sealRt(env, id, drive.rt);
      return reply(200, { ok: true, provider: 'google', id, token: await proofFor(env, id), email: who.email, name: who.name, picture: who.picture || '', drive });
    } catch (e) {
      return reply(401, { error: e.message || 'Не удалось подтвердить вход' });
    }
  }

  const p = PROVIDERS[d && d.provider];
  if (!p || typeof d.token !== 'string' || d.token.length < 20 || d.token.length > 4096) return reply(400, { error: 'Неверный запрос входа' });
  if (!secretOk || !enabled(env).includes(d.provider) || !p.ready(env)) return reply(503, { error: 'Этот способ входа пока не подключён' });

  try {
    const who = await p.check(env, d);
    const id = await identityId(d.provider, who.sub);
    return reply(200, { ok: true, provider: d.provider, id, token: await proofFor(env, id), email: who.email, name: who.name });
  } catch (e) {
    return reply(401, { error: e.message || 'Не удалось подтвердить вход' });
  }
}
