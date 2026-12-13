/* =========================================================
   Sen Jurek — чат-ассистент поддержки
   Отвечает с помощью Google Gemini через свой сервер (папка sen-jurek-server):
   ключ API хранится только на сервере, в приложение он не попадает.
   Кризисные сообщения всегда получают мгновенный ответ с телефонами доверия.
   Без связи с сервером ассистент отвечает по встроенным сценариям.
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, C = SJ.C, A = SJ.art, I = SJ.icon, E = SJ.esc, CFG = window.SJ_CONFIG;
  const BOT = CFG.assistantName, APP = CFG.appName;

  const INTENTS = [
    { id: 'crisis', re: /(суицид|покончить с собой|покончу|не хочу жить|не хочется жить|убить себя|убью себя|хочу умереть|умереть хочу|лучше бы меня не было|самоповрежд|порезать себя|режу себя|причинить себе вред|нет смысла жить|жить не хочу|өзімді өлтір|өлгім келеді|өмір сүргім келмейді|өзіме қол жұмса|өзіме зиян|өмірдің мәні жоқ|suicid|kill myself|want to die|end my life|don'?t want to live|self[- ]?harm|hurt myself|cut myself|no reason to live)/i },
    { id: 'thanks', re: /(спасибо|благодарю|рахмет|рахмат|спс|thank|thx)/i, r: ['Пожалуйста! Я рад быть рядом. Возвращайся, когда захочется поговорить 🌿', 'Всегда пожалуйста. Береги себя — и не забывай, что ты делаешь больше, чем тебе кажется.'] },
    { id: 'sleep', re: /(сон|спать|усн|засып|бессонн|не сплю|кошмар|просыпаюсь|ұйқы|ұйықта|sleep|insomnia|nightmare)/i, r: ['Когда сон не идёт, голова часто продолжает «работать». Что обычно крутится в мыслях перед сном?', 'Плохой сон выматывает — неудивительно, что тебе непросто. Как долго это продолжается?'], f: ['Попробуй сегодня: за час до сна убрать телефон, а мысли выписать в блокнот. Помогает «закрыть» день. А ещё есть дыхание 4-7-8 — оно хорошо подходит для вечера.'], acts: [['Дыхание 4-7-8', 'breath/478'], ['Звук дождя', 'sounds?play=rain'], ['Медитация перед сном', 'meditation/sleep']] },
    { id: 'anxiety', re: /(тревог|беспоко|волну|страшно|боюсь|паник|нервнича|переживаю|страх|мазасыз|алаңда|қорқа|үрей|уайым|anxi|worr|panic|scared|afraid|nervous)/i, r: ['Похоже, тебя что-то сильно тревожит, и это действительно может выматывать. Хочешь рассказать, что именно вызывает беспокойство?', 'Тревога — неприятное чувство, но ты не один с ним. Что из того, что тебя беспокоит, сейчас кажется самым тяжёлым?'], f: ['Иногда помогает разделить тревогу на две части: что я могу контролировать и что нет. Что из твоей ситуации зависит от тебя хотя бы немного?', 'Давай попробуем замедлиться. Сделай вдох на 4 счёта и выдох на 6 — пару раз. Если хочешь, могу предложить короткое упражнение.'], acts: [['Квадратное дыхание', 'breath/box'], ['Заземление 5-4-3-2-1', 'grounding'], ['Медитация «Когда тревожно»', 'meditation/anxiety']] },
    { id: 'study', re: /(экзамен|(?:^|[\s,.!?])ент(?:$|[\s,.!?])|сесси|учеб|учёб|школ|универ|дедлайн|контрольн|диплом|зачёт|зачет|емтихан|оқу|сабақ|мектеп|exam|study|school|universit|deadline)/i, r: ['Учёба и экзамены могут давить очень сильно, особенно когда сроки близко. Что сейчас ощущается самым трудным — объём, время или страх результата?', 'Похоже, у тебя сейчас много на уме. Подготовка к экзаменам и дедлайны правда вызывают тревогу. Как ты сейчас распределяешь время?'], f: ['Попробуй разбить всё на маленькие шаги: одна тема — один отрезок времени, потом перерыв. Небольшие цели на день помогают чувствовать прогресс. И не забывай об отдыхе — он тоже часть подготовки.', 'Если поддержка нужна, подумай, кому можно написать: другу, однокурснику или преподавателю. Как думаешь, что помогло бы тебе почувствовать себя увереннее?'], acts: [['Фокус на учёбе', 'meditation/study'], ['Разгрузить голову в блокнот', 'note-edit/new']] },
    { id: 'work', re: /(работ|начальник|коллег|проект|уволь|увол|зарплат|офис|жұмыс|бастық|әріптес|(?:^|\s)work|boss|colleague|job)/i, r: ['Работа может забирать очень много сил. Что в ней сейчас даётся тяжелее всего?', 'Звучит так, будто на работе сейчас непросто. Это больше про нагрузку или про отношения с людьми?'], f: ['Попробуй выделить одно главное дело на завтра и честный перерыв в середине дня. И отметь, что ты уже сделал, — мы часто этого не замечаем.'], acts: [['Фокус на работе', 'meditation/work'], ['Заряд продуктивности', 'program-pick']] },
    { id: 'relation', re: /(парень|девушк|муж|жена|расстал|отношени|родител|мама|мамой|папа|папой|подруг|ссор|поругал|развод|брат|сестр)/i, r: ['Отношения с близкими сильно влияют на то, как мы себя чувствуем. Расскажешь, что произошло?', 'Похоже, ситуация с близким человеком тебя задела. Что ты чувствуешь, когда думаешь об этом?'], f: ['Иногда помогает сначала разобраться в своих чувствах, а уже потом говорить с человеком. Хочешь попробовать записать, что ты хотел бы ему сказать? Это можно сделать в дневнике — никто, кроме тебя, не увидит.'], acts: [['Написать в дневник', 'journal-edit/new?q=' + encodeURIComponent('Что я хочу сказать этому человеку?')], ['Аффирмации об отношениях', 'affirm/relations']] },
    { id: 'lonely', re: /(одинок|одиночеств|никому не нужен|никому не нужна|не с кем поговорить|нет друзей|совсем один|совсем одна|жалғыз|lonely|alone)/i, r: ['Одиночество бывает очень тяжёлым. Спасибо, что написал об этом — я здесь и слушаю. Давно ты так себя чувствуешь?', 'Мне жаль, что тебе одиноко. Это чувство знакомо многим, хотя в моменте кажется, что только тебе. Что обычно помогает тебе почувствовать связь с людьми?'], f: ['Иногда маленький шаг — написать одному человеку, даже просто «привет» — уже меняет день. Есть ли кто-то, с кем ты давно не общался? А ещё можно заглянуть в сообщество — там каждый день новый вопрос.'], acts: [['Сообщество', 'community'], ['Медитация доброты', 'meditation/kindness']] },
    { id: 'sad', re: /(грустн|грусть|печаль|тоск|плохо|депресс|плачу|плакать|пусто|апати|ничего не хочу|нет настроения|уныни|мұң|жаман|жылап|көңілсіз|sad|depress|cry|empty|down)/i, r: ['Мне жаль, что тебе сейчас грустно. Хочешь рассказать, что случилось? Или просто побыть с этим чувством — тоже можно.', 'Похоже, тебе сейчас тяжело. Спасибо, что поделился. Что сильнее всего давит на тебя сегодня?'], f: ['Когда грустно, хорошо помогают простые вещи: тёплый напиток, короткая прогулка, сообщение близкому. Что из этого кажется тебе посильным сейчас?', 'Если такое состояние длится больше двух недель, стоит обратиться к специалисту — это нормально и важно. А пока можно пройти короткий тест о настроении, чтобы лучше понять себя.'], acts: [['Первая помощь', 'firstaid/depression'], ['Тест о настроении', 'test/phq9']] },
    { id: 'stress', re: /(стресс|напряж|устал|выгор|перегруж|сил нет|нет сил|завал|не успеваю|вымотал|задолбал|шаршад|күйзел|stress|tired|exhaust|burn ?out|overwhelm)/i, r: ['Стресс может быть довольно изматывающим. Хотелось бы понять, что вызывает у тебя это чувство? Иногда полезно выделить конкретные факторы стресса, чтобы лучше с ними справляться.', 'Похоже, ты очень устал. Это нормально — у любого человека есть предел. Что сейчас забирает больше всего сил?'], f: ['Давай сделаем маленькую паузу. Попробуй упражнение «Отпустить заботы» — это пара минут. А потом можно выписать все дела и выбрать одно, самое важное.', 'Ты не обязан справляться со всем сразу. Что из списка дел можно отложить или попросить кого-то помочь?'], acts: [['Отпустить заботы', 'breath/release'], ['Звуки леса', 'sounds?play=forest']] },
    { id: 'anger', re: /(злюсь|злость|бесит|раздража|ненавижу|агресс|в ярости|достал)/i, r: ['Злость — нормальная эмоция, она часто подсказывает, что нарушены наши границы. Что тебя так задело?', 'Похоже, ты очень раздражён. Расскажи, что произошло?'], f: ['Когда злость сильная, помогает сначала дать телу разрядку: быстрая прогулка, сжать и разжать кулаки, медленный выдох. А потом уже решать, что делать с ситуацией.'], acts: [['Медленный выдох', 'breath/relax']] },
    { id: 'self', re: /(неуверен|ненавижу себя|никчем|ни на что не способ|я хуже|самооценк|стыдно|я неудачник|я неудачница|не справляюсь)/i, r: ['Звучит так, будто ты сейчас очень строг к себе. Что бы ты сказал другу, если бы он говорил о себе так же?', 'Мне жаль, что ты так себя чувствуешь. Наш внутренний критик бывает громким, но он не всегда прав. Что заставило тебя так подумать?'], f: ['Попробуй вспомнить три вещи, которые у тебя получились за последнее время — даже маленькие. Они тоже считаются.'], acts: [['Статья: будь добр к себе', 'article/kind'], ['Аффирмации «Будь собой»', 'affirm/self']] },
    { id: 'motivation', re: /(лень|прокрастин|мотивац|не могу начать|откладыва|не хочется ничего делать)/i, r: ['Знакомо — бывает очень трудно начать. Как думаешь, это больше от усталости или от того, что задача кажется огромной?'], f: ['Попробуй правило двух минут: начни делать задачу всего две минуты. Чаще всего после старта становится легче. Какое самое маленькое действие ты мог бы сделать прямо сейчас?'], acts: [['Сегодняшний челлендж', 'challenges'], ['Перефокусировка', 'breath/refocus']] },
    { id: 'good', re: /(хорошо|отлично|рад|счастлив|получилось|супер|класс|всё норм|все норм)/i, r: ['Как здорово это слышать! Что сделало твой день хорошим?', 'Рад за тебя! Хорошие моменты стоит замечать — хочешь записать это в дневник, чтобы потом перечитать?'], f: ['Отличная идея — отметить настроение. Так ты со временем увидишь, что делает тебя счастливее.'], acts: [['Отметить настроение', 'mood'], ['Записать в дневник', 'journal-edit/new?q=' + encodeURIComponent('Что сегодня было хорошего?')]] },
    { id: 'greet', re: /^(привет|здравств|салам|сәлем|сәлеметсіз|хай|хей|добр(ое|ый)|hi|hello|hey)/i, r: ['Привет! Я рад тебя видеть. Как ты сегодня?', 'Привет! 🌱 Расскажи, как проходит твой день?'] },
  ];
  const DEFAULTS = [
    'Понимаю. Расскажи чуть подробнее — что ты чувствуешь, когда думаешь об этом?',
    'Спасибо, что делишься. Как это влияет на тебя сейчас?',
    'Я тебя слушаю. Что для тебя в этой ситуации самое важное?',
    'Похоже, это много значит для тебя. Как ты обычно справляешься в такие моменты?',
    'Звучит непросто. Что могло бы помочь тебе почувствовать себя хоть немного лучше?',
  ];
  const used = new Set();
  const pick = (arr) => { const free = arr.filter((x) => !used.has(x)); const v = SJ.rand(free.length ? free : arr); used.add(v); return v; };

  /* ---------- ответ ИИ через свой сервер ---------- */
  const AI = CFG.ai || {};
  // ИИ-ассистент — только для пользователей от 18 лет (условия Gemini API) и после отдельного согласия
  SJ.aiAvailable = () => { const a = SJ.age ? SJ.age() : null; return !!(AI.enabled && a != null && a >= 18); };
  const aiOn = () => !!(AI.endpoint && /^https?:$/.test(location.protocol) && SJ.aiAvailable() && SJ.state.chatAiConsent);
  // модель иногда отвечает с разметкой — показываем простой текст
  const plain = (t) => String(t).replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/^#{1,6}\s*/gm, '').replace(/^\s*[*-]\s+/gm, '• ').replace(/\n{3,}/g, '\n\n').trim();
  /* Ответ приходит по частям (поток), onChunk получает каждый новый кусок текста. */
  async function askAI(history, onChunk) {
    const msgs = history.filter((m) => (m.role === 'me' || m.role === 'bot') && m.text).slice(-20)
      .map((m) => ({ role: m.role === 'me' ? 'user' : 'model', text: String(m.text).slice(0, 2000) }));
    while (msgs.length && msgs[0].role !== 'user') msgs.shift(); // разговор для модели начинается с пользователя
    const h = CFG.helplines[SJ.state.settings.country] || CFG.helplines.KZ;
    const context = { name: SJ.state.profile.name ? SJ.firstName() : '', lang: SJ.lang(), helplines: h.items.slice(0, 3).map((x) => `${SJ.t(x.title)}: ${x.phone}`) };
    const ctl = new AbortController();
    let timer = setTimeout(() => ctl.abort(), AI.timeoutMs || 40000); // ждём первые слова
    let full = '';
    try {
      const r = await fetch(AI.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: msgs, context }), signal: ctl.signal });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || 'HTTP ' + r.status); }
      if ((r.headers.get('content-type') || '').includes('json')) { // старый сервер отвечает целиком
        const d = await r.json(); if (!d.text) throw new Error(d.error || 'пустой ответ');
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
      if (!full) throw e; // оборвалось на середине — оставляем то, что успело прийти
    } finally { clearTimeout(timer); }
    if (!full.trim()) throw new Error('пустой ответ');
    return full;
  }

  SJ.bot = {
    greeting: () => (SJ.state.profile.name ? SJ.t(`Привет, ${SJ.firstName()}! 🌱 Я здесь для тебя. Чем могу помочь?`) : SJ.t('Привет! 🌱 Я здесь для тебя. Чем могу помочь?')),
    async reply(text, history, onChunk = () => {}) {
      const lastBot = [...history].reverse().find((m) => m.role === 'bot');
      const it = INTENTS.find((x) => x.re.test(text));
      if (it && it.id === 'crisis') {
        const h = CFG.helplines[SJ.state.settings.country] || CFG.helplines.KG;
        const phones = h.items.slice(0, 3).map((x) => `• ${SJ.t(x.title)}: ${x.phone}`).join('\n');
        return { text: [SJ.t('Мне очень жаль, что тебе сейчас так больно. Спасибо, что сказал об этом — это важно, и ты не один.'), SJ.t('Пожалуйста, поговори с живым человеком прямо сейчас:') + '\n' + phones, SJ.t('Если есть непосредственная опасность — звони 112. Можно также написать близкому и попросить побыть рядом.'), SJ.t('Я здесь и могу продолжать говорить с тобой. Ты сейчас в безопасности?')].join('\n\n'), acts: [['Телефоны доверия', 'helplines'], ['Написать близкому', '#msg'], ['Первая помощь', 'firstaid/crisis']], crisis: true };
      }
      if (aiOn()) {
        try {
          const answer = await askAI(history, onChunk);
          // кнопки с практиками — если тема понятна и их не показывали только что
          const acts = it && it.acts && !(lastBot && lastBot.intent === it.id) ? it.acts : [];
          return { text: answer, acts, intent: it ? it.id : undefined, ai: true };
        } catch (e) {
          console.warn('[Sen] ИИ недоступен, отвечаю по сценарию:', e.message);
          const r = this.scripted(text, it, lastBot); r.offline = true; return r;
        }
      }
      return this.scripted(text, it, lastBot);
    },
    scripted(text, it, lastBot) {
      if (it) {
        const deeper = lastBot && lastBot.intent === it.id && it.f;
        return { text: SJ.t(deeper ? pick(it.f) : pick(it.r)), acts: deeper || !it.f ? it.acts || [] : [], intent: it.id };
      }
      if (lastBot && lastBot.intent && lastBot.intent !== 'greet') {
        const prev = INTENTS.find((x) => x.id === lastBot.intent);
        if (prev && prev.f && !lastBot.deep) return { text: SJ.t(pick(prev.f)), acts: prev.acts || [], intent: prev.id, deep: true };
      }
      return { text: SJ.t(pick(DEFAULTS)), acts: [] };
    },
  };

  /* ---------------- Экран чата ---------------- */
  const SUG = ['Я чувствую стресс', 'Я беспокоюсь о…', 'Мне не спится', 'Мне одиноко', 'Мне грустно', 'Хочу просто поговорить'];
  const msgHTML = (m) => m.role === 'me' ? `<div class="msg me" translate="no">${E(m.text)}</div>`
    : `<div class="msg bot" ${m.ai ? 'data-ai-generated="true"' : ''}><span translate="no">${E(m.text)}</span>${m.ai ? '<div class="msg-note ai">Ответ создан ИИ</div>' : ''}${m.offline ? '<div class="msg-note">Нет связи с ИИ — ответ по сценарию</div>' : ''}${m.acts && m.acts.length ? `<div class="acts">${m.acts.map((a) => (a[1] === '#msg' ? `<button class="chip" data-act="friend">${E(a[0])}</button>` : `<button class="chip ${m.crisis ? 'sel' : ''}" data-go="${E(a[1])}">${E(a[0])}</button>`)).join('')}</div>` : ''}</div>`;
  function logHTML() {
    const ch = SJ.state.chat; let out = '', last = '';
    ch.forEach((m) => { const k = SJ.dayKey(m.ts); if (k !== last) { out += `<div class="chat-day">${SJ.relDay(m.ts)}</div>`; last = k; } out += msgHTML(m); });
    return out;
  }
  SJ.route('chat', {
    cls: 'chat-screen flush',
    render: () => `<div class="glow soft"></div><div class="chat-head" style="position:relative;z-index:2"><button class="icon-btn" data-back>${I('x')}</button><b class="h4 grow">${E(BOT)}</b><button class="icon-btn" data-act="reset" aria-label="Новый разговор">${I('square-pen')}</button></div>
      <div class="chat-log" id="log" style="position:relative;z-index:1">${logHTML()}</div>
      <div class="chat-input" style="position:relative;z-index:2"><div class="suggests">${SUG.map((s) => `<button class="chip" data-act="sug" data-t="${E(s)}">${E(s)}</button>`).join('')}</div>
      <form class="input-pill" id="cf"><input id="ci" placeholder="Начни печатать…" autocomplete="off" maxlength="1000"><button class="icon-btn dark" style="width:40px;height:40px" aria-label="Отправить">${I('send-horizontal', 'sm')}</button></form></div>`,
    mount(el) {
      el.style.display = 'flex'; el.style.flexDirection = 'column';
      const st = SJ.state;
      if (!st.chat.length) { st.chat.push({ role: 'bot', text: SJ.bot.greeting(), ts: Date.now() }); SJ.save(); el.querySelector('#log').innerHTML = logHTML(); }
      const log = el.querySelector('#log'); log.scrollTop = log.scrollHeight;
      el.querySelector('#cf').addEventListener('submit', (e) => { e.preventDefault(); send(el); });
      const ai = SJ.aiAvailable(), need = ai ? !st.chatAiConsent && !st.chatAiDeclined : !st.chatAccepted;
      if (AI.enabled && SJ.age() == null && !st.chatAccepted) {
        SJ.dialog(`<div style="display:grid;place-items:center">${A.chatBubbles(110)}</div><h2 class="h2 mt16">Сколько тебе лет?</h2>
          <p class="small muted mt12">Ассистент на основе искусственного интеллекта доступен с 18 лет. Укажи год рождения — или общайся с ${E(BOT)} в режиме готовых сценариев поддержки.</p>
          <button class="btn btn-dark mt16" data-act="year">Указать год рождения</button><button class="btn btn-ghost mt8" data-act="no">Без ИИ — ответы по сценариям</button>`,
          { year: (t, e, close) => { close(); SJ.go('edit-birth'); }, no: (t, e, close) => { st.chatAccepted = true; SJ.save(); close(); } }, { dismiss: false });
      } else if (need) {
        const pol = `<p class="xs mt12"><a href="#/legal/privacy" data-act="pol">Политика конфиденциальности</a></p>`;
        if (ai) {
          SJ.dialog(`<div style="display:grid;place-items:center">${A.chatBubbles(110)}</div><h2 class="h2 mt16">Прежде чем начать разговор</h2>
            <p class="small muted mt12">${E(BOT)} — ассистент поддержки на основе искусственного интеллекта (Google Gemini). Это программа, а не человек: она может ошибаться и не заменяет психолога, психотерапевта или врача.</p>
            <p class="small muted mt8">Чтобы ответить, приложение передаёт текст твоих сообщений, имя и язык в Google — на серверы за пределами Казахстана. Не пиши в чат ИИН, адрес, номера документов и карт, пароли.</p>
            <p class="small muted mt8">В кризисной ситуации звони 112 или на телефоны доверия.</p>${pol}
            <button class="btn btn-dark mt16" data-act="ok">Согласен(на), включить ИИ</button><button class="btn btn-ghost mt8" data-act="no">Без ИИ — ответы по сценариям</button>`,
            {
              ok: (t, e, close) => { const now = new Date().toISOString(); st.chatAiConsent = now; st.chatAccepted = true; st.chatAiDeclined = false; if (st.client && st.client.consents) st.client.consents.ai = now; SJ.save(); close(); },
              no: (t, e, close) => { st.chatAiDeclined = true; st.chatAccepted = true; SJ.save(); close(); },
              pol: (t, e, close) => { close(); SJ.showLegal('privacy'); },
            }, { dismiss: false });
        } else {
          const minor = SJ.isMinor && SJ.isMinor();
          SJ.dialog(`<div style="display:grid;place-items:center">${A.chatBubbles(110)}</div><h2 class="h2 mt16">Прежде чем начать разговор</h2>
            <p class="small muted mt12">${E(BOT)} — ассистент поддержки, который отвечает по заранее подготовленным сценариям. Он не заменяет психолога, психотерапевта или врача. В кризисной ситуации обращайся к телефонам доверия или звони 112.</p>
            ${minor ? '<p class="small muted mt8">Ассистент на основе искусственного интеллекта доступен с 18 лет.</p>' : ''}${pol}
            <button class="btn btn-dark mt16" data-act="ok">Понимаю</button>`,
            { ok: (t, e, close) => { st.chatAccepted = true; SJ.save(); close(); }, pol: (t, e, close) => { close(); SJ.showLegal('privacy'); } }, { dismiss: false });
        }
      }
    },
    actions: {
      sug: (t) => { const el = SJ.current.el, i = el.querySelector('#ci'), v = SJ.t(t.dataset.t); if (v.endsWith('…')) { i.value = v.slice(0, -1) + ' '; i.focus(); } else { i.value = v; send(el); } },
      friend: () => SJ.share('Привет! Мне сейчас очень тяжело. Можешь побыть со мной на связи?', 'Сообщение близкому'),
      reset: () => SJ.dialog(`<h2 class="h3" style="color:#fff">Начни новую главу</h2><p class="small mt8" style="opacity:.8">Новый разговор удалит все предыдущие сообщения и начнётся заново.</p><button class="btn btn-brand md mt20" data-act="go">Начать заново</button><button class="btn btn-ghost md mt8" style="color:#fff" data-act="close">Не сейчас</button>`,
        { go: (t, e, close) => { close(); SJ.state.chat = []; SJ.save(); SJ.refresh(); } }, { dark: true }),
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
      push(t, instant) { target += t; if (instant) shown = target.length - 1; if (!timer) timer = setTimeout(tick, 0); },
      end() { ending = true; return new Promise((res) => { done = res; if (node && shown >= target.length) res(); else if (!timer) timer = setTimeout(tick, 0); }); },
      finish(m) { if (node) node.outerHTML = msgHTML(m); else log.insertAdjacentHTML('beforeend', msgHTML(m)); },
    };
  }

  async function send(el) {
    const i = el.querySelector('#ci'), text = i.value.trim(); if (!text || el._busy) return;
    i.value = ''; el._busy = true;
    const st = SJ.state, log = el.querySelector('#log');
    st.chat.push({ role: 'me', text, ts: Date.now() }); SJ.markActive(); SJ.save();
    log.insertAdjacentHTML('beforeend', msgHTML({ role: 'me', text }) + `<div class="typing" id="typing" role="status"><span class="dots"><i></i><i></i><i></i></span><span class="lbl">${E(BOT)} думает…</span></div>`);
    log.scrollTop = log.scrollHeight;
    // пока ИИ думает, подпись меняется — видно, что ответ готовится
    const hints = [[3000, 'Подбираю слова…'], [8000, 'Ещё чуть-чуть…']].map(([ms, t]) => setTimeout(() => { const l = log.querySelector('#typing .lbl'); if (l) l.textContent = t; }, ms));
    const ty = typer(log);
    let res;
    try { res = await SJ.bot.reply(text, st.chat, (chunk) => ty.push(chunk)); } catch (e) { res = { text: SJ.t('Извини, не получилось ответить. Попробуй ещё раз.') }; }
    hints.forEach(clearTimeout);
    if (!res.ai) { if (!res.crisis) await SJ.sleep(600); ty.push(res.text, res.crisis); } // ответ по сценарию тоже «печатается», кризисный — сразу
    await ty.end();
    const m = { role: 'bot', ts: Date.now(), ...res, text: plain(res.text) };
    st.chat.push(m); st.chat = st.chat.slice(-300); SJ.save();
    ty.finish(m); log.scrollTop = log.scrollHeight; el._busy = false;
  }
})();
