/* =========================================================
   Sen Jurek — профиль и настройки
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ, C = SJ.C, A = SJ.art, I = SJ.icon, E = SJ.esc, CFG = window.SJ_CONFIG;
  const APP = CFG.appName;
  const GENDERS = [['m', 'Мужчина'], ['f', 'Женщина'], ['nb', 'Небинарный'], ['o', 'Другое'], ['n', 'Не указывать']];
  const THEMES = { system: 'Системная', light: 'Светлая', dark: 'Тёмная' };
  const row = (ic, label, sub, go, extra = '') => `<button class="item" ${go ? `data-go="${go}"` : ''} ${extra}>${ic === 'sparkles' || ic === 'life-buoy' ? `<span class="ic tool">${SJ.toolIcon(ic, 34)}</span>` : `<span class="ic">${I(ic, 'sm')}</span>`}<span class="label">${label}${sub ? `<span class="sub">${sub}</span>` : ''}</span>${I('chevron-right', 'sm')}</button>`;

  SJ.route('profile', {
    render: () => {
      const st = SJ.state, s = st.settings;
      return `${SJ.topbar()}<div class="row between"><h1 class="h1">${E(st.profile.name || 'Профиль')}</h1><button data-go="account" style="position:relative">${SJ.avatarHTML('lg')}<span style="position:absolute;right:-2px;bottom:-2px;width:24px;height:24px;border-radius:50%;background:#1F1F1F;color:var(--brand);display:grid;place-items:center">${I('pencil', 'xs', 2.4)}</span></button></div>
        <div class="list mt24">
          ${row('sparkles', 'Моя программа', E((C.programs.find((p) => p.id === st.program.id) || C.programs[0]).title), 'program')}
          ${row('bell', 'Уведомления', s.notif.enabled ? 'Включены' : 'Выключены', 'notifications')}
          ${row('heart', 'Иконка приложения', E(A.ICONS[s.icon].name), 'app-icon')}
          ${row('sun', 'Тема', THEMES[s.theme], 'theme')}
          ${row('life-buoy', 'Первая помощь', s.shake ? 'Открытие встряхиванием включено' : 'Открытие встряхиванием выключено', 'shake')}
          ${row('heart', 'Избранное', st.favorites.length + ' ' + SJ.plural(st.favorites.length, ['элемент', 'элемента', 'элементов']), 'favorites')}
        </div>
        <div class="list-title">Аккаунт и приложение</div>
        <div class="list">${row('user', 'Аккаунт', 'Имя, пол, год рождения', 'account')}${row('globe', 'Язык', 'Русский', 'language')}${row('lock', 'Защита паролем', s.pinEnabled ? 'PIN включён' : 'Выключена', 'pin')}${row('phone', 'Телефоны доверия', CFG.helplines[s.country] ? 'По умолчанию: ' + (CFG.helplines[s.country].flag || '') + ' ' + CFG.helplines[s.country].name : '', 'helplines')}</div>
        <div class="list-title">Данные</div>
        <div class="list">${row('shield-check', 'Безопасность данных', 'Как мы храним твои записи', 'security')}${row('download', 'Экспорт данных', 'Сохранить резервную копию', '', 'data-act="exp"')}${row('upload', 'Импорт данных', 'Восстановить из файла', '', 'data-act="imp"')}</div>
        <input type="file" id="impFile" accept="application/json,.json" class="hidden">
        <div class="list-title">О нас</div>
        <div class="list">${row('heart', 'Подробнее о ' + E(APP), '', 'about')}${row('share', 'Поделиться ' + E(APP) + ' с друзьями', '', '', 'data-act="shareApp"')}${CFG.instagram ? row('users', 'Мы в Instagram', '', '', 'data-act="insta"') : ''}${CFG.supportEmail ? row('mail', 'Написать нам', E(CFG.supportEmail), '', 'data-act="mail"') : ''}</div>
        <div class="list-title">Правовая информация</div>
        <div class="list">${row('file-text', 'Правила и условия', '', 'legal/terms')}${row('shield-check', 'Политика конфиденциальности', '', 'legal/privacy')}</div>
        <div class="list mt24"><button class="item danger" data-act="wipe"><span class="ic" style="background:#F6E1DB;color:var(--danger)">${I('trash-2', 'sm')}</span><span class="label">Удалить все данные</span></button></div>
        <div class="center-t mt32 faint small">${A.wordmark(22)}<div class="mt8">Версия ${SJ.version}</div></div>`;
    },
    mount(el) {
      el.querySelector('#impFile').addEventListener('change', async (e) => {
        const f = e.target.files[0]; if (!f) return;
        if (!(await SJ.confirm({ title: 'Восстановить данные из файла?', text: 'Текущие записи на этом устройстве будут заменены данными из резервной копии.', ok: 'Восстановить' }))) return;
        try { await SJ.importAll(f); SJ.applyTheme(); SJ.applyIcon(); SJ.toast('Данные восстановлены'); SJ.refresh(); } catch (err) { SJ.toast(err.message || 'Не удалось прочитать файл'); }
      });
    },
    actions: {
      exp: async () => { await SJ.exportAll(); SJ.toast('Файл резервной копии сохранён'); },
      imp: () => document.getElementById('impFile').click(),
      shareApp: () => SJ.share(`${APP} — приложение, которое помогает справляться со стрессом: дыхание, дневник, медитации и поддержка.${CFG.website ? ' ' + CFG.website : ''}`),
      insta: () => window.open(CFG.instagram, '_blank'),
      mail: () => (location.href = 'mailto:' + CFG.supportEmail),
      wipe: async () => {
        if (!(await SJ.confirm({ title: 'Удалить все данные?', text: 'Все записи, отметки настроения и настройки будут удалены с этого устройства. Это действие нельзя отменить. Перед удалением можно сделать экспорт.', ok: 'Удалить навсегда' }))) return;
        await SJ.resetAll(); SJ._unlocked = false; SJ.applyTheme(); SJ.applyIcon(); SJ.reset('splash');
      },
    },
  });

  /* ---------- Аккаунт ---------- */
  const AVATARS = ['🌿', '🦊', '🐻', '🐼', '🦉', '🐢', '🐱', '🐶', '🌸', '🌻', '🍀', '⭐', '🌙', '🔥', '🐝', '🦋'];
  SJ.route('account', {
    render: () => {
      const p = SJ.state.profile;
      return `${SJ.topbar()}<h1 class="h1">Аккаунт</h1>
        <div style="display:grid;place-items:center" class="mt24"><button data-act="ava" style="position:relative">${SJ.avatarHTML('xl')}<span style="position:absolute;right:0;bottom:0;width:30px;height:30px;border-radius:50%;background:#1F1F1F;color:var(--brand);display:grid;place-items:center">${I('pencil', 'xs', 2.4)}</span></button></div>
        <div class="list mt24">
          <button class="item" data-go="edit-name"><span class="label"><span class="sub">Как тебя зовут?</span>${E(p.name || 'Не указано')}</span>${I('chevron-right', 'sm')}</button>
          <button class="item" data-go="edit-gender"><span class="label"><span class="sub">Как ты себя идентифицируешь?</span>${E((GENDERS.find((g) => g[0] === p.gender) || [0, 'Не указано'])[1])}</span>${I('chevron-right', 'sm')}</button>
          <button class="item" data-go="edit-birth"><span class="label"><span class="sub">Год рождения</span>${E(p.birthYear || 'Не указан')}</span>${I('chevron-right', 'sm')}</button>
        </div>
        <div class="notice mt24">${I('shield-check', 'sm')}<span class="small">Аккаунт хранится только на этом устройстве. Чтобы перенести данные на другое устройство, используй экспорт и импорт в профиле.</span></div>`;
    },
    actions: {
      ava: () => SJ.sheet(`<h3 class="h3">Выбери аватар</h3><div class="pick-grid mt16" style="grid-template-columns:repeat(4,1fr)"><button class="pick" data-act="set" data-a="" style="min-height:70px">${E((SJ.state.profile.name || '?').slice(0, 1).toUpperCase())}<span class="xs faint">Буква</span></button>${AVATARS.map((a) => `<button class="pick ${SJ.state.profile.avatar === a ? 'sel' : ''}" data-act="set" data-a="${a}" style="min-height:70px"><span class="emo">${a}</span></button>`).join('')}</div>`,
        { set: (t, e, close) => { SJ.state.profile.avatar = t.dataset.a; SJ.save(); close(); SJ.refresh(); } }),
    },
  });
  SJ.route('edit-name', {
    cls: 'white',
    render: () => `<div class="flex-screen">${SJ.topbar()}<h1 class="h1">Как тебя зовут?</h1><p class="muted mt8">Имя нужно, чтобы приложение обращалось к тебе лично.</p>
      <input class="text-input mt24" id="nm" maxlength="40" value="${E(SJ.state.profile.name)}"><div class="bottom-cta"><button class="btn btn-dark" data-act="save">Сохранить</button></div></div>`,
    mount: (el) => setTimeout(() => el.querySelector('#nm').focus(), 250),
    actions: { save: () => { const v = document.getElementById('nm').value.trim(); if (!v) return SJ.toast('Имя не может быть пустым'); SJ.state.profile.name = v; SJ.save(); SJ.back(); } },
  });
  SJ.route('edit-gender', {
    render: () => `<div class="flex-screen">${SJ.topbar()}<h1 class="h1">Выбрать пол</h1><p class="muted mt8">Это поможет лучше персонализировать приложение.</p>
      <div class="options mt24">${GENDERS.map((g) => `<button class="option ${SJ.state.profile.gender === g[0] ? 'sel' : ''}" data-act="pick" data-v="${g[0]}" style="justify-content:center">${g[1]}</button>`).join('')}</div>
      <div class="bottom-cta"><button class="btn btn-dark" data-act="save">Сохранить</button></div></div>`,
    mount(el) { el._v = SJ.state.profile.gender; },
    actions: { pick: (t) => { SJ.current.el._v = t.dataset.v; t.parentElement.querySelectorAll('.option').forEach((o) => o.classList.toggle('sel', o === t)); }, save: () => { SJ.state.profile.gender = SJ.current.el._v || ''; SJ.save(); SJ.back(); } },
  });
  SJ.route('edit-birth', {
    render: () => {
      const y = new Date().getFullYear(), years = []; for (let i = y - 12; i >= y - 90; i--) years.push(i);
      return `<div class="flex-screen">${SJ.topbar()}<h1 class="h1">Укажи год рождения</h1><p class="muted mt8">Это поможет сделать советы точнее.</p>
        <div style="position:relative;height:250px;margin-top:30px"><div style="position:absolute;left:0;right:0;top:100px;height:50px;border-top:1.5px solid var(--line-2);border-bottom:1.5px solid var(--line-2);pointer-events:none"></div>
        <div id="wheel" style="height:250px;overflow-y:auto;scroll-snap-type:y mandatory;scrollbar-width:none;padding:100px 0;text-align:center">${years.map((v) => `<div style="height:50px;line-height:50px;scroll-snap-align:center;font-size:24px;font-weight:800;color:var(--ink-3)" data-y="${v}">${v}</div>`).join('')}</div></div>
        <div class="bottom-cta"><button class="btn btn-dark" data-act="save">Сохранить</button></div></div>`;
    },
    mount(el) {
      const w = el.querySelector('#wheel'), items = [...w.children];
      const cur = +SJ.state.profile.birthYear || new Date().getFullYear() - 25;
      const idx = Math.max(0, items.findIndex((x) => +x.dataset.y === cur));
      w.scrollTop = idx * 50;
      const paint = () => { const i = Math.round(w.scrollTop / 50); items.forEach((x, k) => { x.style.color = k === i ? 'var(--ink)' : 'var(--ink-3)'; x.style.fontSize = k === i ? '30px' : '22px'; }); el._y = items[i] && items[i].dataset.y; };
      w.addEventListener('scroll', paint, { passive: true }); paint();
    },
    actions: { save: () => { SJ.state.profile.birthYear = SJ.current.el._y; SJ.save(); SJ.back(); } },
  });

  /* ---------- Язык ---------- */
  SJ.route('language', {
    render: () => `${SJ.topbar()}<h1 class="h1">Выбрать язык</h1>
      <div class="list mt24">${[['ru', '🇷🇺', 'Русский', 1], ['kk', '🇰🇿', 'Қазақша'], ['ky', '🇰🇬', 'Кыргызча'], ['uz', '🇺🇿', 'Oʻzbekcha'], ['en', '🇬🇧', 'English']].map((l) => `<button class="item" data-act="pick" data-v="${l[0]}" ${l[3] ? '' : 'style="opacity:.55"'}><span style="font-size:24px">${l[1]}</span><span class="label">${l[2]}</span>${l[3] ? `<span style="color:var(--brand-deep)">${I('circle-check')}</span>` : '<span class="tag">Скоро</span>'}</button>`).join('')}</div>
      <p class="small muted mt16">Сейчас приложение доступно на русском. Другие языки появятся в следующих версиях.</p>`,
    actions: { pick: (t) => { if (t.dataset.v !== 'ru') SJ.toast('Этот язык появится в следующей версии'); } },
  });

  /* ---------- Тема ---------- */
  SJ.route('theme', {
    render: () => `<div class="flex-screen">${SJ.topbar()}<h1 class="h1">Выбрать тему</h1>
      <div class="card mt24" style="display:grid;place-items:center;height:260px;background:linear-gradient(160deg,var(--brand-soft),var(--surface))">${A.mascot(0.85, 180)}</div>
      <div class="bottom-cta"><div class="card row" style="justify-content:space-around;padding:10px">${Object.entries(THEMES).map(([k, v]) => `<button class="center-t" data-act="t" data-v="${k}" style="padding:10px 14px;border-radius:16px;${SJ.state.settings.theme === k ? 'background:var(--brand);color:#1F1F1F' : ''}"><div style="display:grid;place-items:center">${I(k === 'system' ? 'smartphone' : k === 'light' ? 'sun' : 'moon', 'lg')}</div><div class="small bold mt8">${v}</div></button>`).join('')}</div>
      <button class="btn btn-dark mt12" data-back>Готово</button></div></div>`,
    actions: { t: (t) => { SJ.state.settings.theme = t.dataset.v; SJ.save(); SJ.applyTheme(); SJ.refresh(); } },
  });

  /* ---------- Иконка приложения ---------- */
  SJ.route('app-icon', {
    render: () => {
      const cur = SJ.state.settings.icon;
      const tile = (k) => `<button data-act="pick" data-k="${k}" class="center-t" style="padding:6px;border-radius:20px;${cur === k ? 'outline:2.5px solid var(--ink)' : ''}"><div style="width:66px;height:66px;margin:0 auto">${A.appIcon(k, 66)}</div><div class="xs bold mt8">${A.ICONS[k].name}</div></button>`;
      return `${SJ.topbar()}<h1 class="h1">Иконка приложения</h1><p class="muted mt8 small">Иконка меняется во вкладке браузера и внутри приложения. Для иконки на домашнем экране телефона используется оригинальная.</p>
        <div class="list-title">Сезонная</div><div class="row" style="gap:16px">${tile('winter')}</div>
        <div class="list-title">Основные</div><div class="pick-grid" style="grid-template-columns:repeat(3,1fr);gap:14px">${['original', 'light', 'brand', 'sand', 'forest'].map(tile).join('')}</div>`;
    },
    actions: { pick: (t) => { SJ.state.settings.icon = t.dataset.k; SJ.save(); SJ.applyIcon(); SJ.refresh(); SJ.toast('Иконка обновлена'); } },
  });

  /* ---------- Уведомления ---------- */
  SJ.route('notifications', {
    render: () => {
      const n = SJ.state.settings.notif, perm = 'Notification' in window ? Notification.permission : 'unsupported';
      return `${SJ.topbar({ right: SJ.infoBtn() })}<h1 class="h1">Уведомления</h1>
        ${perm === 'denied' ? `<div class="notice mt16">${I('circle-alert', 'sm')}<span class="small">Уведомления запрещены в настройках браузера. Разреши их для этого сайта, чтобы получать напоминания.</span></div>` : ''}
        ${perm === 'unsupported' ? `<div class="notice mt16">${I('circle-alert', 'sm')}<span class="small">Этот браузер не поддерживает уведомления.</span></div>` : ''}
        <div class="list mt20"><div class="item"><span class="ic">${I('bell', 'sm')}</span><span class="label">Напоминания о заботе о себе</span>${SJ.switchHTML('master', n.enabled)}</div></div>
        <div class="${n.enabled ? '' : 'hidden'}" id="more">
          <div class="list-title">Распорядок</div>
          <div class="list"><div class="item"><span class="label">Я просыпаюсь в</span><input type="time" class="kbd-time" value="${n.wake}" data-change="time" data-k="wake"></div>
          <div class="item"><span class="label">Я засыпаю в</span><input type="time" class="kbd-time" value="${n.sleep}" data-change="time" data-k="sleep"></div></div>
          <div class="list-title">Трекер настроения</div>
          <div class="list"><button class="item" data-act="freq"><span class="label">Сколько раз в день напоминать?</span><span class="tag">${n.moodPerDay} ${SJ.plural(n.moodPerDay, ['раз', 'раза', 'раз'])}</span></button></div>
          <div class="list-title">Стрик</div>
          <div class="list"><div class="item"><span class="label">Напоминание о стрике — открой ${E(APP)} и выполни задачу<span class="sub">Вечером, если сегодня ещё не было активности</span></span>${SJ.switchHTML('streak', n.streak)}</div></div>
          <button class="btn btn-outline md mt24" data-act="test">Проверить уведомление</button>
        </div>`;
    },
    actions: {
      info: () => SJ.dialog(`<h3 class="h3">Как работают напоминания</h3><p class="muted mt8 small">Браузер показывает напоминания, пока ${E(APP)} открыт (в том числе во вкладке на фоне). Если установить приложение на телефон или компьютер как PWA, напоминания работают удобнее. Время подстраивается под твой распорядок.</p><button class="btn btn-dark md mt20" data-act="close">Понятно</button>`),
      master: async (t) => {
        if (t.checked) { const ok = await SJ.enableNotifications(); t.checked = ok; }
        else { SJ.state.settings.notif.enabled = false; SJ.save(); }
        document.getElementById('more').classList.toggle('hidden', !t.checked);
      },
      time: (t) => { SJ.state.settings.notif[t.dataset.k] = t.value; SJ.save(); SJ.scheduleNotifications(); },
      freq: (t) => SJ.menu(t, [1, 2, 3, 4, 5].map((k) => ({ label: k + ' ' + SJ.plural(k, ['раз', 'раза', 'раз']) + ' в день', icon: 'clock', fn: () => { SJ.state.settings.notif.moodPerDay = k; SJ.save(); SJ.scheduleNotifications(); SJ.refresh(); } }))),
      streak: (t) => { SJ.state.settings.notif.streak = t.checked; SJ.save(); SJ.scheduleNotifications(); },
      test: () => SJ.notify('Как ты себя чувствуешь?', 'Это тестовое напоминание от ' + APP + ' 🌿'),
    },
  });

  /* ---------- PIN ---------- */
  SJ.route('pin', {
    render: () => {
      const s = SJ.state.settings;
      return `${SJ.topbar()}<h1 class="h1">Защита паролем</h1>
        <div class="list mt24"><div class="item"><span class="ic">${I('lock', 'sm')}</span><span class="label">Входить с помощью PIN</span>${SJ.switchHTML('tog', s.pinEnabled)}</div>
        ${s.pinEnabled ? `<button class="item" data-go="pin-create"><span class="ic">${I('pencil', 'sm')}</span><span class="label">Изменить PIN</span>${I('chevron-right', 'sm')}</button>` : ''}</div>
        <p class="small muted mt16">PIN-код защищает записи от посторонних глаз на этом устройстве. Если забудешь PIN, восстановить его не получится — только удалить данные и начать заново. Поэтому периодически делай экспорт данных.</p>`;
    },
    actions: {
      tog: async (t) => {
        if (t.checked) { t.checked = false; SJ.go('pin-create'); }
        else { if (await SJ.confirm({ title: 'Отключить PIN?', ok: 'Отключить' })) { SJ.state.settings.pinEnabled = false; SJ.state.settings.pinHash = ''; SJ.save(); SJ.refresh(); } else t.checked = true; }
      },
    },
  });
  SJ.route('pin-create', {
    cls: 'center',
    render: () => `${SJ.topbar()}<h1 class="h2" id="ttl">Создай PIN</h1><p class="muted mt8" id="sub">4 цифры, которые легко запомнить</p>
      <div class="pin-dots" id="dots">${'<i></i>'.repeat(4)}</div>
      <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-act="k" data-k="${n}">${n}</button>`).join('')}<span></span><button data-act="k" data-k="0">0</button><button class="ghost" data-act="del">⌫</button></div>`,
    mount(el) { el._pin = ''; el._first = ''; el.querySelector('.topbar').style.cssText = 'position:absolute;top:0;left:20px;right:20px'; },
    actions: {
      k: async (t) => {
        const el = SJ.current.el; if (el._pin.length >= 4) return;
        el._pin += t.dataset.k; dots(el);
        if (el._pin.length < 4) return;
        if (!el._first) { el._first = el._pin; setTimeout(() => { el._pin = ''; dots(el); el.querySelector('#ttl').textContent = 'Повтори PIN'; el.querySelector('#sub').textContent = 'Введи те же 4 цифры ещё раз'; }, 250); }
        else if (el._first === el._pin) { SJ.state.settings.pinHash = await SJ.sha(el._pin); SJ.state.settings.pinEnabled = true; SJ._unlocked = true; SJ.save(); SJ.toast('PIN установлен'); SJ.back(); }
        else { const d = el.querySelector('#dots'); d.classList.add('err'); setTimeout(() => { d.classList.remove('err'); el._pin = ''; el._first = ''; dots(el); el.querySelector('#ttl').textContent = 'PIN не совпал — попробуй снова'; }, 450); }
      },
      del: () => { const el = SJ.current.el; el._pin = el._pin.slice(0, -1); dots(el); },
    },
  });
  function dots(el) { el.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('on', i < el._pin.length)); }

  /* ---------- Встряхивание → Первая помощь ---------- */
  SJ.route('shake', {
    render: () => `${SJ.topbar()}<h1 class="h1">Первая помощь</h1><p class="lead mt12">Мы всегда заботимся о тебе. Функция «Встряхивание» открывает раздел «Первая помощь», если встряхнуть телефон в трудную минуту. Её можно отключить ниже.</p>
      <div style="display:grid;place-items:center" class="mt24">${A.phoneShake(170)}</div>
      <div class="list mt24"><div class="item"><span class="label">Открывать встряхиванием</span>${SJ.switchHTML('tog', SJ.state.settings.shake)}</div></div>
      <button class="btn btn-light mt16" data-act="learn">Как работает первая помощь</button>`,
    actions: { tog: (t) => { SJ.state.settings.shake = t.checked; SJ.save(); SJ.initShake(); }, learn: () => SJ.stories(SJ.intros.firstaid()) },
  });

  /* ---------- Страна для телефонов доверия ---------- */
  SJ.route('country', {
    render: () => `${SJ.topbar()}<h1 class="h1">Телефоны доверия</h1><p class="muted mt8">Выбери страну, чтобы видеть номера экстренной и психологической помощи.</p>
      <div class="list mt24">${Object.entries(CFG.helplines).map(([k, v]) => `<button class="item" data-act="pick" data-k="${k}"><span class="label">${E(v.name)}</span>${SJ.state.settings.country === k ? `<span style="color:var(--brand-deep)">${I('circle-check')}</span>` : ''}</button>`).join('')}</div>
      <button class="btn btn-light mt16" data-go="helplines">Открыть номера</button>`,
    actions: { pick: (t) => { SJ.state.settings.country = t.dataset.k; SJ.save(); SJ.refresh(); } },
  });

  /* ---------- О нас и правовая информация ---------- */
  SJ.route('about', {
    render: () => `${SJ.topbar()}<div style="display:grid;place-items:center" class="mt16">${A.appIcon(SJ.state.settings.icon, 96)}</div><h1 class="h1 center-t mt16">${E(APP)}</h1><p class="center-t faint small mt4">Версия ${SJ.version}</p>
      <div class="card mt24"><p>${E(APP)} помогает замечать своё состояние и бережно с ним работать: отмечать настроение, вести умный дневник, дышать, медитировать, слушать спокойные звуки и находить поддержку.</p><p class="mt12">Мы верим, что забота о себе начинается с маленьких шагов — пары минут в день.</p></div>
      <div class="card mt12"><b>Важно</b><p class="small muted mt8">${E(APP)} не является медицинским изделием и не заменяет консультацию врача, психолога или психотерапевта. Если тебе очень тяжело или есть мысли о причинении себе вреда — обратись за помощью прямо сейчас.</p><button class="btn btn-dark md mt12" data-go="helplines">Телефоны доверия</button></div>
      <div class="card mt12"><b>Благодарности</b><p class="small muted mt8">Шрифт Manrope (SIL Open Font License). Иконки Lucide (ISC License).</p></div>`,
  });
  const LEGAL = {
    terms: ['Правила и условия', `<p><b>Это шаблон.</b> Замените текст на юридически проверенную версию перед публикацией сервиса.</p><h3>1. О сервисе</h3><p>${E(APP)} — приложение для поддержки психологического благополучия: трекер настроения, дневник, дыхательные упражнения, медитации, тесты для самопроверки и материалы для чтения.</p><h3>2. Не медицинская помощь</h3><p>Сервис не ставит диагнозы и не заменяет консультацию специалиста. Результаты тестов носят информационный характер. В экстренной ситуации звоните в службу 112 или на телефон доверия.</p><h3>3. Ответственность пользователя</h3><p>Пользователь самостоятельно принимает решения о своём здоровье и использует практики, ориентируясь на собственное самочувствие.</p><h3>4. Ассистент</h3><p>Чат-ассистент отвечает с помощью искусственного интеллекта (Google Gemini). Он не является живым специалистом и может ошибаться. Без связи с сервером ассистент отвечает по заранее заданным сценариям поддержки.</p><h3>5. Изменения</h3><p>Мы можем обновлять эти правила. Актуальная версия всегда доступна в приложении.</p>`],
    privacy: ['Политика конфиденциальности', `<p><b>Это шаблон.</b> Замените текст на юридически проверенную версию перед публикацией сервиса.</p><h3>Где хранятся данные</h3><p>Все записи — настроение, дневник, заметки, фото, голосовые заметки, результаты тестов и настройки — хранятся только в браузере на вашем устройстве. Мы не отправляем их на сервер.</p><h3>Чат с ассистентом</h3><p>Чтобы ассистент мог ответить, текст ваших сообщений в чате и имя из профиля передаются через сервер Sen Jurek в Google Gemini. Сервер не сохраняет переписку. История чата хранится в браузере на вашем устройстве. Не пишите в чат пароли, номера документов и банковских карт.</p><h3>Резервные копии</h3><p>Вы можете экспортировать данные в файл и восстановить их на другом устройстве. Храните этот файл в надёжном месте.</p><h3>Удаление</h3><p>Удалить все данные можно в профиле: «Удалить все данные». Также данные удаляются при очистке данных сайта в браузере.</p><h3>Разрешения</h3><p>Микрофон и камера используются только для записей в дневнике и только по вашему действию. Уведомления — только для напоминаний, которые вы включили.</p>`],
  };
  SJ.route('legal', {
    cls: 'white',
    render: (a) => { const d = LEGAL[a[0]] || LEGAL.terms; return `${SJ.topbar({ title: d[0] })}<div class="article-body mt8">${d[1]}</div>`; },
  });
})();
