// Ежедневник по методике «Тайм-драйв». Одна страница, данные — в localStorage
// (или в файле, если открыт внутри приложения для Mac), по желанию — на Google Диске.
(() => {
'use strict';
const I18N = window.EZH_I18N;
const CFG = window.EZH_CONFIG || {};
const KEY = 'tdrive-v1';
const root = document.documentElement;
const app = document.getElementById('app');

// ---------- helpers ----------
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = (s) => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const shift = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
let TODAY = iso(new Date());

const NATIVE = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.store);
const STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const post = (n, v) => { try { window.webkit.messageHandlers[n].postMessage(v); } catch (e) { /* not in the Mac app */ } };

// ---------- language ----------
let lang = 'ru';
let L = I18N.ru;
const t = (k, ...a) => {
  const s = k.split('.').reduce((o, p) => (o == null ? o : o[p]), L);
  return typeof s === 'string' ? s.replace(/\{(\d)\}/g, (_, i) => a[i]) : k;
};
const plural = (n, f) => {
  if (lang !== 'ru') return n === 1 ? f[0] : f[1];
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? f[0] : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? f[1] : f[2];
};
const fmt = (s, opts) => new Intl.DateTimeFormat(L.locale, opts).format(parse(s));
const human = (s) => fmt(s, { day: 'numeric', month: 'long' });
const wdLong = (s) => fmt(s, { weekday: 'long' });
const wdShort = (s) => { const w = fmt(s, { weekday: 'short' }); return w.charAt(0).toUpperCase() + w.slice(1).replace('.', ''); };

// ---------- state ----------
function sample(lg) {
  const R = lg === 'ru';
  const x = (ru, en) => (R ? ru : en);
  const ctx = I18N[lg].ctxDefault.slice();
  const t0 = TODAY, y = shift(t0, -1), g1 = uid(), g2 = uid(), f1 = uid();
  return {
    ctx,
    card: x('Через 3 года: своя студия, 2 крупных клиента в год.\nЗдоровье: марафон до конца следующего года.\nСемья: каждое воскресенье — вместе, без телефонов.\nЯзык: английский на уровне свободных переговоров.',
      'In 3 years: my own studio, two big clients a year.\nHealth: a marathon by the end of next year.\nFamily: every Sunday together, phones away.\nLanguage: Spanish good enough to negotiate.'),
    frogs: [
      { id: f1, text: x('Неприятный звонок клиенту о сроках', 'An awkward call to a client about the deadline'), created: shift(t0, -3), eaten: '' },
      { id: uid(), text: x('Разобрать бумаги на столе', 'Sort the papers on my desk'), created: shift(t0, -9), eaten: '' },
      { id: uid(), text: x('Записаться к стоматологу', 'Book the dentist'), created: shift(t0, -2), eaten: '' },
      { id: uid(), text: x('Разобрать почту за неделю', 'Clear a week of email'), created: shift(t0, -6), eaten: y },
    ],
    goals: [
      { id: g1, title: x('Запустить сайт студии', 'Launch the studio website'), why: x('Клиенты должны находить нас сами', 'Clients should find us on their own'), due: shift(t0, 45),
        steps: [{ id: uid(), text: x('Собрать 5 сайтов-образцов', 'Collect 5 example sites'), done: true, date: y }, { id: uid(), text: x('Написать текст главной страницы', 'Write the home page copy'), done: false, date: t0 }, { id: uid(), text: x('Выбрать хостинг и домен', 'Pick hosting and a domain'), done: false, date: '' }] },
      { id: g2, title: x('Пробежать полумарафон', 'Run a half marathon'), why: x('Проверка формы перед марафоном', 'A fitness check before the marathon'), due: shift(t0, 120),
        steps: [{ id: uid(), text: x('Купить беговые кроссовки', 'Buy running shoes'), done: true, date: '' }, { id: uid(), text: x('Пробежка 5 км', 'Run 5 km'), done: false, date: t0 }, { id: uid(), text: x('Пробежка 10 км', 'Run 10 km'), done: false, date: shift(t0, 3) }] },
    ],
    days: {
      [y]: { hard: [{ id: uid(), time: '10:00', text: x('Планёрка', 'Team stand-up'), done: true }], flex: [{ id: uid(), text: x('Отправить счёт ООО «Вектор»', 'Send the invoice to Vector Ltd'), ctx: ctx[3], pri: true, done: false }, { id: uid(), text: x('Забрать посылку', 'Pick up the parcel'), ctx: ctx[4], pri: false, done: true }],
        budget: [], frog: { text: x('Разобрать почту за неделю', 'Clear a week of email'), done: true }, joys: [], memo: x('Разобрал почту — оказалось на час, а не на день.', 'Cleared the email: it took an hour, not a day.') },
      [t0]: { hard: [{ id: uid(), time: '09:30', text: x('Созвон с подрядчиком', 'Call with the contractor'), done: false }, { id: uid(), time: '13:00', text: x('Обед с Анной, кафе на Садовой', 'Lunch with Anna at the corner café'), done: false }, { id: uid(), time: '17:00', text: x('Встреча у начальника: бюджет на квартал', "Boss's office: quarterly budget"), done: false }],
        flex: [{ id: uid(), text: x('Позвонить в банк про карту', 'Call the bank about the card'), ctx: ctx[0], pri: true, done: false }, { id: uid(), text: x('Купить подарок маме', 'Buy a present for Mum'), ctx: ctx[4], pri: false, done: false }, { id: uid(), text: x('Обсудить отпуск в июле', 'Ask about July holiday'), ctx: ctx[5], pri: false, done: false }, { id: uid(), text: x('Ответить Петрову по договору', 'Reply to Peter about the contract'), ctx: ctx[3], pri: true, done: true }],
        budget: [{ id: uid(), time: '11:00', text: x('Квартальный отчёт', 'Quarterly report'), min: 90, done: false }],
        frog: { text: x('Неприятный звонок клиенту о сроках', 'An awkward call to a client about the deadline'), done: false, frogId: f1 },
        joys: [{ id: uid(), text: x('Кофе в любимой кофейне после отчёта', 'Coffee at my favourite place after the report'), done: false }, { id: uid(), text: x('Серия сериала вечером', 'An episode of my show tonight'), done: false }], memo: '' },
    },
  };
}

let S = null;
try { S = NATIVE ? window.__TD_DATA : JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
if (!S || !S.days) {
  const lg = /^ru|^uk|^be|^kk/i.test(navigator.language || '') ? 'ru' : 'en';
  S = sample(lg);
  S.isSample = true;
  S.prefs = { lang: lg };
}
migrate(S);
setLang(S.prefs.lang);

function migrate(s) {
  s.ctx = s.ctx || I18N.ru.ctxDefault.slice();
  s.goals = s.goals || [];
  s.frogs = s.frogs || [];
  s.card = s.card || '';
  s.updatedAt = s.updatedAt || 0;
  const p = (s.prefs = s.prefs || {});
  p.lang = p.lang === 'en' ? 'en' : 'ru';
  p.theme = ['light', 'dark'].includes(p.theme) ? p.theme : 'auto';
  p.collapsed = p.collapsed || {};
  p.allHours = !!p.allHours;
  if (p.remind === undefined) p.remind = s.remind ?? 10;
  p.gEmail = p.gEmail || '';
  p.lastSync = p.lastSync || 0;
  Object.values(s.days).forEach((D) => {
    D.hard = (D.hard || []).map((h) => ({ ...h, dur: h.dur || 60 })); D.flex = D.flex || []; D.budget = D.budget || []; D.joys = D.joys || [];
    D.frog = D.frog || { text: '', done: false }; D.memo = D.memo || '';
  });
}
function setLang(lg) {
  lang = lg === 'en' ? 'en' : 'ru';
  L = I18N[lang];
  root.lang = lang;
  document.title = t('brand');
}

let saveT = 0;
const save = () => { clearTimeout(saveT); saveT = setTimeout(flush, 300); };
function flush() {
  clearTimeout(saveT);
  const j = JSON.stringify(S);
  if (NATIVE) { post('store', j); reminders(); } else { try { localStorage.setItem(KEY, j); } catch (e) { /* storage full or blocked */ } }
}
const touch = () => { delete S.isSample; S.updatedAt = Date.now(); save(); queueSync(); };
const savePrefs = () => save();
window.addEventListener('pagehide', flush);
window.addEventListener('beforeunload', flush);

const day = (d) => S.days[d] || (S.days[d] = { hard: [], flex: [], budget: [], frog: { text: '', done: false }, joys: [], memo: '' });
const find = (arr, id) => arr.find((x) => x.id === id);

// ---------- theme ----------
function applyTheme() {
  const th = S.prefs.theme;
  if (th === 'auto') delete root.dataset.theme; else root.dataset.theme = th;
  const m = document.getElementById('tc');
  if (m) m.setAttribute('content', getComputedStyle(document.body).backgroundColor);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

// ---------- Mac reminders ----------
function reminders() {
  if (!NATIVE) return;
  const lead = S.prefs.remind;
  if (lead < 0 || S.isSample) { post('reminders', []); return; }
  const out = [], now = Date.now();
  Object.keys(S.days).forEach((k) => {
    const D = S.days[k];
    [...D.hard.map((h) => ({ ...h, kind: t('remMeeting') })), ...D.budget.filter((b) => b.time).map((b) => ({ ...b, kind: t('remBudget') }))].forEach((i) => {
      if (i.done || !i.time) return;
      const [h, m] = i.time.split(':').map(Number);
      const d = parse(k); d.setHours(h, m - lead, 0, 0);
      if (d.getTime() > now) out.push({ t: d.getTime(), at: iso(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()), title: i.time + ' · ' + i.text, body: lead ? t('remIn', i.kind, lead) : t('remNow', i.kind) });
    });
  });
  out.sort((a, b) => a.t - b.t);
  post('reminders', out.slice(0, 60).map(({ t: _t, ...r }) => r));
}

// ---------- icons ----------
const ic = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  day: ic('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M8 14h3"/>'),
  week: ic('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8.5 10v10M12 10v10M15.5 10v10"/>'),
  frogs: ic('<circle cx="8" cy="8" r="2.6"/><circle cx="16" cy="8" r="2.6"/><path d="M5.6 9.6C4 11 3.5 12.6 3.5 14c0 3 3.8 5.5 8.5 5.5s8.5-2.5 8.5-5.5c0-1.4-.5-3-2.1-4.4M9 15.5c1.8 1.2 4.2 1.2 6 0"/>'),
  goals: ic('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>'),
  ctx: ic('<path d="M4 12.5V5a1 1 0 0 1 1-1h7.5l8 8-8.5 8.5z"/><circle cx="8.5" cy="8.5" r="1.3"/>'),
  card: ic('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M7.5 9.5h9M7.5 13h6"/>'),
  memo: ic('<path d="M5 4.5h10.5a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 12.5h4"/>'),
  data: ic('<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6"/>'),
  settings: ic('<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4.4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4.4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>'),
  menu: ic('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  close: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
  chev: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  google: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>',
};
const FROG = '<svg viewBox="0 0 58 48" aria-hidden="true"><ellipse cx="29" cy="32" rx="24" ry="14" fill="var(--green)"/><circle cx="17" cy="16" r="9" fill="var(--green)"/><circle cx="41" cy="16" r="9" fill="var(--green)"/><circle cx="17" cy="16" r="5" fill="#fff"/><circle cx="41" cy="16" r="5" fill="#fff"/><circle cx="18" cy="17" r="2.5" fill="#111"/><circle cx="42" cy="17" r="2.5" fill="#111"/><path d="M18 34q11 7 22 0" stroke="#0a3a24" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';

// ---------- building blocks ----------
function sec(key, title, body, { hint = '', count = 0, red = false, open = true } = {}) {
  const c = S.prefs.collapsed[key];
  const closed = c === undefined ? !open : c;
  return `<section class="sec ${closed ? 'closed' : ''} ${red ? 'red' : ''}">
    <button type="button" class="sh" data-a="fold" data-k="${esc(key)}" aria-expanded="${!closed}" title="${esc(t('toggle'))}">${ICON.chev}<h2>${title}</h2>${count ? `<span class="cnt">${count}</span>` : ''}${hint ? `<small>${hint}</small>` : ''}</button>
    <div class="sb">${body}</div></section>`;
}
const addBtn = () => `<button class="btn icon" aria-label="${esc(t('add'))}">+</button>`;
const delBtn = (attrs) => `<button class="del" ${attrs} aria-label="${esc(t('del'))}">×</button>`;
const ck = (attrs, on) => `<input type="checkbox" class="ck" ${attrs} ${on ? 'checked' : ''} aria-label="${esc(t('done'))}">`;
function li(kind, it, extra = '') {
  return `<li class="${it.done ? 'done' : ''} ${it.pri ? 'pri' : ''}">${ck(`data-a="tog" data-k="${kind}" data-id="${it.id}"`, it.done)}<span class="x ed" data-a="edit" data-k="${kind}" data-id="${it.id}">${esc(it.text)}</span><span class="acts">${extra}${delBtn(`data-a="del" data-k="${kind}" data-id="${it.id}"`)}</span></li>`;
}
const steaksFor = (d) => { const r = []; S.goals.forEach((g) => g.steps.forEach((s) => { if (s.date === d) r.push({ g, s }); })); return r; };
const pageHead = (title, sub, right = '') => `<div class="datebar"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${right}</div>`;

// ---------- time grid ----------
const HH = 60; // пикселей на час
const toMin = (x) => { const [h, m] = String(x).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const fromMin = (m) => (m >= 1440 ? '24:00' : pad(Math.floor(m / 60)) + ':' + pad(m % 60));
const span = (s, d) => fromMin(s) + '–' + fromMin(Math.min(s + d, 1440));
function timeline(D, nowMin) {
  const ev = [
    ...D.hard.map((h) => ({ k: 'hard', it: h, s: toMin(h.time), d: h.dur || 60 })),
    ...D.budget.filter((b) => b.time).map((b) => ({ k: 'budget', it: b, s: toMin(b.time), d: b.min || 60 })),
  ].sort((a, b) => a.s - b.s || b.d - a.d);
  // Пересекающиеся встречи встают рядом, в колонки.
  const clusters = []; let cl = [], end = -1;
  ev.forEach((e) => { if (cl.length && e.s >= end) { clusters.push(cl); cl = []; } cl.push(e); end = Math.max(end, e.s + e.d); });
  if (cl.length) clusters.push(cl);
  clusters.forEach((c) => { const cols = []; c.forEach((e) => { let i = cols.findIndex((x) => x <= e.s); if (i < 0) { i = cols.length; cols.push(0); } cols[i] = e.s + e.d; e.col = i; }); c.forEach((e) => { e.n = cols.length; }); });
  let lo = 0, hi = 24;
  if (!S.prefs.allHours) {
    const nowH = nowMin >= 0 ? Math.floor(nowMin / 60) : null;
    lo = Math.min(8, ...ev.map((e) => Math.floor(e.s / 60)), ...(nowH !== null ? [nowH] : []));
    hi = Math.min(24, Math.max(19, ...ev.map((e) => Math.ceil((e.s + e.d) / 60)), ...(nowH !== null ? [nowH + 1] : [])));
  }
  let lines = '';
  for (let h = lo; h <= hi; h++) lines += `<div class="tl-h" style="top:${(h - lo) * HH}px">${h < hi ? `<span>${pad(h)}:00</span>` : ''}</div>`;
  const now = nowMin >= 0 && nowMin >= lo * 60 && nowMin <= hi * 60 ? `<div class="tl-now" style="top:${(nowMin / 60 - lo) * HH}px"></div>` : '';
  const blocks = ev.map((e) => {
    const top = (e.s / 60 - lo) * HH, hgt = Math.max((e.d / 60) * HH, 24);
    return `<div class="tl-ev ${e.k === 'budget' ? 'bud' : ''} ${e.it.done ? 'done' : ''} ${hgt < 46 ? 'short' : ''}" data-k="${e.k}" data-id="${e.it.id}" data-s="${e.s}" data-d="${e.d}" style="top:${top}px;height:${hgt}px;left:calc(${e.col} * 100% / ${e.n});width:calc(100% / ${e.n} - 4px);--lines:${Math.max(1, Math.floor((hgt - 14) / 20))}">
      <div class="rz rz-t" data-rz="t"></div>
      ${ck(`data-a="tog" data-k="${e.k}" data-id="${e.it.id}"`, e.it.done)}
      <div class="tl-tx"><span class="t" data-rz="m" title="${esc(t('dragHint'))}">${span(e.s, e.d)}</span> <span class="x ed" data-a="edit" data-k="${e.k}" data-id="${e.it.id}">${esc(e.it.text)}</span></div>
      <div class="rz rz-b" data-rz="b"></div></div>`;
  }).join('');
  return `<div class="tl" data-lo="${lo}" style="height:${(hi - lo) * HH}px">${lines}<div class="tl-area" data-a="tlempty">${now}${blocks}</div></div>`;
}

// ---------- views ----------
let cur = TODAY, ctxSel = '', view = 'day', armed = '';

function viewDay() {
  const D = day(cur);
  const nowH = cur === TODAY ? new Date().getHours() : -1;
  const prev = S.days[shift(cur, -1)];
  const left = prev ? [...prev.flex, ...prev.budget].filter((x) => !x.done && !x.moved) : [];
  const items = [...D.hard.map((h) => ({ ...h, k: 'hard' })), ...D.budget.filter((b) => b.time).map((b) => ({ ...b, k: 'budget' }))];
  const nowMin = cur === TODAY ? new Date().getHours() * 60 + new Date().getMinutes() : -1;
  const st = steaksFor(cur);
  const all = [...D.hard, ...D.flex, ...D.budget], dn = all.filter((x) => x.done).length;
  const tip = L.tips[Math.floor(parse(cur).getTime() / 864e5) % L.tips.length];
  const frogOpts = S.frogs.filter((f) => !f.eaten && f.id !== D.frog.frogId);
  const undone = (a) => a.filter((x) => !x.done).length;
  const nh = Math.min(Math.max(nowH + 1, 8), 22);

  const hardBody = `${timeline(D, nowMin)}${items.length ? '' : `<p class="empty">${t('noHard')}</p>`}
    <button type="button" class="linkbtn" data-a="hours">${S.prefs.allHours ? t('busyHours') : t('allHours')}</button>
    <form class="add" data-f="hard"><input type="time" id="h-time" required value="${pad(nh)}:00" aria-label="${esc(t('time'))}"><input type="text" id="h-text" placeholder="${esc(t('hardPh'))}" required>${addBtn()}</form>`;
  const flexBody = `<ul class="list">${D.flex.length ? D.flex.slice().sort((a, b) => (b.pri - a.pri) || (a.done - b.done)).map((f) => li('flex', f, `<span class="tag">${esc(f.ctx || '—')}</span><button class="star ${f.pri ? 'on' : ''}" data-a="pri" data-id="${f.id}" aria-label="${esc(t('priority'))}">★</button>`)).join('') : `<li class="empty">${t('flexEmpty')}</li>`}</ul>
    <form class="add" data-f="flex"><input type="text" id="f-text" placeholder="${esc(t('flexPh'))}" required><select id="f-ctx" aria-label="${esc(t('ctxLabel'))}">${S.ctx.map((c) => `<option>${esc(c)}</option>`).join('')}</select>${addBtn()}</form>`;
  const budBody = `<ul class="list">${D.budget.length ? D.budget.map((b) => li('budget', b, `${b.time ? `<span class="when">${esc(b.time)}</span>` : ''}<span class="tag min">${b.min} ${t('min')}</span>`)).join('') : `<li class="empty">${t('budgetEmpty')}</li>`}</ul>
    <form class="add" data-f="budget"><input type="text" id="b-text" placeholder="${esc(t('taskPh'))}" required><input type="number" id="b-min" min="5" step="5" value="60" aria-label="${esc(t('minutes'))}"><input type="time" id="b-time" aria-label="${esc(t('whenOpt'))}">${addBtn()}</form>`;
  const stBody = `<ul class="list">${st.length ? st.map(({ g, s }) => `<li class="${s.done ? 'done' : ''}">${ck(`data-a="step" data-g="${g.id}" data-id="${s.id}"`, s.done)}<span class="x ed" data-a="edit" data-k="step" data-g="${g.id}" data-id="${s.id}">${esc(s.text)}</span><span class="acts"><span class="tag min">${esc(g.title)}</span></span></li>`).join('') : `<li class="empty">${t('steaksEmpty')}</li>`}</ul>
    ${S.goals.length ? `<form class="add" data-f="steak"><select id="s-goal" aria-label="${esc(t('goalLabel'))}">${S.goals.map((g) => `<option value="${g.id}">${esc(g.title)}</option>`).join('')}</select><input type="text" id="s-text" placeholder="${esc(t('steakPh'))}" required>${addBtn()}</form>` : `<p class="empty">${t('needGoal')}</p>`}`;
  const joyBody = `<ul class="list">${D.joys.length ? D.joys.map((j) => li('joys', j)).join('') : `<li class="empty">${t('joysEmpty')}</li>`}</ul>
    <form class="add" data-f="joys"><input type="text" id="j-text" placeholder="${esc(t('joyPh'))}" required>${addBtn()}</form>`;

  return `
  <div class="datebar">
    <div><h1>${human(cur)}</h1><div class="sub">${wdLong(cur)}${cur === TODAY ? ' · ' + t('today') : ''}</div></div>
    <div class="stats"><span>${t('doneOf', `<b>${dn}</b>`, all.length)}</span><span>${t('priLeft', `<b>${D.flex.filter((f) => f.pri && !f.done).length}</b>`)}</span></div>
    <div class="dnav"><button class="btn icon" data-a="go" data-n="-1" aria-label="${esc(t('prevDay'))}">←</button><button class="btn grow" data-a="today">${t('todayBtn')}</button><button class="btn icon" data-a="go" data-n="1" aria-label="${esc(t('nextDay'))}">→</button><input type="date" class="btn grow" id="pick" value="${cur}" aria-label="${esc(t('pickDate'))}"></div>
  </div>
  ${S.isSample ? `<div class="carry"><span>${t('sampleNote')}</span><button class="btn" data-a="clear">${t('clearStart')}</button></div>` : ''}
  ${left.length ? `<div class="carry"><span>${t('carryText', `<b>${left.length}</b>`)}</span><button class="btn pri" data-a="carry">${cur === TODAY ? t('carryToday') : t('carryTo', human(cur))}</button></div>` : ''}
  <div class="spread">
    <section class="page">${sec('hard', t('hard'), hardBody, { hint: t('hardHint'), count: undone(D.hard), red: true })}</section>
    <section class="page">
      <div class="frog ${D.frog.done ? 'eaten' : ''}">${FROG}<div><div class="lbl">${t('frogLbl')}</div>
        <div class="frow">${ck('data-a="frog"', D.frog.done).replace(t('done'), t('frogEaten'))}<input type="text" id="frog" value="${esc(D.frog.text)}" placeholder="${esc(t('frogPh'))}"></div>
        ${frogOpts.length ? `<select id="frog-pick" aria-label="${esc(t('frogPick'))}"><option value="">${t('frogPick')} (${frogOpts.length})</option>${frogOpts.map((f) => `<option value="${f.id}">${esc(f.text)}</option>`).join('')}</select>` : ''}</div></div>
      ${sec('flex', t('flex'), flexBody, { hint: t('flexHint'), count: undone(D.flex) })}
      ${sec('budget', t('budget'), budBody, { hint: t('budgetHint'), count: undone(D.budget), open: D.budget.length > 0 })}
      ${sec('steaks', t('steaks'), stBody, { hint: t('steaksHint'), count: st.filter((x) => !x.s.done).length, open: st.length > 0 })}
    </section>
  </div>
  <div class="row2">
    <div class="card">${sec('joys', t('joys'), joyBody, { count: undone(D.joys), open: D.joys.length > 0 })}</div>
    <div class="card">${sec('memo', t('nav.memo'), `<textarea id="memo" placeholder="${esc(t('memoPh'))}">${esc(D.memo)}</textarea>`, { hint: t('memoHint'), open: !!D.memo || cur === TODAY })}</div>
  </div>
  <div class="tip"><svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="10" r="7" fill="none" stroke="var(--gold)" stroke-width="2"/><path d="M9 20h6M10 23h4" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"/></svg><div><b>${t('tipOfDay')}: ${esc(tip[0])}</b>${esc(tip[1])}</div></div>
  <p class="note">${t('noteEnter')} ${NATIVE ? t('noteNative') : t('noteStorage')}</p>`;
}

function viewWeek() {
  const d = parse(cur), mon = shift(cur, -((d.getDay() + 6) % 7));
  const cols = [];
  for (let i = 0; i < 7; i++) {
    const k = shift(mon, i), D = S.days[k] || { hard: [], flex: [], budget: [], frog: {} };
    const it = [
      ...D.hard.slice().sort((a, b) => a.time.localeCompare(b.time)).map((h) => `<div class="i h ${h.done ? 'dn' : ''}">${span(toMin(h.time), h.dur || 60)} ${esc(h.text)}</div>`),
      ...(D.frog && D.frog.text ? [`<div class="i g ${D.frog.done ? 'dn' : ''}">${t('frogPrefix')}${esc(D.frog.text)}</div>`] : []),
      ...D.budget.map((b) => `<div class="i b ${b.done ? 'dn' : ''}">${esc(b.text)} · ${b.min}${t('minShort')}</div>`),
      ...D.flex.map((f) => `<div class="i ${f.done ? 'dn' : ''}">${f.pri ? '★ ' : ''}${esc(f.text)}</div>`),
    ];
    cols.push(`<button type="button" class="wd ${k === TODAY ? 'today' : ''}" data-a="open" data-d="${k}"><h3>${wdShort(k)} <span>${parse(k).getDate()}</span></h3>${it.join('') || '<div class="empty">—</div>'}</button>`);
  }
  return pageHead(t('nav.week'), `${human(mon)} — ${human(shift(mon, 6))}`,
    `<div class="dnav"><button class="btn icon" data-a="go" data-n="-7" aria-label="${esc(t('prevWeek'))}">←</button><button class="btn grow" data-a="today">${t('thisWeek')}</button><button class="btn icon" data-a="go" data-n="7" aria-label="${esc(t('nextWeek'))}">→</button></div>`)
    + `<div class="week">${cols.join('')}</div><p class="note">${t('weekNote')}</p>`;
}

function viewFrogs() {
  const todayFrog = day(TODAY).frog;
  const waiting = S.frogs.filter((f) => !f.eaten).sort((a, b) => a.created.localeCompare(b.created));
  const eaten = [
    ...S.frogs.filter((f) => f.eaten).map((f) => ({ text: f.text, date: f.eaten })),
    ...Object.keys(S.days).filter((k) => { const F = S.days[k].frog; return F && F.done && F.text && !F.frogId; }).map((k) => ({ text: S.days[k].frog.text, date: k })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);
  const w = (f) => { const n = Math.max(0, daysBetween(f.created, TODAY)); return t('waiting', n + ' ' + plural(n, L.days)); };
  return pageHead(t('nav.frogs'), t('frogsSub'))
    + `<div class="row2" style="margin-top:0"><div class="card">${sec('frogs-wait', t('frogsWaiting'), `<ul class="list">${waiting.length ? waiting.map((f) => `<li>${ck(`data-a="frogdone" data-id="${f.id}"`, false)}<span class="x"><span class="ed" data-a="edit" data-k="frogitem" data-id="${f.id}">${esc(f.text)}</span><br><span class="when">${w(f)}</span></span><span class="acts">${todayFrog.frogId === f.id ? `<span class="tag green">${t('isTodayFrog')}</span>` : `<button class="btn sm" data-a="mkfrog" data-id="${f.id}" title="${esc(t('makeFrogFull'))}">${t('makeFrog')}</button>`}${delBtn(`data-a="frogdel" data-id="${f.id}"`)}</span></li>`).join('') : `<li class="empty">${t('frogsEmpty')}</li>`}</ul>
      <form class="add" data-f="frog"><input type="text" id="fr-text" placeholder="${esc(t('frogAddPh'))}" required>${addBtn()}</form>`, { count: waiting.length })}</div>
      <div class="card">${sec('frogs-eaten', t('frogsEaten'), `<ul class="list">${eaten.length ? eaten.map((e) => `<li class="done"><span class="x">${esc(e.text)}</span><span class="when">${t('eatenOn', human(e.date))}</span></li>`).join('') : `<li class="empty">${t('eatenEmpty')}</li>`}</ul>`, { count: eaten.length, open: eaten.length > 0 })}</div></div>`;
}

const goalsTabs = (on) => `<div class="seg subtabs" role="tablist"><button role="tab" class="${on === 'goals' ? 'on' : ''}" data-a="nav" data-v="goals">${t('subGoals')}</button><button role="tab" class="${on === 'steaks' ? 'on' : ''}" data-a="nav" data-v="steaks">${t('subSteaks')}</button></div>`;

function viewGoals() {
  const many = S.goals.length > 1;
  const cards = S.goals.map((g, i) => {
    const d = g.steps.filter((s) => s.done).length, p = g.steps.length ? Math.round((d / g.steps.length) * 100) : 0;
    const body = `${g.why ? `<p class="why">${esc(g.why)}</p>` : ''}
      <div class="stats"><span>${t('eatenPct', `<b>${p}</b>`)}</span>${g.due ? `<span>${t('until', human(g.due))}</span>` : ''}</div><div class="bar"><i style="width:${p}%"></i></div>
      <ul class="list">${g.steps.map((s) => `<li class="${s.done ? 'done' : ''}">${ck(`data-a="step" data-g="${g.id}" data-id="${s.id}"`, s.done)}<span class="x ed" data-a="edit" data-k="step" data-g="${g.id}" data-id="${s.id}">${esc(s.text)}</span><span class="acts"><input type="date" class="datein" data-a="sdate" data-g="${g.id}" data-id="${s.id}" value="${s.date}" aria-label="${esc(t('stepDate'))}">${delBtn(`data-a="sdel" data-g="${g.id}" data-id="${s.id}"`)}</span></li>`).join('')}</ul>
      <form class="add" data-f="step" data-g="${g.id}"><input type="text" placeholder="${esc(t('newSteak'))}" required>${addBtn()}</form>
      <p style="margin:12px 0 0;display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-a="edit" data-k="goal" data-id="${g.id}">${t('edit')}</button><button class="btn sm red" data-a="gdel" data-g="${g.id}">${armed === 'g' + g.id ? t('confirmAgain') : t('delGoal')}</button></p>`;
    return `<div class="card goal">${sec('g:' + g.id, esc(g.title), body, { hint: t('ofN', d, g.steps.length), open: !many || i === 0 })}</div>`;
  }).join('');
  return pageHead(t('nav.goals'), t('goalsSub')) + goalsTabs('goals')
    + (S.goals.length ? '' : `<p class="empty">${t('noGoals')}</p>`)
    + `<div class="grid">${cards}<div class="card"><h2>${t('newGoal')}</h2><form class="add" data-f="goal" style="flex-direction:column"><input type="text" id="g-title" placeholder="${esc(t('goalPh'))}" required><input type="text" id="g-why" placeholder="${esc(t('whyPh'))}"><label class="sub" style="font-size:14px">${t('due')} <input type="date" id="g-due" class="field"></label><button class="btn pri">${t('addGoal')}</button></form></div></div>
      <p class="note">${t('dateNote')}</p>`;
}

function viewSteaks() {
  const all = [];
  S.goals.forEach((g) => g.steps.forEach((s) => all.push({ g, s })));
  const groups = [
    ['overdue', t('grpOverdue'), 'red', all.filter(({ s }) => !s.done && s.date && s.date < TODAY)],
    ['today', t('grpToday'), '', all.filter(({ s }) => !s.done && s.date === TODAY)],
    ['later', t('grpLater'), '', all.filter(({ s }) => !s.done && s.date > TODAY).sort((a, b) => a.s.date.localeCompare(b.s.date))],
    ['nodate', t('grpNoDate'), '', all.filter(({ s }) => !s.done && !s.date)],
    ['done', t('grpDone'), 'green', all.filter(({ s }) => s.done)],
  ];
  const row = ({ g, s }) => `<li class="${s.done ? 'done' : ''}">${ck(`data-a="step" data-g="${g.id}" data-id="${s.id}"`, s.done)}<span class="x ed" data-a="edit" data-k="step" data-g="${g.id}" data-id="${s.id}">${esc(s.text)}</span><span class="acts"><span class="tag min">${esc(g.title)}</span>${!s.done && s.date !== TODAY ? `<button class="btn sm" data-a="steaktoday" data-g="${g.id}" data-id="${s.id}">${t('toToday')}</button>` : ''}<input type="date" class="datein" data-a="sdate" data-g="${g.id}" data-id="${s.id}" value="${s.date}" aria-label="${esc(t('stepDate'))}"></span></li>`;
  const body = all.length ? groups.filter((gr) => gr[3].length).map(([k, title, cls, items]) => `<div class="card">${sec('st:' + k, `<span class="group-h ${cls}" style="margin:0">${title}</span>`, `<ul class="list">${items.map(row).join('')}</ul>`, { count: items.length, open: k !== 'done' })}</div>`).join('') : `<p class="empty">${t('noSteaks')}</p>`;
  return pageHead(t('nav.goals'), t('goalsSub')) + goalsTabs('steaks') + body;
}

function viewCtx() {
  const open = [];
  Object.keys(S.days).sort().forEach((k) => S.days[k].flex.forEach((f) => { if (!f.done && !f.moved) open.push({ k, f }); }));
  const cnt = (c) => open.filter((o) => o.f.ctx === c).length;
  const shown = open.filter((o) => !ctxSel || o.f.ctx === ctxSel);
  return pageHead(t('nav.ctx'), t('ctxSub'))
    + `<div class="ctxbar"><button class="chip ${!ctxSel ? 'on' : ''}" data-a="csel" data-c="">${t('all')} ${open.length}</button>${S.ctx.map((c) => `<button class="chip ${c === ctxSel ? 'on' : ''}" data-a="csel" data-c="${esc(c)}">${esc(c)} ${cnt(c)}</button>`).join('')}</div>
    <div class="card"><ul class="list">${shown.length ? shown.map(({ k, f }) => `<li>${ck(`data-a="ctog" data-d="${k}" data-id="${f.id}"`, false)}<span class="x">${f.pri ? '<b>★ </b>' : ''}${esc(f.text)}</span><span class="acts"><span class="tag">${esc(f.ctx)}</span><span class="when">${k === TODAY ? t('today') : human(k)}</span></span></li>`).join('') : `<li class="empty">${t('ctxEmpty')}</li>`}</ul></div>
    <div class="card">${sec('ctx-list', t('ctxList'), `<div class="ctxbar">${S.ctx.map((c) => `<span class="chip">${esc(c)} <button class="del" data-a="cdel" data-c="${esc(c)}" aria-label="${esc(t('delCtx'))}">×</button></span>`).join('')}</div>
      <form class="add" data-f="ctx"><input type="text" id="c-new" placeholder="${esc(t('ctxPh'))}" required>${addBtn()}</form>`, { open: false })}</div>`;
}

function viewCard() {
  return pageHead(t('cardTitle'), t('cardSub'))
    + `<div class="card"><textarea id="card" style="min-height:300px;font-size:18px;line-height:1.6" placeholder="${esc(t('cardPh'))}">${esc(S.card)}</textarea></div>
    <div class="grid" style="margin-top:16px">${S.goals.map((g) => `<a class="card" href="#goals" style="text-decoration:none;color:inherit"><b>${esc(g.title)}</b><div class="note" style="margin-top:4px">${t('steaksAhead', g.steps.filter((s) => !s.done).length)}</div></a>`).join('')}</div>`;
}

function viewMemo() {
  const ks = Object.keys(S.days).filter((k) => S.days[k].memo || (S.days[k].frog && S.days[k].frog.done && S.days[k].frog.text)).sort().reverse();
  return pageHead(t('nav.memo'), t('memoSub'))
    + `<div class="card">${ks.length ? ks.map((k) => { const D = S.days[k]; return `<div class="memo"><span class="d">${human(k)}</span> <span class="when">${wdLong(k)}</span>${D.frog && D.frog.done && D.frog.text ? `<p style="color:var(--green)">${t('frogEatenMemo', esc(D.frog.text))}</p>` : ''}${D.memo ? `<p>${esc(D.memo)}</p>` : ''}</div>`; }).join('') : `<p class="empty">${t('memoEmpty')}</p>`}</div>`;
}

function viewData() {
  const rem = NATIVE ? `<div class="card"><h2>${t('remTitle')}</h2><p>${t('remText')}</p><div class="add"><select id="remind" class="field">${L.remOpts.map(([v, l]) => `<option value="${v}" ${S.prefs.remind === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn" data-a="ntest">${t('remTest')}</button></div><p class="note">${t('remNote')}</p></div>` : '';
  return pageHead(t('nav.data'), t('dataSub')) + rem
    + `<div class="row2" ${rem ? '' : 'style="margin-top:0"'}><div class="card"><h2>${t('saveCopy')}</h2><p>${t('saveCopyText')}</p><div class="add"><button class="btn pri" data-a="exp">${t('download')}</button><button class="btn" data-a="copy">${t('copyText')}</button></div><textarea id="dump" readonly style="margin-top:10px;font-size:13px;min-height:90px"></textarea></div>
    <div class="card"><h2>${t('restore')}</h2><p>${t('restoreText')}</p><div class="add"><input type="file" id="imp" accept=".json,application/json"></div><textarea id="paste" placeholder="${esc(t('pastePh'))}" style="margin-top:10px;font-size:13px;min-height:90px"></textarea><div class="add"><button class="btn" data-a="restore">${t('restoreBtn')}</button></div><p id="msg" class="note"></p></div></div>
    <div class="card" style="margin-top:18px"><h2>${t('startOver')}</h2><p>${t('startOverText')}</p><button class="btn red" data-a="wipe">${armed === 'wipe' ? t('wipeConfirm') : t('wipe')}</button></div>`;
}

const themeSeg = () => `<div class="seg" role="group" aria-label="${esc(t('theme'))}">${[['auto', t('themeAuto')], ['light', t('themeLight')], ['dark', t('themeDark')]].map(([v, l]) => `<button type="button" class="${S.prefs.theme === v ? 'on' : ''}" data-a="theme" data-v="${v}">${l}</button>`).join('')}</div>`;
const langSeg = () => `<div class="seg" role="group" aria-label="${esc(t('lang'))}"><button type="button" class="${lang === 'ru' ? 'on' : ''}" data-a="lang" data-v="ru">Русский</button><button type="button" class="${lang === 'en' ? 'on' : ''}" data-a="lang" data-v="en">English</button></div>`;

function accountCard() {
  if (NATIVE) return `<div class="card"><h2>${t('account')}</h2><p class="sub">${t('nativeNoGoogle')}</p></div>`;
  const status = G.status ? `<p class="status ${G.err ? 'err' : ''}">${esc(G.status)}</p>` : (S.prefs.lastSync ? `<p class="status">${t('lastSync', new Intl.DateTimeFormat(L.locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(S.prefs.lastSync)))}</p>` : '');
  if (!CFG.googleClientId) return `<div class="card"><h2>${t('account')}</h2><p>${t('syncText')}</p><button class="gbtn" disabled style="opacity:.55">${ICON.google}${t('signIn')}</button><p class="status">${t('notConfigured')}</p></div>`;
  if (S.prefs.gEmail) return `<div class="card"><h2>${t('account')}</h2><p>${t('signedAs', `<b>${esc(S.prefs.gEmail)}</b>`)}</p><p class="sub">${t('syncText')}</p><div class="add"><button class="btn pri" data-a="gsync">${t('syncNow')}</button><button class="btn" data-a="gout">${t('signOut')}</button></div>${status}</div>`;
  return `<div class="card"><h2>${t('account')}</h2><p>${t('syncText')}</p><button class="gbtn" data-a="gin">${ICON.google}${t('signIn')}</button>${status}</div>`;
}

function viewSettings() {
  const inst = NATIVE ? '' : `<div class="card"><h2>${t('install')}</h2>${STANDALONE ? `<p>${t('installed')}</p>` : `<p>${t('installText')}</p>${deferredInstall ? `<button class="btn pri" data-a="install">${t('installBtn')}</button>` : ''}`}</div>`;
  return pageHead(t('nav.settings'), '')
    + `<div class="row2" style="margin-top:0"><div class="card"><div class="setrow"><b>${t('theme')}</b>${themeSeg()}</div><div class="setrow"><b>${t('lang')}</b>${langSeg()}</div></div>${accountCard()}</div>
    <div class="row2">${inst}</div>`;
}

// ---------- shell: nav, tab bar, drawer ----------
const NAV = ['day', 'week', 'frogs', 'goals', 'ctx', 'card', 'memo', 'data', 'settings'];
const TABS = ['day', 'week', 'frogs', 'goals'];
const navOn = (v) => (view === 'steaks' && v === 'goals') || view === v;
function renderShell() {
  document.getElementById('brand').innerHTML = esc(t('brand')).replace(/^(.*)$/, '$1<span>·</span>');
  document.getElementById('topnav').innerHTML = NAV.filter((v) => v !== 'data' && v !== 'settings').map((v) => `<a href="#${v}" class="${navOn(v) ? 'on' : ''}">${t('nav.' + v)}</a>`).join('');
  document.getElementById('menubtn').innerHTML = `${ICON.menu}<span class="lbl">${t('nav.menu')}</span>`;
  document.getElementById('menubtn').setAttribute('aria-label', t('nav.menu'));
  document.getElementById('tabbar').innerHTML = TABS.map((v) => `<a href="#${v}" class="${navOn(v) ? 'on' : ''}">${ICON[v]}<span>${t('nav.' + v)}</span></a>`).join('')
    + `<button type="button" data-a="menu" class="${['ctx', 'card', 'memo', 'data', 'settings'].includes(view) ? 'on' : ''}">${ICON.menu}<span>${t('nav.menu')}</span></button>`;
  document.getElementById('panel').innerHTML = `<div class="panel-top"><b style="font-size:18px">${t('nav.menu')}</b><button class="btn icon" data-a="menuclose" aria-label="${esc(t('close'))}">${ICON.close}</button></div>
    <h3>${t('menuSections')}</h3><nav class="mlist">${NAV.map((v) => `<a href="#${v}" class="${navOn(v) ? 'on' : ''}">${ICON[v]}${t('nav.' + v)}</a>`).join('')}</nav>
    <h3>${t('theme')}</h3>${themeSeg()}<h3>${t('lang')}</h3>${langSeg()}`;
}
const drawer = document.getElementById('drawer');
function menu(open) { drawer.hidden = !open; if (open) drawer.querySelector('[data-a=menuclose]')?.focus(); }
drawer.addEventListener('click', (e) => { if (e.target === drawer) menu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !drawer.hidden) menu(false); });

const VIEWS = { day: viewDay, week: viewWeek, frogs: viewFrogs, goals: viewGoals, steaks: viewSteaks, ctx: viewCtx, card: viewCard, memo: viewMemo, data: viewData, settings: viewSettings };
function render() {
  app.innerHTML = (VIEWS[view] || viewDay)();
  renderShell();
  const dump = document.getElementById('dump');
  if (dump) dump.value = JSON.stringify(S);
}
function route() {
  const h = location.hash.slice(1);
  view = VIEWS[h] ? h : 'day';
  armed = '';
  menu(false);
  render();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
const go = (v) => { if (location.hash === '#' + v) route(); else location.hash = v; };

let toastT = 0;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2200);
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const a = el.dataset.a, D = day(cur);
  if (el.tagName === 'INPUT' && el.type === 'date') return;
  const done = () => { touch(); render(); };
  if (suppressClick) { e.preventDefault(); return; }
  switch (a) {
    case 'edit': e.preventDefault(); openEdit(el.dataset.k, el.dataset.id, el.dataset.g); return;
    case 'tlempty': {
      if (e.target.closest('.tl-ev')) return;
      const lo = +el.closest('.tl').dataset.lo, y = e.clientY - el.getBoundingClientRect().top;
      const m = Math.max(0, Math.min(1425, lo * 60 + Math.floor((y / HH) * 4) * 15));
      const ti = document.getElementById('h-time'), tx = document.getElementById('h-text');
      if (ti && tx) { ti.value = fromMin(m); tx.focus(); tx.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      return;
    }
    case 'eclose': closeEdit(); return;
    case 'edel': if (armed !== 'edel') { armed = 'edel'; el.textContent = t('confirmAgain'); return; } deleteEdited(); return;
    case 'menu': menu(true); return;
    case 'menuclose': menu(false); return;
    case 'nav': go(el.dataset.v); return;
    case 'fold': { const k = el.dataset.k, sEl = el.closest('.sec'); const closed = !sEl.classList.contains('closed'); S.prefs.collapsed[k] = closed; sEl.classList.toggle('closed', closed); el.setAttribute('aria-expanded', String(!closed)); savePrefs(); return; }
    case 'hours': S.prefs.allHours = !S.prefs.allHours; savePrefs(); render(); return;
    case 'theme': S.prefs.theme = el.dataset.v; applyTheme(); savePrefs(); render(); return;
    case 'lang': S.prefs.lang = el.dataset.v; setLang(el.dataset.v); savePrefs(); reminders(); render(); return;
    case 'go': cur = shift(cur, +el.dataset.n); render(); return;
    case 'today': cur = TODAY; render(); return;
    case 'open': cur = el.dataset.d; go('day'); return;
    case 'tog': { const it = find(D[el.dataset.k], el.dataset.id); it.done = !it.done; done(); return; }
    case 'del': D[el.dataset.k] = D[el.dataset.k].filter((x) => x.id !== el.dataset.id); done(); return;
    case 'pri': { const it = find(D.flex, el.dataset.id); it.pri = !it.pri; done(); return; }
    case 'frog': { D.frog.done = !D.frog.done; const f = D.frog.frogId && find(S.frogs, D.frog.frogId); if (f) f.eaten = D.frog.done ? cur : ''; done(); return; }
    case 'step': { const g = find(S.goals, el.dataset.g), s = find(g.steps, el.dataset.id); s.done = !s.done; done(); return; }
    case 'steaktoday': { const g = find(S.goals, el.dataset.g); find(g.steps, el.dataset.id).date = TODAY; done(); return; }
    case 'sdel': { const g = find(S.goals, el.dataset.g); g.steps = g.steps.filter((s) => s.id !== el.dataset.id); done(); return; }
    case 'gdel': if (armed !== 'g' + el.dataset.g) { armed = 'g' + el.dataset.g; render(); return; } S.goals = S.goals.filter((g) => g.id !== el.dataset.g); armed = ''; done(); return;
    case 'frogdone': { const f = find(S.frogs, el.dataset.id); f.eaten = TODAY; const T = day(TODAY); if (T.frog.frogId === f.id) T.frog.done = true; done(); toast(t('frogEaten')); return; }
    case 'frogdel': S.frogs = S.frogs.filter((f) => f.id !== el.dataset.id); done(); return;
    case 'mkfrog': { const f = find(S.frogs, el.dataset.id); day(TODAY).frog = { text: f.text, done: false, frogId: f.id }; done(); toast(t('isTodayFrog') + ': ' + f.text); return; }
    case 'carry': { const p = S.days[shift(cur, -1)]; ['flex', 'budget'].forEach((k) => p[k].forEach((x) => { if (!x.done && !x.moved) { x.moved = true; D[k].push({ ...x, id: uid(), moved: false }); } })); done(); return; }
    case 'clear': { const p = S.prefs; S = { ctx: L.ctxDefault.slice(), card: '', goals: [], frogs: [], days: {}, prefs: p }; migrate(S); done(); return; }
    case 'csel': ctxSel = el.dataset.c; render(); return;
    case 'ctog': { const it = find(S.days[el.dataset.d].flex, el.dataset.id); it.done = true; done(); return; }
    case 'cdel': S.ctx = S.ctx.filter((c) => c !== el.dataset.c); if (ctxSel === el.dataset.c) ctxSel = ''; done(); return;
    case 'exp': exportData(); return;
    case 'copy': { const d = document.getElementById('dump'); d.select(); (navigator.clipboard ? navigator.clipboard.writeText(d.value) : Promise.reject()).then(() => toast(t('copied')), () => { try { document.execCommand('copy'); toast(t('copied')); } catch (er) { /* user can copy by hand */ } }); return; }
    case 'restore': load(document.getElementById('paste').value); return;
    case 'wipe': if (armed !== 'wipe') { armed = 'wipe'; render(); return; } { const p = S.prefs; S = { ctx: L.ctxDefault.slice(), card: '', goals: [], frogs: [], days: {}, prefs: p }; migrate(S); armed = ''; done(); } return;
    case 'ntest': post('notifyTest', ''); return;
    case 'install': if (deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.finally(() => { deferredInstall = null; render(); }); } return;
    case 'gin': googleSync(true); return;
    case 'gsync': googleSync(true); return;
    case 'gout': googleSignOut(); return;
    default:
  }
});
function load(txt) {
  const m = () => document.getElementById('msg');
  try {
    const o = JSON.parse(txt);
    if (!o.days || !o.goals) throw new Error('shape');
    const p = S.prefs; S = o; delete S.isSample; S.prefs = { ...(o.prefs || {}), ...p }; migrate(S); touch(); render();
    m().textContent = t('restored');
  } catch (e) { m().textContent = t('badBackup'); }
}
function exportData() {
  const txt = JSON.stringify(S, null, 1);
  if (NATIVE) { post('export', txt); return; }
  const b = new Blob([txt], { type: 'application/json' });
  const l = document.createElement('a');
  l.href = URL.createObjectURL(b); l.download = 'ezhednevnik-' + TODAY + '.json';
  document.body.append(l); l.click(); l.remove();
  setTimeout(() => URL.revokeObjectURL(l.href), 5000);
}
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'pick' && el.value) { cur = el.value; render(); return; }
  if (el.id === 'imp' && el.files[0]) { el.files[0].text().then(load); return; }
  if (el.id === 'remind') { S.prefs.remind = +el.value; savePrefs(); reminders(); return; }
  if (el.dataset.a === 'sdate') { const g = find(S.goals, el.dataset.g); find(g.steps, el.dataset.id).date = el.value; touch(); if (view === 'steaks') render(); return; }
  if (el.id === 'frog') { const F = day(cur).frog; F.text = el.value.trim(); F.frogId = null; touch(); return; }
  if (el.id === 'frog-pick' && el.value) { const f = find(S.frogs, el.value); day(cur).frog = { text: f.text, done: false, frogId: f.id }; touch(); render(); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'memo') { day(cur).memo = e.target.value; touch(); }
  if (e.target.id === 'card') { S.card = e.target.value; touch(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'frog') { e.preventDefault(); e.target.blur(); } });
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target, k = f.dataset.f, D = day(cur), v = (id) => document.getElementById(id).value.trim();
  if (k === 'edit') { saveEdit(); return; }
  if (k === 'hard') { if (!v('h-text')) return; D.hard.push({ id: uid(), time: v('h-time'), dur: 60, text: v('h-text'), done: false }); }
  if (k === 'flex') { if (!v('f-text')) return; D.flex.push({ id: uid(), text: v('f-text'), ctx: v('f-ctx'), pri: false, done: false }); }
  if (k === 'budget') { if (!v('b-text')) return; D.budget.push({ id: uid(), text: v('b-text'), min: Math.max(5, +v('b-min') || 60), time: v('b-time'), done: false }); }
  if (k === 'joys') { if (!v('j-text')) return; D.joys.push({ id: uid(), text: v('j-text'), done: false }); }
  if (k === 'steak') { if (!v('s-text')) return; find(S.goals, v('s-goal')).steps.push({ id: uid(), text: v('s-text'), done: false, date: cur }); }
  if (k === 'step') { const i = f.querySelector('input'); if (!i.value.trim()) return; find(S.goals, f.dataset.g).steps.push({ id: uid(), text: i.value.trim(), done: false, date: '' }); }
  if (k === 'goal') { if (!v('g-title')) return; const g = { id: uid(), title: v('g-title'), why: v('g-why'), due: v('g-due'), steps: [] }; S.goals.push(g); S.prefs.collapsed['g:' + g.id] = false; }
  if (k === 'frog') { if (!v('fr-text')) return; S.frogs.push({ id: uid(), text: v('fr-text'), created: TODAY, eaten: '' }); }
  if (k === 'ctx') { const c = v('c-new'); if (c && !S.ctx.includes(c)) S.ctx.push(c); }
  touch();
  const focus = f.querySelector('input[type=text]')?.id;
  render();
  if (focus) document.getElementById(focus)?.focus();
});

