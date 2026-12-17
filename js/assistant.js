/* =========================================================
   Lupil mind — ИИ-собеседник от Sen Jurek. Отдельный продукт, в Sen подключён как дополнение.
   Отвечает только искусственный интеллект (Google Gemini) через свой сервер (Sen\server):
   ключ API хранится только на сервере. Готовых шаблонных ответов нет: если ИИ недоступен,
   чат честно об этом сообщает. Пока человек не принял условия (это ИИ, сообщения уходят в Google),
   чат закрыт. При признаках кризиса рядом с ответом показывается карточка с телефонами помощи.
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, A = SJ.art, I = SJ.icon, E = SJ.esc, CFG = window.SJ_CONFIG;
  const BOT = CFG.assistantName, APP = CFG.appName, BRAND = CFG.brandName || 'Sen Jurek';
  const AI = CFG.ai || {};
  /* редакция условий Lupil mind: если их текст меняется, согласие спрашивается заново */
  const AI_TERMS = '2026-12-16';
  SJ.AI_TERMS = AI_TERMS;

  const CRISIS = /(суицид|покончить с собой|покончу|не хочу жить|не хочется жить|убить себя|убью себя|хочу умереть|умереть хочу|лучше бы меня не было|самоповрежд|порезать себя|режу себя|причинить себе вред|нет смысла жить|жить не хочу|өзімді өлтір|өлгім келеді|өмір сүргім келмейді|өзіме қол жұмса|өзіме зиян|өмірдің мәні жоқ|suicid|kill myself|want to die|end my life|don'?t want to live|self[- ]?harm|hurt myself|cut myself|no reason to live)/i;
  /* разделы Sen, которые уместно предложить кнопками под ответом ИИ */
  const TOPICS = [
    { id: 'sleep', re: /(сон|спать|усн|засып|бессонн|не сплю|кошмар|просыпаюсь|ұйқы|ұйықта|sleep|insomnia|nightmare)/i, acts: [['Дыхание 4-7-8', 'breath/478'], ['Звук дождя', 'sounds?play=rain'], ['Медитация перед сном', 'meditation/sleep']] },
    { id: 'anxiety', re: /(тревог|беспоко|волну|страшно|боюсь|паник|нервнича|переживаю|страх|мазасыз|алаңда|қорқа|үрей|уайым|anxi|worr|panic|scared|afraid|nervous)/i, acts: [['Квадратное дыхание', 'breath/box'], ['Заземление 5-4-3-2-1', 'grounding'], ['Медитация «Когда тревожно»', 'meditation/anxiety']] },
    { id: 'study', re: /(экзамен|(?:^|[\s,.!?])ент(?:$|[\s,.!?])|сесси|учеб|учёб|школ|универ|дедлайн|контрольн|диплом|зачёт|зачет|емтихан|оқу|сабақ|мектеп|exam|study|school|universit|deadline)/i, acts: [['Фокус на учёбе', 'meditation/study'], ['Разгрузить голову в блокнот', 'note-edit/new']] },
    { id: 'work', re: /(работ|начальник|коллег|проект|уволь|увол|зарплат|офис|жұмыс|бастық|әріптес|(?:^|\s)work|boss|colleague|job)/i, acts: [['Фокус на работе', 'meditation/work'], ['Заряд продуктивности', 'program-pick']] },
    { id: 'relation', re: /(парень|девушк|муж|жена|расстал|отношени|родител|мама|мамой|папа|папой|подруг|ссор|поругал|развод|брат|сестр)/i, acts: [['Написать в дневник', 'journal-edit/new?q=' + encodeURIComponent('Что я хочу сказать этому человеку?')], ['Аффирмации об отношениях', 'affirm/relations']] },
    { id: 'lonely', re: /(одинок|одиночеств|никому не нужен|никому не нужна|не с кем поговорить|нет друзей|совсем один|совсем одна|жалғыз|lonely|alone)/i, acts: [['Сообщество', 'community'], ['Медитация доброты', 'meditation/kindness']] },
    { id: 'sad', re: /(грустн|грусть|печаль|тоск|плохо|депресс|плачу|плакать|пусто|апати|ничего не хочу|нет настроения|уныни|мұң|жаман|жылап|көңілсіз|sad|depress|cry|empty|down)/i, acts: [['Первая помощь', 'firstaid/depression'], ['Тест о настроении', 'test/phq9']] },
    { id: 'stress', re: /(стресс|напряж|устал|выгор|перегруж|сил нет|нет сил|завал|не успеваю|вымотал|задолбал|шаршад|күйзел|stress|tired|exhaust|burn ?out|overwhelm)/i, acts: [['Отпустить заботы', 'breath/release'], ['Звуки леса', 'sounds?play=forest']] },
    { id: 'anger', re: /(злюсь|злость|бесит|раздража|ненавижу|агресс|в ярости|достал)/i, acts: [['Медленный выдох', 'breath/relax']] },
    { id: 'self', re: /(неуверен|ненавижу себя|никчем|ни на что не способ|я хуже|самооценк|стыдно|я неудачник|я неудачница|не справляюсь)/i, acts: [['Статья: будь добр к себе', 'article/kind'], ['Аффирмации «Будь собой»', 'affirm/self']] },
    { id: 'motivation', re: /(лень|прокрастин|мотивац|не могу начать|откладыва|не хочется ничего делать)/i, acts: [['Сегодняшний челлендж', 'challenges'], ['Перефокусировка', 'breath/refocus']] },
    { id: 'good', re: /(хорошо|отлично|рад|счастлив|получилось|супер|класс|всё норм|все норм)/i, acts: [['Отметить настроение', 'mood'], ['Записать в дневник', 'journal-edit/new?q=' + encodeURIComponent('Что сегодня было хорошего?')]] },
  ];

  // Lupil mind — только с 18 лет (условия Gemini API) и только после согласия с его условиями
  SJ.aiAvailable = () => { const a = SJ.age ? SJ.age() : null; return !!(AI.enabled && a != null && a >= 18); };
  SJ.aiConsented = () => { const st = SJ.state; return !!(st.chatAiConsent && st.chatAiTerms === AI_TERMS); };
  const ready = () => !!(AI.endpoint && /^https?:$/.test(location.protocol) && SJ.aiAvailable() && SJ.aiConsented());
  // модель иногда отвечает с разметкой — показываем простой текст
  const plain = (t) => String(t).replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/^#{1,6}\s*/gm, '').replace(/^\s*[*-]\s+/gm, '• ').replace(/\n{3,}/g, '\n\n').trim();
  const helplines = () => (CFG.helplines[SJ.state.settings.country] || CFG.helplines.KZ).items.slice(0, 3);

  /* Ответ приходит по частям (поток), onChunk получает каждый новый кусок текста. */
  async function askAI(history, onChunk) {
    const msgs = history.filter((m) => (m.role === 'me' || m.role === 'bot') && m.text).slice(-20)
      .map((m) => ({ role: m.role === 'me' ? 'user' : 'model', text: String(m.text).slice(0, 2000) }));
    while (msgs.length && msgs[0].role !== 'user') msgs.shift(); // разговор для модели начинается с пользователя
    const context = { name: SJ.state.profile.name ? SJ.firstName() : '', lang: SJ.lang(), helplines: helplines().map((x) => `${SJ.t(x.title)}: ${x.phone}`) };
    const ctl = new AbortController();
    // сервер сам перебирает модели, если одна перегружена (до ~50 с), — ждём первые слова чуть дольше
    let timer = setTimeout(() => ctl.abort(), Math.max(AI.timeoutMs || 0, 58000));
    let full = '';
    try {
      const r = await fetch(AI.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: msgs, context }), signal: ctl.signal });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw Object.assign(new Error(d.error || 'HTTP ' + r.status), { kind: 'busy' }); }
      if ((r.headers.get('content-type') || '').includes('json')) { // старый сервер отвечает целиком
        const d = await r.json(); if (!d.text) throw Object.assign(new Error(d.error || 'пустой ответ'), { kind: 'busy' });
        full = d.text; onChunk(full); return full;
      }
      const reader = r.body.getReader(), dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const t = dec.decode(value, { stream: true });
        if (t) { full += t; onChunk(t); clearTimeout(timer); timer = setTimeout(() => ctl.abort(), 30000); }
      }
    } catch (e) {
      if (!full) { // оборвалось на середине — оставляем то, что успело прийти
        if (!e.kind) e.kind = ctl.signal.aborted ? 'slow' : navigator.onLine === false ? 'net' : 'busy';
        throw e;
      }
    } finally { clearTimeout(timer); }
    if (!full.trim()) throw Object.assign(new Error('пустой ответ'), { kind: 'busy' });
    return full;
  }

  SJ.bot = {
    /* только ответ ИИ; при ошибке — исключение (никаких подменных ответов) */
    async reply(text, history, onChunk = () => {}) {
      if (!ready()) throw new Error('Lupil mind недоступен');
      const lastBot = [...history].reverse().find((m) => m.role === 'bot');
      const answer = await askAI(history, onChunk);
      const topic = CRISIS.test(text) ? null : TOPICS.find((x) => x.re.test(text));
      const acts = topic && !(lastBot && lastBot.topic === topic.id) ? topic.acts : [];
      return { text: answer, acts, topic: topic ? topic.id : undefined, ai: true };
    },
  };

  /* ---------------- Общие разговоры с сайтом Lupil mind (js/talks.js) ----------------
     Sen показывает один разговор — st.chat (с id st.chatId). При открытии чата подтягивается
     самый свежий разговор (например, начатый на сайте Lupil mind), после ответа — отправляется в Диск. */
  const LT = window.LupilTalks;
  const msgId = (m) => { if (!m.id) m.id = LT.msgKey(m); return m.id; };
  let talkP = null, keepNew = false, adopt = null; // keepNew — человек сам начал новый разговор: не подменять его свежим
  const answering = () => !!(SJ.current && SJ.current.el && SJ.current.el._busy);
  /* разговор из файла записей прежних версий (sync.js) — отправить в общий файл разговоров */
  SJ.talkAdopt = (id, msgs) => {
    const list = (msgs || []).filter((m) => m && (m.role === 'me' || m.role === 'bot') && m.text);
    if (!LT || !list.length) return;
    adopt = { id: id || 'c' + (+list[0].ts || Date.now()).toString(36), created: list[0].ts, updated: list[list.length - 1].ts, src: 'sen', msgs: list.map((m) => Object.assign({}, m, { id: m.id || LT.msgKey(m) })) };
    setTimeout(() => SJ.talkSync(), 0);
  };
  SJ.talkSync = (opts = {}) => {
    if (!LT || !SJ.drive || !SJ.syncOn || !SJ.syncOn() || !/^https?:$/.test(location.protocol)) return Promise.resolve(false);
    if (answering()) return Promise.resolve(false); // идёт ответ — разговор не трогаем, обменяемся сразу после него
    if (talkP) return talkP;
    talkP = (async () => {
      const st = SJ.state;
      if (!st.chatId && st.chat.length) st.chatId = 'c' + (+st.chat[0].ts || Date.now()).toString(36); // история из прежних версий
      st.chat.forEach(msgId);
      const mine = st.chatId && st.chat.length ? [{ id: st.chatId, created: st.chat[0].ts, updated: st.chat[st.chat.length - 1].ts, src: 'sen', msgs: st.chat }] : [];
      const gone = (st.chatGone || []).map((g) => ({ id: g.id, deleted: g.at, msgs: [] }));
      const extra = adopt ? [adopt] : [];
      const all = await LT.sync(SJ.drive, [...mine, ...extra, ...gone]);
      if (extra.length && adopt === extra[0]) adopt = null;
      if (answering()) return false; // пока шёл обмен, человек отправил сообщение — покажем свежее в следующий раз
      const cur = all.find((c) => c.id === st.chatId && !c.deleted), fresh = LT.latest(all);
      let show = cur;
      if (opts.open && fresh && (!cur || fresh.updated > cur.updated)) show = fresh; // на сайте разговор свежее — продолжаем его
      const before = JSON.stringify([st.chatId, st.chat.map((m) => m.id)]);
      if (show) { st.chatId = show.id; st.chat = show.msgs.map((m) => Object.assign({}, m)); }
      else if (st.chatId && !cur) { st.chatId = ''; st.chat = []; } // разговор удалили на сайте
      if (gone.length) st.chatGone = [];
      const changed = before !== JSON.stringify([st.chatId, st.chat.map((m) => m.id)]);
      if (changed || gone.length) SJ.save(true, true); // разговоры не в файле записей — общий обмен тут не нужен
      return changed;
    })().catch((e) => { console.warn('[Lupil mind] разговоры:', e.message); return false; }).finally(() => { talkP = null; });
    return talkP;
  };

  /* ---------------- Экран чата ---------------- */
  const SUG = ['Я чувствую стресс', 'Я беспокоюсь о…', 'Мне не спится', 'Мне одиноко', 'Мне грустно', 'Хочу просто поговорить'];
  /* карточка помощи — часть приложения, а не ответ ИИ */
  const helpCard = () => `<div class="help-card" role="note"><b>${I('phone', 'sm')} Если тебе сейчас очень тяжело</b>
    <p class="small mt8">Поговори с живым человеком прямо сейчас:</p>
    <ul class="small">${helplines().map((x) => `<li>${E(SJ.t(x.title))}: <a href="tel:${E(String(x.phone).replace(/[^\d+]/g, ''))}" translate="no">${E(x.phone)}</a></li>`).join('')}${helplines().some((x) => String(x.phone).trim() === '112') ? '' : '<li>Экстренные службы: <a href="tel:112" translate="no">112</a></li>'}</ul>
    <div class="acts"><button class="chip sel" data-go="helplines">Телефоны доверия</button><button class="chip" data-act="friend">Написать близкому</button></div></div>`;
  const msgHTML = (m) => m.role === 'me' ? `<div class="msg me" translate="no">${E(m.text)}</div>${m.crisis ? helpCard() : ''}`
    : `<div class="msg bot" data-ai-generated="true"><span translate="no">${E(m.text)}</span><div class="msg-note ai">Ответ создан ИИ</div>${m.acts && m.acts.length ? `<div class="acts">${m.acts.map((a) => `<button class="chip" data-go="${E(a[1])}">${E(a[0])}</button>`).join('')}</div>` : ''}</div>`;
  function logHTML() {
    const ch = SJ.state.chat; let out = '', last = '';
    ch.forEach((m) => { const k = SJ.dayKey(m.ts); if (k !== last) { out += `<div class="chat-day">${SJ.relDay(m.ts)}</div>`; last = k; } out += msgHTML(m); });
    return out;
  }
  const emptyHTML = () => `<div class="chat-empty">${A.lupil(88)}<p class="muted mt12">Напиши, что у тебя на душе. ${E(BOT)} выслушает и поможет разобраться.</p></div>`;
  const head = (right = '') => `<div class="chat-head" style="position:relative;z-index:2"><button class="icon-btn" data-back>${I('x')}</button><span class="chat-ava">${A.lupil(34)}</span><span class="grow chat-title"><b class="h4" translate="no">${E(BOT)}</b><span class="xs faint bold">ИИ-собеседник · Google Gemini</span></span>${right}</div>`;

  /* что мешает открыть чат: условия не приняты, нет года рождения, младше 18, ИИ выключен */
  const gate = () => (!AI.enabled || !AI.endpoint ? 'off' : SJ.age() == null ? 'age' : SJ.age() < 18 ? 'minor' : !SJ.aiConsented() ? 'consent' : '');
  function gateHTML(g) {
    const top = `<div class="gate-logo">${A.lupil(g === 'consent' ? 80 : 104)}<b class="h2 mt12" translate="no">${E(BOT)}</b><span class="small muted bold">ИИ-собеседник от ${E(BRAND)}</span></div>`;
    if (g === 'consent') {
      const li = (ic, t) => `<li>${I(ic, 'sm')}<span>${t}</span></li>`;
      return `${top}<h1 class="h2 mt24">Прежде чем начать</h1>
        <ul class="gate-list mt16">
          ${li('sparkles', `${E(BOT)} — искусственный интеллект, а не человек. Все ответы создаёт модель Google Gemini; они могут быть неточными.`)}
          ${li('globe', `Чтобы ответить, ${E(APP)} передаёт в Google текст твоих сообщений, имя и язык. Серверы Google находятся за пределами Казахстана.`)}
          ${li('shield-check', 'Не пиши в чат ИИН, адрес, номера документов и карт, пароли.')}
          ${li('heart-pulse', `${E(BOT)} не заменяет психолога, психотерапевта или врача. В кризисной ситуации звони 112 или на телефоны доверия.`)}
        </ul>
        <p class="xs muted mt12">Согласие можно отозвать в «Профиль» → «Аккаунт» → «Согласия».</p>
        <p class="xs mt8"><a href="#/legal/terms" data-act="doc" data-doc="terms">Правила</a> · <a href="#/legal/privacy" data-act="doc" data-doc="privacy">Политика конфиденциальности</a></p>
        <div class="col mt20"><button class="btn btn-dark" data-act="accept">Принимаю — начать разговор</button><button class="btn btn-ghost" data-act="decline">Не принимаю</button></div>`;
    }
    if (g === 'age') return `${top}<h1 class="h2 mt24">Сколько тебе лет?</h1><p class="muted mt8">${E(BOT)} доступен с 18 лет. Укажи год рождения, чтобы продолжить.</p>
        <div class="col mt20"><button class="btn btn-dark" data-go="edit-birth">Указать год рождения</button><button class="btn btn-ghost" data-back>Назад</button></div>`;
    if (g === 'minor') return `${top}<h1 class="h2 mt24">${E(BOT)} доступен с 18 лет</h1><p class="muted mt8">Остальные разделы ${E(APP)} открыты для тебя: дыхание, дневник, медитации и звуки. Если тебе тяжело, поговори с взрослым, которому доверяешь, или позвони на линию доверия.</p>
        <div class="col mt20"><button class="btn btn-dark" data-go="helplines">Телефоны доверия</button><button class="btn btn-ghost" data-back>Назад</button></div>`;
    return `${top}<h1 class="h2 mt24">${E(BOT)} временно недоступен</h1><p class="muted mt8">Попробуй открыть чат позже.</p><div class="col mt20"><button class="btn btn-ghost" data-back>Назад</button></div>`;
  }

  SJ.route('chat', {
    cls: 'chat-screen flush',
    render: () => {
      const g = gate();
      if (g) return `<div class="glow soft"></div>${head()}<div class="chat-gate">${gateHTML(g)}</div>`;
      const st = SJ.state;
      // ответы из прежней версии чата, созданные не ИИ, больше не показываем
      if (st.chat.some((m) => m.role === 'bot' && !m.ai)) { st.chat = st.chat.filter((m) => m.role !== 'bot' || m.ai); SJ.save(true, true); }
      return `<div class="glow soft"></div>${head(`<button class="icon-btn" data-act="reset" aria-label="Новый разговор">${I('square-pen')}</button>`)}
      <div class="chat-log" id="log" style="position:relative;z-index:1">${st.chat.length ? logHTML() : emptyHTML()}</div>
      <div class="chat-input" style="position:relative;z-index:2"><div class="suggests">${SUG.map((s) => `<button class="chip" data-act="sug" data-t="${E(s)}">${E(s)}</button>`).join('')}</div>
      <form class="input-pill" id="cf"><input id="ci" placeholder="Начни печатать…" autocomplete="off" maxlength="1000"><button class="icon-btn dark" style="width:40px;height:40px" aria-label="Отправить">${I('send-horizontal', 'sm')}</button></form></div>`;
    },
    mount(el) {
      el.style.display = 'flex'; el.style.flexDirection = 'column';
      const f = el.querySelector('#cf'); if (!f) return;
      const log = el.querySelector('#log'); log.scrollTop = log.scrollHeight;
      f.addEventListener('submit', (e) => { e.preventDefault(); send(el); });
      const open = !keepNew; keepNew = false;
      SJ.talkSync({ open }).then((changed) => { if (changed && SJ.current && SJ.current.el === el && !el._busy && !el.querySelector('#ci').value) SJ.refresh(); });
    },
    actions: {
      accept: () => {
        const st = SJ.state, now = new Date().toISOString();
        st.chatAiConsent = now; st.chatAiTerms = AI_TERMS; st.chatAiDeclined = false;
        if (st.client && st.client.consents) st.client.consents.ai = now;
        SJ.save(); SJ.refresh();
      },
      decline: () => { SJ.state.chatAiDeclined = new Date().toISOString(); SJ.save(); SJ.back(); setTimeout(() => SJ.toast(`Чат ${BOT} закрыт. Открыть его можно в любой момент, приняв условия.`, 3200), 300); },
      doc: (t, e) => { e.preventDefault(); SJ.showLegal(t.dataset.doc); },
      sug: (t) => { const el = SJ.current.el, i = el.querySelector('#ci'), v = SJ.t(t.dataset.t); if (v.endsWith('…')) { i.value = v.slice(0, -1) + ' '; i.focus(); } else { i.value = v; send(el); } },
      friend: () => SJ.share('Привет! Мне сейчас очень тяжело. Можешь побыть со мной на связи?', 'Сообщение близкому'),
      retry: (t) => { t.closest('.chat-err').remove(); send(SJ.current.el, true); },
      reset: () => {
        const has = SJ.state.chat.length > 0;
        SJ.dialog(`<h2 class="h3" style="color:#fff">Начни новую главу</h2><p class="small mt8" style="opacity:.8">${has ? `Этот разговор сохранится в истории — её можно открыть на сайте ${E(BOT)}.` : 'Начни разговор с чистого листа.'}</p>
          <button class="btn btn-brand md mt20" data-act="go">Новый разговор</button>
          ${has ? '<button class="btn btn-ghost md mt8" style="color:#fff" data-act="del">Удалить этот разговор</button>' : ''}
          ${CFG.lupilUrl ? `<button class="btn btn-ghost md mt8" style="color:#fff" data-act="site">Все разговоры в ${E(BOT)}</button>` : ''}
          <button class="btn btn-ghost md mt8" style="color:#fff;opacity:.7" data-act="close">Не сейчас</button>`,
        {
          go: (t, e, close) => { close(); const st = SJ.state; st.chatId = ''; st.chat = []; keepNew = true; SJ.save(); SJ.refresh(); },
          del: (t, e, close) => {
            close(); const st = SJ.state;
            if (st.chatId) st.chatGone = [...(st.chatGone || []), { id: st.chatId, at: Date.now() }];
            st.chatId = ''; st.chat = []; keepNew = true; SJ.save(); SJ.refresh(); SJ.talkSync(); SJ.toast('Разговор удалён');
          },
          site: (t, e, close) => { close(); window.open(CFG.lupilUrl, '_blank', 'noopener'); },
        }, { dark: true });
      },
    },
  });
  /* Ответ «печатается»: текст появляется плавно, успевая за потоком, с мигающим курсором. */
  function typer(log) {
    let target = '', shown = 0, node = null, timer = 0, done = null, ending = false;
    const tick = () => {
      timer = 0;
      if (!node) {
        const wait = log.querySelector('#typing'); if (wait) wait.remove();
        log.insertAdjacentHTML('beforeend', '<div class="msg bot typing-out"><span class="tx" translate="no"></span></div>');
        node = log.lastElementChild;
      }
      shown = Math.min(target.length, shown + Math.max(1, Math.ceil((target.length - shown) / 14)));
      node.firstChild.textContent = plain(target.slice(0, shown));
      log.scrollTop = log.scrollHeight;
      if (shown < target.length) timer = setTimeout(tick, 16);
      else if (ending && done) done();
    };
    return {
      push(t) { target += t; if (!timer) timer = setTimeout(tick, 0); },
      end() { ending = true; return new Promise((res) => { done = res; if (node && shown >= target.length) res(); else if (!timer) timer = setTimeout(tick, 0); }); },
      finish(m) { if (node) node.outerHTML = msgHTML(m); else log.insertAdjacentHTML('beforeend', msgHTML(m)); },
      drop() { clearTimeout(timer); timer = 0; if (node) node.remove(); const w = log.querySelector('#typing'); if (w) w.remove(); },
    };
  }

  /* again — повторить ответ на последнее сообщение (после ошибки), не отправляя его заново */
  async function send(el, again) {
    const st = SJ.state, log = el.querySelector('#log'), i = el.querySelector('#ci');
    if (el._busy) return;
    let text;
    if (again) { const last = [...st.chat].reverse().find((m) => m.role === 'me'); if (!last) return; text = last.text; }
    else {
      text = i.value.trim(); if (!text) return;
      i.value = '';
      const me = { id: SJ.uid(), role: 'me', text, ts: Date.now() }; if (CRISIS.test(text)) me.crisis = true;
      if (!st.chatId) st.chatId = 'c' + SJ.uid();
      if (!st.chat.length) log.innerHTML = '';
      st.chat.push(me); SJ.markActive(); SJ.save();
      log.insertAdjacentHTML('beforeend', msgHTML(me));
    }
    el._busy = true;
    log.insertAdjacentHTML('beforeend', `<div class="typing" id="typing" role="status"><span class="dots"><i></i><i></i><i></i></span><span class="lbl" translate="no">${E(BOT)}</span></div>`);
    log.scrollTop = log.scrollHeight;
    const ty = typer(log);
    // ответа долго нет (ИИ перегружен и сервер пробует другую модель) — честно говорим, что ждём
    const slowT = setTimeout(() => { const w = log.querySelector('#typing'); if (w && !w.querySelector('.slow')) w.insertAdjacentHTML('beforeend', `<span class="slow">${E(SJ.t('думает дольше обычного…'))}</span>`); }, 9000);
    let res = null, err = null;
    try { res = await SJ.bot.reply(text, st.chat, (chunk) => { clearTimeout(slowT); ty.push(chunk); }); } catch (e) { err = e; console.warn('[Lupil mind]', e.message); }
    clearTimeout(slowT);
    if (!res) {
      ty.drop();
      const why = err && err.kind === 'net' ? 'Нет связи с интернетом. Проверь подключение и попробуй ещё раз.'
        : err && err.kind === 'slow' ? `${BOT} отвечал слишком долго. Попробуй ещё раз.`
          : `${BOT} сейчас перегружен. Слишком много запросов — попробуй ещё раз через минуту.`;
      log.insertAdjacentHTML('beforeend', `<div class="chat-err" role="alert">${I('cloud-off', 'sm')}<span class="grow small">${E(why)}</span><button class="link bold small" data-act="retry">Повторить</button></div>`);
      log.scrollTop = log.scrollHeight; el._busy = false;
      return;
    }
    await ty.end();
    const m = { id: SJ.uid(), role: 'bot', ts: Date.now(), ...res, text: plain(res.text) };
    st.chat.push(m); st.chat = st.chat.slice(-300); SJ.save();
    ty.finish(m); log.scrollTop = log.scrollHeight; el._busy = false;
    SJ.talkSync(); // разговор виден и на сайте Lupil mind
  }
})();
