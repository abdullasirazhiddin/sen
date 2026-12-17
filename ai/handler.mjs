/* =========================================================
   Sen Jurek — облачная функция ассистента (общий код для Vercel и Netlify)
   Принимает сообщения чата, отправляет их в Google Gemini и
   передаёт ответ в приложение по частям, по мере того как модель его пишет.
   Ключ берётся из переменной окружения GEMINI_API_KEY на хостинге —
   в файлы сайта его класть нельзя.
   ========================================================= */
import PROMPT from './prompt.mjs';
import { brandOrigins, corsHeaders } from './auth.mjs';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
// Проверено замером: gemini-3.6-flash с минимальными «размышлениями» отвечает за 2–3 секунды и так же полно,
// как с размышлениями по умолчанию (там — около 50 секунд).
const DEFAULT_MODELS = 'gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.8-flash';
const LIMITS = { body: 64 * 1024, messages: 20, chars: 2000 };

const hits = new Map();
// Какая модель отвечала последней и какие сейчас перегружены (память одного экземпляра функции).
let workingModel = null, workingAt = 0;
const coolUntil = new Map(), goneUntil = new Map();
// Сколько ждать первых слов от одной модели и всего (функция на Vercel живёт не дольше 60 секунд).
const STEP_MS = 10000, BUDGET_MS = 50000;

const jsonRes = (status, obj, extra = {}) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
});

/* Где идёт разговор: в Sen (дополнение) или на сайте Lupil mind ({where} и {practices} в prompt.mjs). */
export const PLACES = {
  sen: {
    where: 'Сейчас ты работаешь внутри приложения Sen (тоже от Sen Jurek) для заботы о ментальном здоровье.',
    practices: 'Когда уместно, предлагай простые практики и разделы приложения: «Дыхание», «Медитации», «Звуки», «Умный дневник», «Трекер настроения», «Аффирмации», «Первая помощь» (там есть заземление 5-4-3-2-1).',
  },
  lupil: {
    where: 'Сейчас с тобой говорят на сайте Lupil mind — это отдельное приложение-собеседник бренда Sen Jurek.',
    practices: 'Когда уместно, предлагай простые практики прямо в разговоре и веди по ним шаг за шагом: медленное дыхание (вдох на 4 счёта, выдох на 6), квадратное дыхание, заземление 5-4-3-2-1, короткую запись мыслей. Если человеку нужны трекер настроения, дневник, медитации или звуки для сна, можно упомянуть приложение Sen от Sen Jurek.',
  },
};