// ---------- editing ----------
const modal = document.getElementById('modal');
let E = null;
function editTarget() {
  if (!E) return null;
  const D = day(E.date);
  if (E.kind === 'hard' || E.kind === 'budget' || E.kind === 'flex' || E.kind === 'joys') return find(D[E.kind], E.id);
  if (E.kind === 'step') { const g = find(S.goals, E.g); return g && find(g.steps, E.id); }
  if (E.kind === 'frogitem') return find(S.frogs, E.id);
  if (E.kind === 'goal') return find(S.goals, E.id);
  return null;
}
const fld = (label, html) => `<label class="fl"><span>${label}</span>${html}</label>`;
function openEdit(kind, id, g) {
  E = { kind, id, g, date: cur };
  const it = editTarget();
  if (!it) { E = null; return; }
  armed = '';
  const txt = (v) => fld(t('fText'), `<input type="text" id="e-text" class="field" value="${esc(v)}" required>`);
  const date = (v, opt) => fld(t('fDate'), `<input type="date" id="e-date" class="field" value="${esc(v)}" ${opt ? '' : 'required'}>`);
  let body = '';
  if (kind === 'hard') {
    const s0 = toMin(it.time), d0 = it.dur || 60;
    body = txt(it.text) + date(cur) + `<div class="frow2">${fld(t('fStart'), `<input type="time" id="e-start" class="field" value="${esc(it.time)}" required>`)}${fld(t('fEnd'), `<input type="time" id="e-end" class="field" value="${fromMin(Math.min(s0 + d0, 1439))}" required>`)}</div>`;
  } else if (kind === 'budget') {
    body = txt(it.text) + date(cur) + `<div class="frow2">${fld(t('fMin'), `<input type="number" id="e-min" class="field" min="5" step="5" value="${it.min}">`)}${fld(t('fTimeOpt'), `<input type="time" id="e-time" class="field" value="${esc(it.time || '')}">`)}</div>`;
  } else if (kind === 'flex') {
    const opts = [...new Set([...S.ctx, it.ctx].filter(Boolean))];
    body = txt(it.text) + date(cur) + fld(t('ctxLabel'), `<select id="e-ctx" class="field">${opts.map((c) => `<option ${c === it.ctx ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`)
      + `<label class="fcheck"><input type="checkbox" class="ck" id="e-pri" ${it.pri ? 'checked' : ''}> ${t('fPri')}</label>`;
  } else if (kind === 'joys' || kind === 'frogitem') {
    body = txt(it.text);
  } else if (kind === 'step') {
    body = txt(it.text) + fld(t('goalLabel'), `<select id="e-goal" class="field">${S.goals.map((x) => `<option value="${x.id}" ${x.id === g ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select>`) + date(it.date || '', true);
  } else if (kind === 'goal') {
    body = fld(t('goalPh'), `<input type="text" id="e-text" class="field" value="${esc(it.title)}" required>`) + fld(t('whyPh'), `<input type="text" id="e-why" class="field" value="${esc(it.why || '')}">`) + fld(t('due'), `<input type="date" id="e-due" class="field" value="${esc(it.due || '')}">`);
  }
  document.getElementById('mpanel').innerHTML = `<form data-f="edit"><div class="panel-top"><b style="font-size:19px">${t('kinds.' + kind)}</b><button type="button" class="btn icon" data-a="eclose" aria-label="${esc(t('close'))}">${ICON.close}</button></div>
    ${body}<p class="mbtns"><button type="button" class="btn red" data-a="edel">${t('del')}</button><span style="flex:1"></span><button type="button" class="btn" data-a="eclose">${t('cancel')}</button><button class="btn pri">${t('save')}</button></p></form>`;
  modal.hidden = false;
  const first = document.getElementById('e-text');
  if (first && matchMedia('(pointer: fine)').matches) first.focus();
}
function closeEdit() { modal.hidden = true; E = null; armed = ''; }
modal.addEventListener('click', (e) => { if (e.target === modal) closeEdit(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeEdit(); });
function moveToDay(kind, it, to) {
  if (!to || to === E.date) return;
  const from = day(E.date);
  from[kind] = from[kind].filter((x) => x.id !== it.id);
  day(to)[kind].push(it);
}
function saveEdit() {
  const it = editTarget();
  if (!it) { closeEdit(); return; }
  const v = (id) => { const x = document.getElementById(id); return x ? x.value.trim() : ''; };
  const text = v('e-text');
  if (!text) return;
  const k = E.kind;
  if (k === 'goal') { it.title = text; it.why = v('e-why'); it.due = v('e-due'); }
  else it.text = text;
  if (k === 'hard') {
    const s0 = toMin(v('e-start')); let e0 = toMin(v('e-end'));
    if (e0 <= s0) e0 = 1440;
    it.time = v('e-start'); it.dur = Math.max(15, e0 - s0);
    moveToDay('hard', it, v('e-date'));
  }
  if (k === 'budget') { it.min = Math.max(5, +v('e-min') || it.min); it.time = v('e-time'); moveToDay('budget', it, v('e-date')); }
  if (k === 'flex') { it.ctx = v('e-ctx'); it.pri = document.getElementById('e-pri').checked; moveToDay('flex', it, v('e-date')); }
  if (k === 'step') {
    it.date = v('e-date');
    const to = v('e-goal');
    if (to && to !== E.g) { const a = find(S.goals, E.g), b = find(S.goals, to); a.steps = a.steps.filter((x) => x.id !== it.id); b.steps.push(it); }
  }
  if (k === 'frogitem') { const T = day(TODAY).frog; if (T.frogId === it.id) T.text = text; }
  closeEdit(); touch(); render();
}
function deleteEdited() {
  const k = E.kind, D = day(E.date);
  if (k === 'hard' || k === 'budget' || k === 'flex' || k === 'joys') D[k] = D[k].filter((x) => x.id !== E.id);
  if (k === 'step') { const g = find(S.goals, E.g); g.steps = g.steps.filter((x) => x.id !== E.id); }
  if (k === 'frogitem') S.frogs = S.frogs.filter((x) => x.id !== E.id);
  if (k === 'goal') S.goals = S.goals.filter((x) => x.id !== E.id);
  closeEdit(); touch(); render();
}

// ---------- stretching meetings with a finger or the mouse ----------
// Верхний край меняет начало, нижний — конец, время-«ручка» сдвигает встречу целиком. Шаг — 15 минут.
let drag = null, suppressClick = false;
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('[data-rz]');
  const ev = h && h.closest('.tl-ev');
  if (!ev || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault();
  try { h.setPointerCapture(e.pointerId); } catch (er) { /* old browser */ }
  drag = { el: ev, mode: h.dataset.rz, y: e.clientY, s: +ev.dataset.s, d: +ev.dataset.d, lo: +ev.closest('.tl').dataset.lo, k: ev.dataset.k, id: ev.dataset.id };
  drag.ns = drag.s; drag.nd = drag.d; drag.moved = false;
  ev.classList.add('dragging');
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  e.preventDefault();
  const dm = Math.round((((e.clientY - drag.y) / HH) * 60) / 15) * 15;
  let s0 = drag.s, d0 = drag.d;
  if (drag.mode === 'b') d0 = Math.max(15, Math.min(drag.d + dm, 1440 - s0));
  else if (drag.mode === 't') { s0 = Math.max(0, Math.min(drag.s + dm, drag.s + drag.d - 15)); d0 = drag.s + drag.d - s0; }
  else s0 = Math.max(0, Math.min(drag.s + dm, 1440 - d0));
  if (s0 === drag.ns && d0 === drag.nd) return;
  drag.ns = s0; drag.nd = d0; drag.moved = true;
  const el = drag.el;
  el.style.top = ((s0 / 60 - drag.lo) * HH) + 'px';
  el.style.height = Math.max((d0 / 60) * HH, 24) + 'px';
  el.querySelector('.t').textContent = span(s0, d0);
  if (navigator.vibrate) { try { navigator.vibrate(4); } catch (er) { /* not allowed */ } }
}, { passive: false });
function endDrag() {
  if (!drag) return;
  const d = drag; drag = null;
  d.el.classList.remove('dragging');
  if (!d.moved) return;
  const D = day(cur), it = find(D[d.k], d.id);
  if (it) {
    it.time = fromMin(d.ns);
    if (d.k === 'hard') it.dur = d.nd; else it.min = d.nd;
  }
  suppressClick = true; setTimeout(() => { suppressClick = false; }, 60);
  touch(); render();
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);

// ---------- install prompt (Android / desktop Chrome) ----------
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if (view === 'settings') render(); });

// ---------- Google Drive sync ----------
// Записи лежат в одном файле в скрытой папке приложения на Google Диске
// (appDataFolder): пользователь его не видит, другие приложения — тоже.
const G = { token: '', exp: 0, status: '', err: false, busy: false };
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata openid email';
const FILE = 'ezhednevnik.json';
function loadGis() {
  return new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.oauth2) { res(); return; }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error('network'));
    document.head.append(s);
  });
}
async function getToken(interactive) {
  if (G.token && Date.now() < G.exp - 60000) return G.token;
  if (!interactive) throw new Error('expired');
  await loadGis();
  return new Promise((res, rej) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: CFG.googleClientId, scope: SCOPE, hint: S.prefs.gEmail || undefined,
      callback: (r) => { if (r.error) { rej(new Error(r.error)); return; } G.token = r.access_token; G.exp = Date.now() + (+r.expires_in || 3600) * 1000; res(G.token); },
      error_callback: (er) => rej(new Error(er && er.type ? er.type : 'popup')),
    });
    client.requestAccessToken({ prompt: S.prefs.gEmail ? '' : 'consent' });
  });
}
async function api(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + G.token, ...(opts.headers || {}) } });
  if (r.status === 401) { G.token = ''; throw new Error('expired'); }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r;
}
async function googleSync(interactive) {
  if (NATIVE || !CFG.googleClientId || G.busy) return;
  G.busy = true; G.err = false; G.status = t('syncing'); if (view === 'settings') render();
  try {
    await getToken(interactive);
    if (!S.prefs.gEmail) {
      const u = await (await api('https://www.googleapis.com/oauth2/v3/userinfo')).json();
      S.prefs.gEmail = u.email || 'Google';
    }
    const q = encodeURIComponent(`name='${FILE}'`);
    const list = await (await api(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)`)).json();
    const id = list.files && list.files[0] && list.files[0].id;
    let remote = null;
    if (id) remote = await (await api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).json();
    const localNewer = !S.isSample && (!remote || (S.updatedAt || 0) > (remote.updatedAt || 0));
    if (remote && remote.days && !localNewer && (remote.updatedAt || 0) !== (S.updatedAt || 0)) {
      const p = S.prefs; S = remote; S.prefs = { ...(remote.prefs || {}), ...p }; migrate(S);
    } else if (localNewer) {
      if (!S.updatedAt) S.updatedAt = Date.now();
      const body = JSON.stringify(S);
      if (id) await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
      else {
        const fd = new FormData();
        fd.append('metadata', new Blob([JSON.stringify({ name: FILE, parents: ['appDataFolder'] })], { type: 'application/json' }));
        fd.append('file', new Blob([body], { type: 'application/json' }));
        await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', body: fd });
      }
    }
    S.prefs.lastSync = Date.now(); G.status = '';
  } catch (e) {
    G.err = true;
    G.status = e.message === 'expired' ? t('syncAgain') : t('syncErr', e.message);
  } finally {
    G.busy = false; save(); render();
  }
}
let syncT = 0;
function queueSync() {
  if (!S.prefs.gEmail || !G.token || Date.now() > G.exp - 60000) return;
  clearTimeout(syncT); syncT = setTimeout(() => googleSync(false), 2500);
}
function googleSignOut() {
  try { if (G.token && window.google) google.accounts.oauth2.revoke(G.token, () => {}); } catch (e) { /* already signed out */ }
  G.token = ''; G.exp = 0; G.status = ''; S.prefs.gEmail = ''; S.prefs.lastSync = 0; savePrefs(); render();
}

// ---------- Mac app hooks ----------
window.tdFlush = flush;
window.tdExport = exportData;
window.tdGo = (v) => { if (v === 'today') { cur = TODAY; go('day'); } else go(v); };
window.tdGoDay = (n) => { cur = shift(cur, n); if (view !== 'day') go('day'); else render(); };

// ---------- start ----------
let lastH = new Date().getHours();
setInterval(() => {
  const busy = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (busy) return;
  const nowDay = iso(new Date());
  if (nowDay !== TODAY) { if (cur === TODAY) cur = nowDay; TODAY = nowDay; render(); return; }
  const h = new Date().getHours();
  if (h !== lastH) { lastH = h; if (view === 'day') render(); }
}, 60000);
applyTheme();
route();
if (NATIVE) reminders();
if (!NATIVE && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* not supported */ }
})();
