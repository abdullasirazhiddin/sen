/* =========================================================
   Sen Jurek — база клиентов: облачная функция /api/clients (Vercel и Netlify)

   Что хранится: имя, год рождения, способ входа (Google, Facebook или Apple ID) и email этого аккаунта,
   язык, страна, сведения о согласиях. Дневник, настроение и ответы на тесты сюда НЕ попадают.
   Профиль привязан ко входу: его идентификатор и ключ доступа выдаёт /api/auth после проверки
   у сервиса входа (ai/auth.mjs), поэтому записать или прочитать чужой профиль нельзя.

   Закон РК «О персональных данных и их защите» (ст. 12) требует хранить персональные данные
   в базе на территории Казахстана. Поэтому облачная функция сама ничего не хранит, а передаёт
   запросы в хранилище, которое указано в настройках хостинга:

     CLIENTS_FORWARD_URL   адрес сервера в Казахстане, где работает sen-jurek-server (server.py),
                           например https://senjurek.kz/api/clients — рекомендуемый вариант
     CLIENTS_FORWARD_TOKEN общий секрет; тот же, что CLIENTS_TOKEN в .env сервера

   Если хранилище не настроено, функция отвечает 503, а приложение держит профиль на устройстве
   и отправит его позже, когда база заработает.

   Запросы:
     POST   { id, token, provider, email, name, birthYear, lang, country, consents } — сохранить профиль
     POST   { action: 'get', id, token } — прочитать свой профиль (вход на новом устройстве)
     DELETE { id, token }      — отзыв согласия: профиль удаляется с сервера
     GET                       — проверка, настроено ли хранилище
   ========================================================= */

import { verifyProof, authSecret } from './auth.mjs';

const LIMIT = { body: 8 * 1024, perHour: 30 };
const hits = new Map();

const json = (status, obj) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

function rateOk(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (recent.length >= LIMIT.perHour) { hits.set(ip, recent); return false; }
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const iso = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v) ? v : '');

/* Проверка и очистка профиля. Возвращает [ошибка, данные]. */
export function cleanClient(d) {
  if (!d || typeof d !== 'object') return ['Неверный формат запроса'];
  const id = str(d.id, 64), token = str(d.token, 128);
  if (!/^[a-z0-9]{16,64}$/.test(id) || token.length < 20) return ['Неверный идентификатор профиля'];
  const c = d.consents && typeof d.consents === 'object' ? d.consents : {};
  const consents = { docs: str(c.docs, 20), docsAt: iso(c.docsAt), pd: iso(c.pd), parent: iso(c.parent), news: iso(c.news), ai: iso(c.ai) };
  if (!consents.pd || !consents.docs) return ['Нет согласия на обработку персональных данных'];
  const year = new Date().getUTCFullYear();
  const birthYear = Number(d.birthYear) || null;
  if (birthYear && (birthYear < year - 110 || birthYear > year - 5)) return ['Неверный год рождения'];
  if (birthYear && year - birthYear < 18 && !consents.parent) return ['Нужно согласие законного представителя'];
  const provider = ['google', 'facebook', 'apple'].includes(d.provider) ? d.provider : '';
  if (!provider) return ['Не указан способ входа'];
  const email = str(d.email, 120).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return ['Неверный email'];
  return [null, {
    id, token, provider, email, name: str(d.name, 60), birthYear,
    lang: ['kk', 'ru', 'en'].includes(d.lang) ? d.lang : 'ru',
    country: /^[A-Z]{2}$/.test(d.country) ? d.country : '',
    consents, app: str(d.app, 20),
  }];
}

export async function handleClients(request, env = {}, ip = '') {
  const target = String(env.CLIENTS_FORWARD_URL || '').trim();
  if (request.method === 'GET') return json(200, { ok: true, storage: target ? 'kz-server' : 'none' });
  if (request.method !== 'POST' && request.method !== 'DELETE') return json(405, { error: 'Метод не поддерживается' });

  // только со своего сайта
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (origin && host && new URL(origin).host !== host) return json(403, { error: 'Запрос с чужого сайта' });
  if (!rateOk(ip || 'unknown')) return json(429, { error: 'Слишком много запросов. Попробуй позже.' });

  const raw = await request.text();
  if (raw.length > LIMIT.body) return json(413, { error: 'Слишком большой запрос' });
  let data;
  try { data = JSON.parse(raw); } catch (e) { return json(400, { error: 'Неверный формат запроса' }); }

  const id = str(data && data.id, 64), token = str(data && data.token, 128);
  if (!/^[a-z0-9]{16,64}$/.test(id) || token.length < 20) return json(400, { error: 'Неверный идентификатор профиля' });
  if (!authSecret(env)) return json(503, { error: 'Вход ещё не настроен', storage: 'none' });
  if (!(await verifyProof(env, id, token))) return json(403, { error: 'Нет доступа к этому профилю' });

  let body;
  if (request.method === 'DELETE') body = { id, token };
  else if (data.action === 'get') body = { action: 'get', id, token };
  else {
    const [err, client] = cleanClient(data);
    if (err) return json(400, { error: err });
    body = client;
  }

  if (!target) return json(503, { error: 'База клиентов ещё не подключена', storage: 'none' });
  try {
    const r = await fetch(target, {
      method: request.method,
      headers: { 'Content-Type': 'application/json', 'X-Clients-Token': String(env.CLIENTS_FORWARD_TOKEN || ''), 'X-Forwarded-For': ip || '' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    const out = await r.json().catch(() => ({}));
    return json(r.status, out);
  } catch (e) {
    return json(502, { error: 'Сервер базы клиентов недоступен' });
  }
}
