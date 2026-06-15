'use strict';

/* ---------------- helpers ---------------- */
const $ = (sel) => document.querySelector(sel);
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let NOW = Date.now();

const RU_MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const RU_DAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

function fmtDate(ms) {
  if (!ms) return '—';
  const d = new Date(ms);
  return `${d.getDate()} ${RU_MONTHS[d.getMonth()]}`;
}
function fmtDayShort(ms) {
  const d = new Date(ms);
  return `${RU_DAYS[d.getDay()]} ${d.getDate()} ${RU_MONTHS[d.getMonth()]}`;
}
function fmtTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
function daysFromNow(ms) {
  return Math.round((ms - NOW) / 86400000);
}
function relDays(ms) {
  const d = daysFromNow(ms);
  if (d < 0) return `${-d} дн. назад`;
  if (d === 0) return 'сегодня';
  if (d === 1) return 'завтра';
  return `через ${d} дн.`;
}

const STAGE_COLORS = {
  'Препрод': '#6b768f',
  'Анонс': '#7aa2ff',
  'Закрытый плейтест': '#b388ff',
  'Открытый плейтест': '#9b7bff',
  'Демо': '#ffc24b',
  'Next Fest': '#ff8bc4',
  'Пре-релиз': '#ff9f43',
  'Релиз': '#4ad991',
  'Поддержка (вышла)': '#4ad991',
};
function stageStyle(stage) {
  const c = STAGE_COLORS[stage] || '#6b768f';
  return `background:${c}22;color:${c};border:1px solid ${c}55`;
}

const AV_COLORS = ['#7aa2ff', '#b388ff', '#4ad991', '#ffc24b', '#ff8bc4', '#ff9f43', '#6bd3ff', '#c0e060'];
function initials(name) {
  const parts = String(name).split(/\s+/).filter(Boolean);
  return ((parts[0] || '')[0] || '') + ((parts[1] || '')[0] || '');
}

/* ---------------- state ---------------- */
let DATA = null;
let producerByEmail = {};
let stageFilter = 'all';

/* ---------------- load ---------------- */
async function load() {
  $('#updated').textContent = 'обновляю…';
  try {
    const res = await fetch('./api/data', { cache: 'no-store' });
    DATA = await res.json();
    NOW = DATA.generatedAt ? new Date(DATA.generatedAt).getTime() : Date.now();
    producerByEmail = {};
    (DATA.producers || []).forEach((p) => { producerByEmail[p.email] = p; });
    render();
  } catch (err) {
    $('#updated').textContent = 'ошибка загрузки';
    console.error(err);
  }
}