// Сколько сообщений в минуту принимать с одного адреса. На мероприятии все телефоны в одной Wi-Fi сети
// выходят в интернет с одного адреса — тогда увеличьте RATE_LIMIT в настройках хостинга.
function rateOk(ip, env) {
  const perMinute = Number(env.RATE_LIMIT) || 30;
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (recent.length >= perMinute) { hits.set(ip, recent); return false; }
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

function systemPrompt(ctx = {}) {
  const name = String(ctx.name || '').trim().slice(0, 40);
  const phones = (Array.isArray(ctx.helplines) ? ctx.helplines : []).slice(0, 3).map((p) => String(p).slice(0, 120));
  const lang = { kk: 'казахский', ru: 'русский', en: 'английский' }[ctx.lang] || 'русский';
  const place = ctx.app === 'lupil-mind' ? PLACES.lupil : PLACES.sen;
  return PROMPT.replaceAll('{where}', place.where).replaceAll('{practices}', place.practices).replaceAll('{name}', name || 'не указано').replaceAll('{helplines}', phones.join('; ') || 'единый экстренный номер 112').replaceAll('{lang}', lang);
}

function cleanMessages(raw) {
  const out = [];
  for (const m of (Array.isArray(raw) ? raw : []).slice(-LIMITS.messages)) {
    if (!m || typeof m !== 'object') continue;
    const text = String(m.text || '').trim().slice(0, LIMITS.chars);
    if (text) out.push({ role: m.role === 'model' ? 'model' : 'user', text });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

// Глубина «размышлений» модели перед ответом: по умолчанию MINIMAL — быстро и полно.
// GEMINI_THINKING=low / medium / high — глубже, но дольше; default — как решит модель (может занять до минуты).
// Если модель не знает выбранный уровень, пробуем LOW, затем без настройки.
function thinkingChain(model, env) {
  const level = String(env.GEMINI_THINKING || 'minimal').trim().toUpperCase();
  if (level === 'DEFAULT') return [null];
  if (/^gemini-[12]\./.test(model)) return [{ thinkingBudget: level === 'MINIMAL' || level === 'LOW' ? 0 : -1 }, null];
  return [{ thinkingLevel: level }, ...(level === 'MINIMAL' ? [{ thinkingLevel: 'LOW' }] : []), null];
}

async function geminiError(r) {
  let message = r.statusText;
  try { message = (await r.json()).error.message || message; } catch { /* тело не JSON */ }
  return { status: r.status, message };
}

/* Модели по порядку: та, что недавно отвечала, затем остальные; перегруженные — в конце, пропавшие — никогда. */
function modelOrder(env, now = Date.now()) {
  const all = String(env.GEMINI_MODELS || DEFAULT_MODELS).split(',').map((m) => m.trim()).filter(Boolean);
  const alive = all.filter((m) => !(goneUntil.get(m) > now));
  const ready = alive.filter((m) => !(coolUntil.get(m) > now)), cooling = alive.filter((m) => coolUntil.get(m) > now);
  const order = [...ready, ...cooling];
  if (workingModel && ready.includes(workingModel) && now - workingAt < 15 * 60e3) return [workingModel, ...order.filter((m) => m !== workingModel)];
  return order;
}

/* Одна модель: ждём первых слов не дольше wait мс. Возвращает { resp, reader, first } или бросает ошибку. */
async function tryModel(env, model, payload, wait) {
  const base = String(env.GEMINI_API_BASE || API_BASE).replace(/\/$/, '');
  const deadline = Date.now() + wait, chain = thinkingChain(model, env);
  let last = { status: 0, message: 'timeout', busy: true };
  for (let k = 0; k < chain.length; k++) {
    const left = deadline - Date.now();
    if (left < 200) break;
    const thinking = chain[k];
    const body = thinking ? { ...payload, generationConfig: { ...payload.generationConfig, thinkingConfig: thinking } } : payload;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), left);
    try {
      const r = await fetch(`${base}/models/${model}:streamGenerateContent?alt=sse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
      if (!r.ok) {
        clearTimeout(timer);
        last = await geminiError(r);
        // модель не поддерживает этот уровень размышлений — пробуем следующий вариант
        if (thinking && k < chain.length - 1 && r.status === 400 && /think/i.test(last.message)) continue;
        throw last;
      }
      // заголовки пришли — ждём первую порцию ответа в пределах того же срока
      const reader = r.body.getReader();
      const first = await reader.read();
      clearTimeout(timer);
      return { reader, first };
    } catch (e) {
      clearTimeout(timer);
      if (e && typeof e.status === 'number' && e.status > 0) throw e;
      throw { status: 0, message: ctl.signal.aborted ? 'timeout' : String((e && e.message) || e), busy: true };
    }
  }
  throw last;
}

/* Открывает потоковый ответ Gemini. Модель перегружена, молчит или упёрлась в лимит — сразу пробуем следующую,
   а если не ответила ни одна — ещё раз самую подходящую, пока не выйдет общее время. */
async function openStream(env, payload) {
  const t0 = Date.now(), STEP = Number(env.GEMINI_STEP_MS) || STEP_MS, BUDGET = Number(env.GEMINI_BUDGET_MS) || BUDGET_MS;
  let order = modelOrder(env), last = { status: 502, message: 'Нет доступной модели' };
  for (let round = 0; round < 2 && order.length; round++) {
    for (const model of order) {
      const left = BUDGET - (Date.now() - t0);
      if (left < Math.min(3000, STEP / 2)) break;
      try {
        const res = await tryModel(env, model, payload, round === 0 ? Math.min(STEP, left) : left);
        workingModel = model; workingAt = Date.now(); coolUntil.delete(model);
        return res;
      } catch (e) {
        last = e;
        if (e.status === 401 || e.status === 403) throw e; // ключ не принят — другие модели не помогут
        const missing = e.status === 404 || (e.status === 400 && /model/i.test(e.message || ''));
        if (missing) { goneUntil.set(model, Date.now() + 3600e3); continue; }
        if (e.status === 400) throw e; // ошибка в самом запросе
        coolUntil.set(model, Date.now() + 2 * 60e3); // 503 «высокий спрос», 429, 5xx, молчание
        if (workingModel === model) workingModel = null;
        console.warn('Gemini:', model, e.status || '', e.message);
      }
    }
    order = order.filter((m) => !(goneUntil.get(m) > Date.now())).slice(0, 1);
  }
  throw last;
}

/* Превращает поток событий Gemini (SSE) в простой текст по частям. first — уже прочитанная первая порция. */
function textStream({ reader, first }) {
  const dec = new TextDecoder(), enc = new TextEncoder();
  let buf = '', pending = first;
  const take = (line) => {
    if (!line.startsWith('data:')) return '';
    try {
      const parts = JSON.parse(line.slice(5)).candidates?.[0]?.content?.parts || [];
      return parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('');
    } catch { return ''; }
  };
  return new ReadableStream({
    async pull(ctrl) {
      for (;;) {
        const { done, value } = pending || (await reader.read());
        pending = null;
        if (done) {
          const rest = take(buf.trim());
          if (rest) ctrl.enqueue(enc.encode(rest));
          ctrl.close();
          return;
        }
        buf += dec.decode(value, { stream: true });
        let out = '', i;
        while ((i = buf.indexOf('\n')) >= 0) { out += take(buf.slice(0, i).trim()); buf = buf.slice(i + 1); }
        if (out) { ctrl.enqueue(enc.encode(out)); return; }
      }
    },
    cancel() { reader.cancel(); },
  });
}

export async function handleChat(request, env = {}, ip = '') {
  // принимаем запросы только со своего сайта и с сайтов бренда (Lupil mind и адреса из ALLOWED_ORIGINS)
  const origin = (request.headers.get('origin') || '').replace(/\/$/, '');
  const url = new URL(request.url), host = request.headers.get('host') || url.host;
  let own = !origin;
  try { own = own || new URL(origin).host === host; } catch (e) { own = false; }
  const site = !own && brandOrigins(env).includes(origin) ? origin : '';
  const H = site ? corsHeaders(site) : {};
  const json = (status, obj) => jsonRes(status, obj, H);
  if (request.method === 'OPTIONS') return site ? new Response(null, { status: 204, headers: H }) : json(403, { error: 'Этот сайт не может обращаться к ассистенту' });
  if (request.method === 'GET') { const now = Date.now(); return json(200, { ok: true, key: !!env.GEMINI_API_KEY, model: workingModel, busy: [...coolUntil].filter(([, t]) => t > now).map(([m]) => m) }); }
  if (request.method !== 'POST') return json(405, { error: 'Метод не поддерживается' });
  if (!own && !site) return json(403, { error: 'Этот сайт не может обращаться к ассистенту' });

  if (!env.GEMINI_API_KEY) return json(503, { error: 'На сервере не задан GEMINI_API_KEY' });
  const who = ip || request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'anon';
  if (!rateOk(who, env)) return json(429, { error: 'Слишком много сообщений подряд. Подожди минуту.' });

  const raw = await request.text();
  if (!raw || raw.length > LIMITS.body) return json(413, { error: 'Слишком большой запрос' });
  let data;
  try { data = JSON.parse(raw); } catch { return json(400, { error: 'Неверный формат запроса' }); }
  const messages = cleanMessages(data.messages);
  if (!messages.length) return json(400, { error: 'Нет сообщения' });

  const payload = {
    systemInstruction: { parts: [{ text: systemPrompt(data.context && typeof data.context === 'object' ? data.context : {}) }] },
    contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
    generationConfig: { maxOutputTokens: 4096 },
  };
  try {
    const upstream = await openStream(env, payload);
    return new Response(textStream(upstream), {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no', ...H },
    });
  } catch (e) {
    console.error('Gemini:', e.status, e.message);
    // code — по нему приложение показывает понятное сообщение (а не «проверь интернет»)
    const [code, msg] = e.status === 401 || e.status === 403 ? ['key', 'Gemini не принял ключ. Проверь GEMINI_API_KEY в настройках хостинга']
      : e.status === 429 ? ['limit', 'Достигнут лимит запросов Gemini. Попробуй позже.']
      : ['busy', 'Сейчас у ИИ очень много запросов. Попробуй ещё раз через минуту.'];
    return json(e.status === 401 || e.status === 403 ? 502 : 503, { error: msg, code });
  }
}
