/* =========================================================
   Sen Jurek — иллюстрации (SVG, без внешних картинок)
   ========================================================= */
(function () {
  'use strict';
  const SJ = window.SJ;
  const A = (SJ.art = {});
  let gid = 0;
  const id = (p) => p + '_' + (++gid).toString(36);
  const HEART = 'M24 42.5c-.6 0-1.2-.2-1.7-.6C11.6 33.6 4.5 26.6 4.5 17.8 4.5 11.6 9.2 7 15 7c3.6 0 6.8 1.8 9 4.7C26.2 8.8 29.4 7 33 7c5.8 0 10.5 4.6 10.5 10.8 0 8.8-7.1 15.8-17.8 24.1-.5.4-1.1.6-1.7.6z';

  /* ---------- Логотип ---------- */
  A.logo = (size = 32, o = {}) => {
    const heart = o.heart || '#B0D382', leaf = o.leaf || '#1F1F1F';
    return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><path d="${HEART}" fill="${heart}"/><path d="M24 12.2c.2-3.4 2-6 5.6-7.2.4 3.6-1.6 6.4-5.6 7.2z" fill="${leaf}"/><circle cx="18.5" cy="20" r="2.6" fill="${leaf}" opacity=".9"/></svg>`;
  };
  /* название сервиса — Sen; бренд Sen Jurek подписан мелко рядом (by) */
  A.wordmark = (size = 30, by = false) => `<span class="row" style="gap:8px">${A.logo(size)}<span class="logo-word" style="font-size:${size * 0.72}px" translate="no">sen</span>${by ? `<span class="logo-by xs faint bold" translate="no">by Sen Jurek</span>` : ''}</span>`;
  A.ICONS = {
    original: { name: 'Оригинальная', bg: '#1F1F1F', heart: '#B0D382', leaf: '#F5F4F0' },
    light: { name: 'Светлая', bg: '#FFFFFF', heart: '#B0D382', leaf: '#1F1F1F' },
    brand: { name: 'Акцентная', bg: '#B0D382', heart: '#1F1F1F', leaf: '#F5F4F0' },
    sand: { name: 'Песочная', bg: '#F5F4F0', heart: '#1F1F1F', leaf: '#B0D382' },
    forest: { name: 'Лесная', bg: '#2F3D22', heart: '#B0D382', leaf: '#F5F4F0' },
    winter: { name: 'Зимняя', bg: '#1F1F1F', heart: '#FFFFFF', leaf: '#B0D382', snow: true },
  };
  A.appIcon = (key = 'original', size = 64) => {
    const v = A.ICONS[key] || A.ICONS.original;
    const snow = v.snow ? `<g stroke="#B0D382" stroke-width="1.6" stroke-linecap="round" opacity=".9"><path d="M50 10v10M45 15h10M46.5 11.5l7 7M53.5 11.5l-7 7"/></g>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${v.bg}"/>${/^#F|^#E/i.test(v.bg) ? '<rect x=".5" y=".5" width="63" height="63" rx="15.5" fill="none" stroke="#DAD7CF"/>' : ''}<g transform="translate(8 9) scale(1)"><path d="${HEART}" fill="${v.heart}"/><path d="M24 12.2c.2-3.4 2-6 5.6-7.2.4 3.6-1.6 6.4-5.6 7.2z" fill="${v.leaf}"/><circle cx="18.5" cy="20" r="2.6" fill="${v.leaf}"/></g>${snow}</svg>`;
  };

  /* ---------- Маскот «Жүрек» — меняет выражение по настроению ---------- */
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (c1, c2, t) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); const a = p(c1), b = p(c2); return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join(''); };
  A.mascot = (m = 0.6, size = 220, o = {}) => {
    m = SJ.clamp(m, 0, 1);
    const g = id('mg'), body = mix('#C3C7BB', '#B0D382', m), dark = mix('#8E9486', '#7FA651', m);
    const my = 128 + (m - 0.5) * 26;
    let eyes;
    if (m > 0.86) eyes = `<path d="M70 98q8-10 16 0M114 98q8-10 16 0" stroke="#1F1F1F" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    else {
      const ry = lerp(8, 11, m);
      eyes = `<ellipse cx="78" cy="98" rx="8" ry="${ry}" fill="#1F1F1F"/><ellipse cx="122" cy="98" rx="8" ry="${ry}" fill="#1F1F1F"/><circle cx="81" cy="94" r="2.6" fill="#fff"/><circle cx="125" cy="94" r="2.6" fill="#fff"/>`;
      if (m < 0.4) { const k = (0.4 - m) * 22; eyes += `<path d="M66 ${82}L88 ${82 - k}M134 ${82}L112 ${82 - k}" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>`; }
    }
    const mouth = m > 0.72
      ? `<path d="M84 124q16 ${lerp(16, 26, (m - 0.72) / 0.28)} 32 0z" fill="#1F1F1F"/><path d="M92 131q8 6 16 0" stroke="#E98C7B" stroke-width="5" stroke-linecap="round" fill="none"/>`
      : `<path d="M86 126Q100 ${my} 114 126" stroke="#1F1F1F" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    const tear = m < 0.15 ? `<path d="M128 112q4 8 0 12q-4-4 0-12z" fill="#9CC6E8"/>` : '';
    return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" aria-hidden="true" class="${o.cls || ''}">
      <defs><radialGradient id="${g}" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="${mix(body, '#FFFFFF', 0.55)}"/><stop offset=".55" stop-color="${body}"/><stop offset="1" stop-color="${dark}"/></radialGradient></defs>
      <path d="M100 26c4-12 14-18 26-18-2 12-12 18-26 18z" fill="${dark}"/><path d="M100 30c-3-9-11-14-20-14 2 9 10 14 20 14z" fill="${body}"/>
      <path transform="translate(4 18) scale(4)" d="${HEART}" fill="url(#${g})"/>
      <ellipse cx="62" cy="120" rx="11" ry="7" fill="#F0A994" opacity="${lerp(0.15, 0.55, m)}"/><ellipse cx="138" cy="120" rx="11" ry="7" fill="#F0A994" opacity="${lerp(0.15, 0.55, m)}"/>
      ${eyes}${mouth}${tear}
    </svg>`;
  };

  /* ---------- Мягкие 3D-формы ---------- */
  A.PAL = {
    sage: ['#E6F2D6', '#B0D382', '#7FA651'],
    olive: ['#D6E4BD', '#93B064', '#56722F'],
    sand: ['#FBF3E6', '#E4CFAC', '#BE9F70'],
    stone: ['#F4F3EF', '#CFCDC5', '#8F8D86'],
    ink: ['#7A7A76', '#3A3A38', '#1F1F1F'],
    mint: ['#EEF7E8', '#C6E2B5', '#8DBF85'],
    clay: ['#FBE7DC', '#EBB79E', '#C98A6E'],
    sky: ['#EAF3F7', '#B9D6E2', '#7FAFC2'],
  };
  A.blob = (seed = 'x', pal = 'sage', size = 120, o = {}) => {
    const r = SJ.seeded(seed), P = A.PAL[pal] || A.PAL.sage, gs = id('bg');
    const n = o.n || 2 + Math.floor(r() * 3);
    let defs = `<radialGradient id="${gs}" cx="32%" cy="28%" r="78%"><stop offset="0" stop-color="${P[0]}"/><stop offset=".55" stop-color="${P[1]}"/><stop offset="1" stop-color="${P[2]}"/></radialGradient>`;
    const circles = [];
    for (let i = 0; i < n; i++) {
      const ang = r() * Math.PI * 2, d = i === 0 ? 0 : 14 + r() * 14;
      circles.push({ x: 60 + Math.cos(ang) * d, y: 56 + Math.sin(ang) * d * 0.9, rr: i === 0 ? 26 + r() * 6 : 15 + r() * 12 });
    }
    circles.sort((a, b) => a.y - b.y);
    const body = circles.map((c) => `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${c.rr.toFixed(1)}" fill="url(#${gs})"/>`).join('');
    return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true" class="${o.cls || ''}"><defs>${defs}</defs>${body}</svg>`;
  };
  A.swirl = (seed = 's', pal = 'clay', size = 120) => {
    const r = SJ.seeded(seed), P = A.PAL[pal] || A.PAL.clay, g = id('sw');
    let layers = '';
    const n = 5 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const y = 34 + i * 9, w = 34 - Math.abs(i - n / 2) * 4 + r() * 6, rot = (r() - 0.5) * 30;
      layers += `<ellipse cx="60" cy="${y}" rx="${w}" ry="9" transform="rotate(${rot.toFixed(1)} 60 ${y})" fill="url(#${g})" stroke="${P[2]}" stroke-opacity=".25"/>`;
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${P[0]}"/><stop offset=".6" stop-color="${P[1]}"/><stop offset="1" stop-color="${P[2]}"/></linearGradient></defs><ellipse cx="60" cy="108" rx="30" ry="5" fill="#1F1F1F" opacity=".08"/>${layers}</svg>`;
  };

  /* ---------- Дерево стрика ---------- */
  A.tree = (streak = 1, size = 230) => {
    const lvl = SJ.clamp(streak / 30, 0, 1), g1 = id('tg'), g2 = id('te');
    const th = 26 + lvl * 46, tw = 6 + lvl * 6;
    const top = 150 - th;
    let canopy = '';
    if (streak <= 0) canopy = `<path d="M120 150c0-14 4-22 14-26-1 12-6 20-14 26zM120 150c0-10-3-16-10-19 0 9 4 15 10 19z" fill="#7FA651"/>`;
    else {
      const R = 18 + lvl * 26, rnd = SJ.seeded('tree' + Math.min(streak, 40));
      const cnt = 3 + Math.round(lvl * 4);
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2 + rnd(), d = R * 0.55;
        canopy += `<circle cx="${(120 + Math.cos(a) * d).toFixed(1)}" cy="${(top - 4 + Math.sin(a) * d * 0.7).toFixed(1)}" r="${(R * (0.55 + rnd() * 0.25)).toFixed(1)}" fill="url(#${g1})"/>`;
      }
      canopy += `<circle cx="120" cy="${top - 8}" r="${R * 0.75}" fill="url(#${g1})"/>`;
      if (streak >= 7) canopy += `<circle cx="${120 + R * 0.4}" cy="${top - R * 0.4}" r="4" fill="#F0A994"/><circle cx="${120 - R * 0.5}" cy="${top + 2}" r="3.5" fill="#F0A994"/>`;
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 240 240" aria-hidden="true" class="float">
      <defs><radialGradient id="${g1}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#E3F1CF"/><stop offset=".5" stop-color="#B0D382"/><stop offset="1" stop-color="#6F9845"/></radialGradient>
      <linearGradient id="${g2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9A877"/><stop offset="1" stop-color="#8A6A45"/></linearGradient></defs>
      <path d="M38 152c10 40 50 64 82 70 32-6 72-30 82-70z" fill="url(#${g2})"/>
      <ellipse cx="120" cy="152" rx="82" ry="20" fill="#9BC46A"/><ellipse cx="120" cy="149" rx="78" ry="16" fill="#B0D382"/>
      <ellipse cx="74" cy="150" rx="9" ry="5" fill="#CFCDC5"/><ellipse cx="166" cy="153" rx="7" ry="4" fill="#BDBBB3"/>
      ${streak > 0 ? `<path d="M${120 - tw / 2} 152 L${120 - tw / 4} ${top} L${120 + tw / 4} ${top} L${120 + tw / 2} 152z" fill="#8A6A45"/>` : ''}${canopy}
    </svg>`;
  };

  /* ---------- Пейзажи для карточек аффирмаций и цитат ---------- */
  const SCENES = {
    mountains: { sky: ['#30413A', '#7E9A84', '#D7E2C8'], layers: ['#6D8572', '#4E6656', '#2E4036', '#1B2621'] },
    dusk: { sky: ['#2A2B3D', '#7C6A7A', '#E7B9A0'], layers: ['#6E5A66', '#4C3F4D', '#312A35', '#1F1B22'], sun: '#F6D9B8' },
    forest: { sky: ['#1E2B22', '#4C6B52', '#A8C495'], layers: ['#3F5E45', '#2C4732', '#1D3123', '#121F16'], trees: true },
    night: { sky: ['#0E1420', '#22314A', '#4B5D75'], layers: ['#2B3A4E', '#1D2938', '#141D28', '#0C121A'], stars: true, moon: true },
    aurora: { sky: ['#0E1A1F', '#183238', '#2E4A4A'], layers: ['#22383A', '#18292B', '#101D1F', '#091214'], stars: true, aurora: true },
    dunes: { sky: ['#5C5A52', '#A9A296', '#E4DDCF'], layers: ['#B5AA98', '#978B78', '#776C5B', '#574F43'], smooth: true },
    lake: { sky: ['#2F3E44', '#6F8C8F', '#C9D8D1'], layers: ['#5B7471', '#3F5552', '#2A3B39'], lake: true },
    meadow: { sky: ['#3B4A2C', '#8CA866', '#E1EDC9'], layers: ['#93B064', '#6F8E45', '#4E6B2C', '#34491D'], smooth: true },
  };
  A.sceneKinds = Object.keys(SCENES);
  A.scene = (seed, kind) => {
    const r = SJ.seeded(seed); kind = kind || A.sceneKinds[SJ.hash(String(seed)) % A.sceneKinds.length];
    const S = SCENES[kind] || SCENES.mountains, gs = id('sk'), gd = id('dk'), ga = id('au');
    const W = 400, H = 800;
    let out = `<defs><linearGradient id="${gs}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${S.sky[0]}"/><stop offset=".55" stop-color="${S.sky[1]}"/><stop offset="1" stop-color="${S.sky[2]}"/></linearGradient>
      <linearGradient id="${gd}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".45" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
      <linearGradient id="${ga}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B0D382" stop-opacity="0"/><stop offset=".5" stop-color="#B0D382" stop-opacity=".8"/><stop offset="1" stop-color="#7FE0C0" stop-opacity="0"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#${gs})"/>`;
    if (S.stars) for (let i = 0; i < 70; i++) out += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * H * 0.5).toFixed(0)}" r="${(r() * 1.4 + 0.3).toFixed(1)}" fill="#fff" opacity="${(0.3 + r() * 0.7).toFixed(2)}"/>`;
    if (S.moon) out += `<circle cx="300" cy="150" r="34" fill="#F3EFD9" opacity=".9"/><circle cx="314" cy="140" r="30" fill="${S.sky[0]}" opacity=".9"/>`;
    if (S.sun) out += `<circle cx="${120 + r() * 160}" cy="400" r="48" fill="${S.sun}" opacity=".75"/>`;
    if (S.aurora) out += `<path d="M-20 260 C 80 160, 180 330, 260 210 S 380 180, 430 230 L430 300 C 360 260, 300 330, 220 300 S 60 260, -20 340z" fill="url(#${ga})" opacity=".75"/><path d="M-20 200 C 100 120, 200 260, 300 160 S 400 150, 430 170 L430 210 C 330 200, 260 280, 160 230 S 20 220,-20 260z" fill="url(#${ga})" opacity=".45"/>`;
    const L = S.layers;
    L.forEach((col, i) => {
      const base = H * (0.52 + i * 0.1), amp = S.smooth ? 30 + r() * 30 : 60 + r() * 80;
      const steps = S.smooth ? 4 : 6 + Math.floor(r() * 4);
      let d = `M0 ${H} L0 ${(base - r() * amp).toFixed(0)}`;
      for (let k = 1; k <= steps; k++) {
        const x = (k / steps) * W, y = base - r() * amp;
        if (S.smooth) d += ` Q ${(x - W / steps / 2).toFixed(0)} ${(y - amp * 0.6).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)}`;
        else d += ` L ${(x - W / steps / 2 + (r() - 0.5) * 20).toFixed(0)} ${(y - amp * (0.4 + r() * 0.6)).toFixed(0)} L ${x.toFixed(0)} ${y.toFixed(0)}`;
      }
      d += ` L${W} ${H} Z`;
      out += `<path d="${d}" fill="${col}"/>`;
      if (S.trees && i >= 1) for (let t = 0; t < 14; t++) { const x = r() * W, y = base + 10 + r() * 40, h = 30 + r() * 40; out += `<path d="M${x} ${y - h} L${x - h * 0.22} ${y} L${x + h * 0.22} ${y}z" fill="${col}"/>`; }
    });
    if (S.lake) out += `<rect y="${H * 0.72}" width="${W}" height="${H * 0.28}" fill="${S.sky[1]}" opacity=".85"/><rect y="${H * 0.72}" width="${W}" height="2" fill="#fff" opacity=".35"/>`;
    out += `<rect width="${W}" height="${H}" fill="url(#${gd})"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${out}</svg>`;
  };

  /* ---------- Предметные иллюстрации ---------- */
  A.lungs = (size = 140) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><defs><radialGradient id="lg1" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#EEF7E8"/><stop offset=".6" stop-color="#B0D382"/><stop offset="1" stop-color="#7FA651"/></radialGradient></defs><path d="M60 16v34M60 50c-6 2-10 6-12 10M60 50c6 2 10 6 12 10" stroke="#8F8D86" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M46 40c-14 2-28 22-30 48-1 12 6 18 16 16 12-2 18-10 18-24V48c0-6-1-9-4-8z" fill="url(#lg1)"/><path d="M74 40c14 2 28 22 30 48 1 12-6 18-16 16-12-2-18-10-18-24V48c0-6 1-9 4-8z" fill="url(#lg1)"/></svg>`;
  A.lifebuoy = (size = 140) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" fill="none" stroke="#B0D382" stroke-width="22"/><g stroke="#FFFFFF" stroke-width="22" fill="none"><path d="M60 16a44 44 0 0 1 19 4.3" /><path d="M104 60a44 44 0 0 1-4.3 19"/><path d="M60 104a44 44 0 0 1-19-4.3"/><path d="M16 60a44 44 0 0 1 4.3-19"/></g><circle cx="60" cy="60" r="33" fill="none" stroke="#1F1F1F" stroke-opacity=".08" stroke-width="2"/></svg>`;
  A.calendar = (size = 150) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><rect x="16" y="24" width="88" height="80" rx="14" fill="#fff" stroke="#E6E4DD" stroke-width="2"/><path d="M16 38a14 14 0 0 1 14-14h60a14 14 0 0 1 14 14v6H16z" fill="#B0D382"/><rect x="34" y="14" width="8" height="20" rx="4" fill="#1F1F1F"/><rect x="78" y="14" width="8" height="20" rx="4" fill="#1F1F1F"/>${[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => `<rect x="${26 + c * 14}" y="${52 + r * 12}" width="10" height="8" rx="2" fill="${r === 2 && c === 3 ? '#1F1F1F' : '#EDEBE5'}"/>`).join('')).join('')}<path d="M68.5 76.5l2 2 4-4" stroke="#B0D382" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
  A.notebook = (size = 140) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><rect x="34" y="20" width="58" height="80" rx="10" fill="#93B064"/><rect x="28" y="16" width="58" height="80" rx="10" fill="#B0D382"/><g stroke="#1F1F1F" stroke-width="4" stroke-linecap="round" opacity=".85"><path d="M40 38h32M40 50h34M40 62h28M40 74h20"/></g></svg>`;
  A.clipboard = (size = 140) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><rect x="26" y="20" width="68" height="86" rx="12" fill="#B0D382"/><rect x="34" y="30" width="52" height="68" rx="6" fill="#fff"/><rect x="44" y="14" width="32" height="14" rx="6" fill="#1F1F1F"/><g stroke="#1F1F1F" stroke-width="4" stroke-linecap="round"><path d="M42 46h4M52 46h24M42 60h4M52 60h24M42 74h4M52 74h18"/></g></svg>`;
  A.chatBubbles = (size = 150) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><path d="M18 30a14 14 0 0 1 14-14h40a14 14 0 0 1 14 14v18a14 14 0 0 1-14 14H44l-14 12v-12h2a14 14 0 0 1-14-14z" fill="#B0D382"/><circle cx="38" cy="39" r="4" fill="#1F1F1F"/><circle cx="52" cy="39" r="4" fill="#1F1F1F"/><circle cx="66" cy="39" r="4" fill="#1F1F1F"/><path d="M50 66a12 12 0 0 1 12-12h34a12 12 0 0 1 12 12v14a12 12 0 0 1-12 12h-2v10l-12-10H62a12 12 0 0 1-12-12z" fill="#1F1F1F"/><path d="M66 74q12 8 26 0" stroke="#B0D382" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
  A.moon = (size = 130) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><circle cx="60" cy="60" r="40" fill="#1F1F1F"/><circle cx="76" cy="48" r="36" fill="var(--bg,#F5F4F0)"/><circle cx="34" cy="30" r="3" fill="#B0D382"/><circle cx="92" cy="88" r="2.5" fill="#B0D382"/><circle cx="24" cy="80" r="2" fill="#B0D382"/></svg>`;
  A.sun = (size = 130) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><circle cx="60" cy="60" r="26" fill="#B0D382"/><g stroke="#1F1F1F" stroke-width="5" stroke-linecap="round">${[...Array(8)].map((_, i) => { const a = (i * Math.PI) / 4; return `<path d="M${60 + Math.cos(a) * 36} ${60 + Math.sin(a) * 36}L${60 + Math.cos(a) * 46} ${60 + Math.sin(a) * 46}"/>`; }).join('')}</g></svg>`;
  A.flag = (size = 140) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><rect x="30" y="14" width="6" height="94" rx="3" fill="#1F1F1F"/><path d="M36 18c18-8 30 8 50 0v40c-20 8-32-8-50 0z" fill="#B0D382"/><ellipse cx="33" cy="108" rx="18" ry="4" fill="#1F1F1F" opacity=".1"/></svg>`;
  A.headphones = (size = 140) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><path d="M22 72V60a38 38 0 0 1 76 0v12" stroke="#1F1F1F" stroke-width="8" fill="none" stroke-linecap="round"/><rect x="14" y="64" width="24" height="38" rx="12" fill="#B0D382"/><rect x="82" y="64" width="24" height="38" rx="12" fill="#B0D382"/></svg>`;
  A.people = (size = 150) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><circle cx="42" cy="44" r="16" fill="#B0D382"/><path d="M14 98a28 28 0 0 1 56 0z" fill="#B0D382"/><circle cx="80" cy="40" r="14" fill="#1F1F1F"/><path d="M56 96a24 24 0 0 1 48 0z" fill="#1F1F1F"/></svg>`;
  A.article = (size = 140) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><rect x="20" y="22" width="80" height="76" rx="14" fill="#fff" stroke="#E6E4DD" stroke-width="2"/><rect x="30" y="32" width="60" height="24" rx="6" fill="#B0D382"/><g stroke="#1F1F1F" stroke-width="4" stroke-linecap="round" opacity=".8"><path d="M30 68h60M30 80h44"/></g></svg>`;
  A.target = (size = 140) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" fill="#B0D382"/><circle cx="60" cy="60" r="30" fill="#fff"/><circle cx="60" cy="60" r="16" fill="#1F1F1F"/><path d="M60 60l30-30M84 24l8 4 4 8-10-2z" stroke="#1F1F1F" stroke-width="5" stroke-linecap="round" fill="#1F1F1F"/></svg>`;
  A.bell = (size = 140) => `<svg width="${size}" height="${size}" viewBox="0 0 120 120"><path d="M60 18a30 30 0 0 0-30 30v20l-10 14h80L90 68V48a30 30 0 0 0-30-30z" fill="#B0D382"/><path d="M48 90a12 12 0 0 0 24 0" fill="#1F1F1F"/><circle cx="88" cy="28" r="10" fill="#1F1F1F"/></svg>`;
  A.phoneShake = (size = 170) => `<svg width="${size}" height="${size}" viewBox="0 0 140 140"><path d="M22 50c-8 12-8 28 0 40M118 50c8 12 8 28 0 40" stroke="#1F1F1F" stroke-width="6" fill="none" stroke-linecap="round"/><rect x="42" y="16" width="56" height="108" rx="14" fill="#1F1F1F"/><rect x="48" y="26" width="44" height="86" rx="8" fill="#F5F4F0"/>${A_lifebuoyMini()}</svg>`;
  function A_lifebuoyMini() { return `<circle cx="70" cy="68" r="14" fill="none" stroke="#B0D382" stroke-width="8"/><g stroke="#fff" stroke-width="8"><path d="M70 54v4M84 68h-4M70 82v-4M56 68h4"/></g>`; }
  A.island = () => A.tree(10, 200);

  /* иконка-кружок для плиток */
  // цветные иконки инструментов — без плашки, остальные (Lucide) — на мягкой плашке
  A.dotIcon = (ic, bg = 'var(--brand-soft)') => (SJ.isToolIcon(ic)
    ? `<span class="tool-dot">${SJ.toolIcon(ic, 40)}</span>`
    : `<span style="width:44px;height:44px;border-radius:14px;background:${bg};display:grid;place-items:center;flex:none">${SJ.icon(ic)}</span>`);
})();