/* ---------------- render ---------------- */
function render() {
  const mode = DATA._mode === 'live' ? 'LIVE' : 'снимок';
  const pill = $('#modePill');
  pill.textContent = DATA._mode === 'live' ? '● LIVE' : '○ снимок';
  pill.classList.toggle('live', DATA._mode === 'live');
  $('#footMode').textContent = `режим: ${mode}`;
  const gen = new Date(DATA.generatedAt);
  $('#updated').textContent = `данные на ${fmtDayShort(NOW)}, ${gen.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;

  renderKpis();
  renderPipeline();
  renderMeetings();
  renderProducers();
  renderInbox();
  renderStageFilters();
  renderGames();
  renderSales();
  renderAttention();
}

function renderKpis() {
  const games = DATA.games || [];
  const active = games.filter((g) => g.stage !== 'Поддержка (вышла)');
  const released = games.filter((g) => g.stage === 'Поддержка (вышла)');
  const ms = DATA.milestones || [];
  const releasesSoon = ms.filter((m) => /Релиз/i.test(m.name) && daysFromNow(m.due) >= 0 && daysFromNow(m.due) <= 45);
  const overdueMs = ms.filter((m) => daysFromNow(m.due) < 0);
  const awaiting = (DATA.partnerThreads || []).filter((t) => t.awaitingReply);
  const openTasks = games.reduce((s, g) => s + (g.openTasks || 0), 0);

  const items = [
    { v: active.length, l: 'игр в работе' },
    { v: released.length, l: 'вышло / на поддержке', cls: 'good' },
    { v: releasesSoon.length, l: 'релизов ≤45 дней', cls: releasesSoon.length ? 'warn' : '' },
    { v: overdueMs.length, l: 'просроченных майлстоунов', cls: overdueMs.length ? 'alert' : 'good' },
    { v: awaiting.length, l: 'писем ждут ответа', cls: awaiting.length ? 'warn' : 'good' },
    { v: (DATA.meetings || []).length, l: 'встреч на неделе' },
  ];
  const box = $('#kpis');
  box.innerHTML = '';
  items.forEach((it) => {
    box.appendChild(el('div', `kpi ${it.cls || ''}`, `<div class="v">${it.v}</div><div class="l">${it.l}</div>`));
  });
}

function renderPipeline() {
  const box = $('#pipeline');
  box.innerHTML = '';
  const ms = (DATA.milestones || []).slice().sort((a, b) => a.due - b.due);
  ms.forEach((m) => {
    const d = daysFromNow(m.due);
    const cls = d < 0 ? 'overdue' : d <= 14 ? 'soon' : '';
    const prod = m.producer ? producerByEmail[m.producer] : null;
    const color = STAGE_COLORS[(DATA.games.find((g) => g.name === m.game) || {}).stage] || '#7aa2ff';
    const row = el('div', `pl-row ${cls}`);
    row.innerHTML = `
      <div class="pl-when"><b>${fmtDate(m.due)}</b>${relDays(m.due)}</div>
      <div class="pl-main">
        <span class="pl-game"><span class="dot" style="background:${color}"></span>${esc(m.game)}</span>
        <span class="pl-task">${esc(m.name)}${prod ? ' · ' + esc(prod.short) : ''}</span>
      </div>
      <span class="pl-badge">${esc(m.status)}</span>`;
    box.appendChild(row);
  });
  if (!ms.length) box.appendChild(el('div', 'hint', 'нет данных'));
}

function renderMeetings() {
  const box = $('#meetings');
  box.innerHTML = '';
  const list = (DATA.meetings || []).slice().sort((a, b) => new Date(a.start) - new Date(b.start));
  $('#meetCount').textContent = `${list.length} встреч`;
  let lastDay = '';
  list.forEach((m) => {
    const day = fmtDayShort(new Date(m.start).getTime());
    if (day !== lastDay) {
      box.appendChild(el('div', 'day-label', day));
      lastDay = day;
    }
    const respMap = { needsAction: 'нет ответа', tentative: 'возможно', accepted: '✓', declined: '✕' };
    const node = el('div', 'mt');
    node.innerHTML = `
      <div class="mt-time">${fmtTime(m.start)}</div>
      <div>
        <div class="mt-title">${esc(m.title)}<span class="tag ${m.type}">${m.type === 'company' ? 'компания' : m.type === 'game' ? 'игра' : '1:1'}</span><span class="resp ${m.myResponse}">${respMap[m.myResponse] || ''}</span></div>
        <div class="mt-meta">${m.attendees} уч.${m.meet ? ' · <a href="' + esc(m.meet) + '" target="_blank">meet</a>' : ''}</div>
      </div>`;
    box.appendChild(node);
  });
  if (!list.length) box.appendChild(el('div', 'hint', 'нет встреч'));
}

function renderProducers() {
  const box = $('#producers');
  box.innerHTML = '';
  const gameById = {};
  (DATA.games || []).forEach((g) => { gameById[g.id] = g; });

  (DATA.producers || []).forEach((p, i) => {
    const games = (p.games || []).map((id) => gameById[id]).filter(Boolean);
    const open = games.reduce((s, g) => s + (g.openTasks || 0), 0);
    const nextMs = games
      .map((g) => g.nextMilestone)
      .filter(Boolean)
      .sort((a, b) => a.due - b.due)[0];
    const card = el('div', 'prod');
    const chips = games.map((g) => `<span class="chip">${esc(g.name)}<span class="s">${esc(g.stage)}</span></span>`).join('');
    card.innerHTML = `
      <div class="prod-head">
        <div style="display:flex;align-items:center">
          <span class="av" style="background:${AV_COLORS[i % AV_COLORS.length]}">${esc(initials(p.name))}</span>
          <div><div class="prod-name">${esc(p.short)}</div><div class="prod-role">${esc(p.role)}</div></div>
        </div>
        <div class="prod-stat"><b>${games.length}</b> игр · <b>${open}</b> задач</div>
      </div>
      <div class="prod-games">${chips || '<span class="hint">нет закреплённых игр</span>'}</div>
      ${nextMs ? `<div class="prod-stat" style="margin-top:8px">Ближайший майлстоун: <b>${esc(nextMs.name)}</b> · ${fmtDate(nextMs.due)} (${relDays(nextMs.due)})</div>` : ''}`;
    box.appendChild(card);
  });
}

function renderInbox() {
  const box = $('#inbox');
  box.innerHTML = '';
  const list = (DATA.partnerThreads || []).slice().sort((a, b) => (b.awaitingReply - a.awaitingReply) || (new Date(b.lastDate) - new Date(a.lastDate)));
  $('#inboxCount').textContent = `${list.filter((t) => t.awaitingReply).length} ждут ответа`;
  list.forEach((t) => {
    const node = el('div', `thr ${t.awaitingReply ? 'await' : ''}`);
    const when = new Date(t.lastDate);
    node.innerHTML = `
      <div class="thr-top"><span class="thr-subj">${esc(t.subject)}</span><span class="thr-store">${esc(t.store)}</span></div>
      <div class="thr-sum">${esc(t.summary)}</div>
      <div class="thr-meta">${esc(t.partner)} · ${when.getDate()} ${RU_MONTHS[when.getMonth()]} · ${t.awaitingReply ? '<span class="await-pill">→ нужен ответ</span>' : 'в работе'}</div>`;
    box.appendChild(node);
  });
  if (!list.length) box.appendChild(el('div', 'hint', 'нет тредов'));
}

function renderStageFilters() {
  const box = $('#stageFilters');
  box.innerHTML = '';
  const stages = ['all'].concat(DATA.stages || []);
  stages.forEach((s) => {
    const b = el('div', `fbtn ${stageFilter === s ? 'active' : ''}`, s === 'all' ? 'все' : s);
    b.onclick = () => { stageFilter = s; renderStageFilters(); renderGames(); };
    box.appendChild(b);
  });
}

function renderGames() {
  const box = $('#games');
  box.innerHTML = '';
  const order = (DATA.stages || []);
  let games = (DATA.games || []).slice().sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage));
  if (stageFilter !== 'all') games = games.filter((g) => g.stage === stageFilter);

  games.forEach((g) => {
    const prod = g.producer ? producerByEmail[g.producer] : null;
    const node = el('div', 'game');
    node.innerHTML = `
      <div class="game-top">
        <span class="game-name">${esc(g.name)}</span>
        <span class="game-stage" style="${stageStyle(g.stage)}">${esc(g.stage)}</span>
      </div>
      <div class="game-prod">👤 ${prod ? esc(prod.short) : '<span style="color:var(--txt-faint)">не закреплён</span>'}</div>
      <div class="game-next">${g.nextMilestone ? `🎯 <span class="ml">${esc(g.nextMilestone.name)}</span> · ${fmtDate(g.nextMilestone.due)} <span class="hint">(${relDays(g.nextMilestone.due)})</span>` : '<span class="hint">майлстоун не задан</span>'}</div>
      <div class="game-foot">
        <span class="game-open">${g.openTasks ? g.openTasks + ' откр. задач' : 'нет откр. задач'}</span>
        <a class="mini-link" href="${esc(g.url)}" target="_blank">ClickUp ↗</a>
      </div>`;
    box.appendChild(node);
  });
  if (!games.length) box.appendChild(el('div', 'hint', 'нет игр в этой стадии'));
}

function renderSales() {
  const box = $('#sales');
  box.innerHTML = '';
  (DATA.salesCalendar || []).forEach((s) => {
    const node = el('div', 'sale');
    node.innerHTML = `<div><div class="n">${esc(s.name)}</div><div class="st">${esc(s.status)}</div></div><div class="w">${esc(s.window || (s.date ? fmtDate(s.date) : 'TBD'))}</div>`;
    box.appendChild(node);
  });
}

function renderAttention() {
  const box = $('#attention');
  box.innerHTML = '';
  const list = (DATA.attentionTasks || []).slice().sort((a, b) => a.due - b.due);
  list.forEach((t) => {
    const d = daysFromNow(t.due);
    const node = el('div', `att ${d >= 0 ? 'soon' : ''}`);
    node.innerHTML = `
      <div class="att-name"><a href="${esc(t.url)}" target="_blank">${esc(t.name)}</a></div>
      <div class="att-meta">${esc(t.game)} · ${esc(t.assignee)} · ${fmtDate(t.due)} (${relDays(t.due)}) · ${esc(t.status)}</div>`;
    box.appendChild(node);
  });
  if (!list.length) box.appendChild(el('div', 'hint', 'всё под контролем 🎉'));
}

/* ---------------- boot ---------------- */
$('#refreshBtn').onclick = load;
load();
setInterval(load, 60000); // авто-обновление раз в минуту
