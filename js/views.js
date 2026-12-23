import { OWNERS, SEGMENTS, segmentById, ownerById, price, logicText } from '../data/engine.js';
import { DSPS, ACCOUNTS } from '../data/seed.js';
import { need } from './calc.js';
import { html, icon, loader, t, num, money, listText, time, fmtDate, day, dayKey, fromKey, lastUpdate, getLang } from './ui.js';
import * as m from './model.js';

const { ui } = m;
const GREEN = '#077A5F', GREY = '#66716D';
const on = (cond, attr) => cond ? html([attr]) : '';
const chip = text => html`<span class="chip">${text}</span>`;
const has = (text, q) => text.toLowerCase().includes(q.trim().toLowerCase());

/* ---------- Common parts ---------- */
function header() {
  const acc = ACCOUNTS.find(a => a.id === m.app.accountId), stub = html`<span>PLACEHOLDER</span>`;
  return html`<header class="top"><div class="top-l"><div class="logo">LOGO</div><nav class="nav">${stub}${stub}<a href="#/">${t('navCombined')}</a>${stub}${stub}</nav></div>
<div class="top-r"><label class="pill"><input type="text" placeholder="${t('globalSearch')}" aria-label="${t('globalSearch')}">${icon('search')}</label>
<div class="langs" role="group" aria-label="${t('language')}">${['en', 'ua'].map(l => html`<button type="button" data-act="lang" data-v="${l}" aria-pressed="${getLang() === l ? 'true' : 'false'}">${l.toUpperCase()}</button>`)}</div>
<button type="button" class="user" data-act="pop" data-pop="user" aria-haspopup="true" aria-expanded="${ui.pop?.id === 'user' ? 'true' : 'false'}">${icon('user', '#FFFFFF')}${acc.name}</button></div></header>`;
}

function toggle(item, size) {
  const locked = item.status === 'locked' || size?.below, isOn = item.status === 'on' && !locked;
  const b = html`<button type="button" class="switch" role="switch" aria-checked="${isOn ? 'true' : 'false'}" aria-label="${t('colStatus')}: ${item.name}" data-act="toggle" data-id="${item.id}" ${on(locked, 'disabled')}><i></i>${locked && icon('lock', GREY, 11, 3)}</button>`;
  return locked ? html`<span class="tipbox" tabindex="0" data-tip="${t('lockedHint')}">${b}</span>` : b;
}

export function pageView() {
  const r = m.app.route;
  return html`<div class="app">${header()}${r.name === 'table' ? tableView() : formView()}</div>`;
}

/* ---------- Table ---------- */
const usersCell = r => {
  if (!r.size) return loader();
  if (r.size.below) return html`<span class="strong red">&lt; 100</span>`;
  const c = r.item.change;
  return html`<span class="strong">${num(r.size.size)}</span>${c !== null && html` <span class="small" style="color:${c > 0 ? GREEN : c < 0 ? '#B93227' : GREY}">${c > 0 ? '+' : ''}${c}%</span>`}`;
};
const statCell = (r, v, text) => !r.size ? loader() : html`<span class="${v ? '' : 'zero'}">${text}</span>`;
const ACT_COLOR = { used: GREEN, never: '#855400', not24: '#855400', off: GREY, below: '#B93227' };

const dateCell = ms => html`<span class="muted">${fmtDate(new Date(ms))}</span>`;
const COLS = {
  id: { w: 6, label: 'colId', sort: true, cell: r => html`<span class="muted">${r.item.id}</span>` },
  segment: { w: 16.5, label: 'colSegment', sort: true, filter: true, cell: r => html`<a href="#/edit/${r.item.id}" title="${r.item.name}">${r.item.name}</a>` },
  status: { w: 4.5, label: 'colStatus', sort: true, cell: r => toggle(r.item, r.size) },
  activity: { w: 10, label: 'colActivity', sort: true, filter: true, cell: r => html`<span style="color:${ACT_COLOR[r.act]}">${m.activityText(r)}</span>` },
  owners: { w: 18, label: 'colOwners', filter: true, cell: r => { const names = r.owners.map(o => ownerById(o).name); return html`<span class="owners">${names.map(chip)}${names.length > 1 && html`<span class="chip" tabindex="0" data-tip="${names.join(', ')}">+${names.length}</span>`}</span>`; } },
  created: { w: 7, label: 'colCreated', sort: true, cell: r => dateCell(r.item.createdAt) },
  modified: { w: 7, label: 'colModified', sort: true, cell: r => dateCell(r.item.modifiedAt) },
  users: { w: 10, label: 'colUsers', sort: true, right: true, cell: usersCell },
  cpm: { w: 6, label: 'colCpm', sort: true, right: true, cell: r => money(r.cpm) },
  requests: { w: 7, label: 'colRequests', sort: true, right: true, cell: r => html`<span class="${r.requests ? '' : 'zero'}">${num(r.requests)}</span>` },
  matches: { w: 6, label: 'colMatches', sort: true, right: true, cell: r => statCell(r, r.matches, num(r.matches)) },
  rate: { w: 6, label: 'colRate', sort: true, right: true, tip: 'rateHint', cell: r => statCell(r, r.matches, r.matches ? (r.rate * 100).toFixed(2) + '%' : '0%') }
};
/* Every owner is in the page; the ones that do not fit the column are hidden behind "+N". */
export function fitOwners() {
  const rows = [...document.querySelectorAll('.owners')].filter(r => r.children.length > 1);
  rows.forEach(r => { [...r.children].forEach(c => { c.hidden = false; }); r.lastElementChild.textContent = '+' + (r.children.length - 1); });
  const GAP = 4, plan = rows.map(r => {   // measure everything first, then change the page
    const w = [...r.children].map(c => c.getBoundingClientRect().width + GAP), more = w.pop(), room = r.getBoundingClientRect().width + GAP;
    if (w.reduce((a, b) => a + b, 0) <= room) return w.length;
    let n = 0, used = more;
    while (used + w[n] <= room) used += w[n++];
    return Math.max(1, n);
  });
  rows.forEach((r, i) => {
    const chips = [...r.children], more = chips.pop();
    chips.forEach((c, k) => { c.hidden = k >= plan[i]; });
    more.hidden = plan[i] === chips.length;
    more.textContent = '+' + (chips.length - plan[i]);
  });
}
const colName = id => t(COLS[id].label);
/* Right-aligned columns are metrics. A vertical line separates them from the descriptive columns, in any preset. */
const cellClass = (id, i, cols) => (COLS[id].right ? 'r' : '') + (i && !COLS[id].right !== !COLS[cols[i - 1]].right ? ' split' : '');

function th(id, i, cols) {
  const c = COLS[id], sort = m.currentSort(), s = sort.col === id ? sort.dir : null, active = !!ui.filters[id], name = colName(id);
  const label = c.sort
    ? html`<button type="button" data-act="sort" data-col="${id}" data-f="sort-${id}" ${c.tip ? html`data-tip="${t(c.tip)}"` : html`title="${t((s ? s === 'asc' : m.firstDir(id) === 'desc') ? 'sortDesc' : 'sortAsc')}"`}>${name}${s && icon(s === 'asc' ? 'sortAsc' : 'sortDesc', GREEN, 12)}</button>`
    : name;
  const filter = c.filter && html`<button type="button" data-act="pop" data-pop="filter:${id}" aria-label="${t('filterBy', { name })}" aria-haspopup="true" aria-expanded="${ui.pop?.id === 'filter:' + id ? 'true' : 'false'}">${icon('filter', GREEN, 14, 2, active ? GREEN : 'none')}</button>`;
  return html`<th scope="col" class="${cellClass(id, i, cols)}" style="width:${(c.w / cols.reduce((a, x) => a + COLS[x].w, 3) * 100).toFixed(2)}%" ${on(s, `aria-sort="${s === 'asc' ? 'ascending' : 'descending'}"`)}><span class="th">${label}${filter}</span></th>`;
}

function tableView() {
  if (!m.app.state.items.length) return html`<main class="list" data-k="empty"><h1>${t('title')}</h1><section class="empty"><h2>${t('emptyTitle')}</h2><p class="muted">${t('emptyText')}</p><a class="btn main" href="#/new">${t('newCombined')}</a></section></main>`;
  const rows = m.visibleRows(), cols = m.activeCols(), pages = Math.max(1, Math.ceil(rows.length / 10));
  ui.page = Math.min(ui.page, pages - 1);
  const from = ui.page * 10, shown = rows.slice(from, from + 10), range = m.rangeText();
  const preset = t('preset', { name: m.presetLabel() });
  return html`<main class="list" data-k="table"><div class="head"><h1>${t('title')}</h1><a class="btn main" href="#/new">${t('newCombined')}</a></div>
<div class="bar"><div><label class="pill" style="width:260px"><input type="text" maxlength="100" value="${ui.q}" data-in="q" placeholder="${t('searchTable')}" aria-label="${t('searchTable')}">${icon('search')}</label>
<button type="button" class="pill" style="width:220px" data-act="pop" data-pop="preset" aria-haspopup="true" aria-expanded="${ui.pop?.id === 'preset' ? 'true' : 'false'}"><span>${preset}</span>${icon('down')}</button></div>
<div><span class="upd">${icon('refresh', GREEN)}${t('recalculated', { time: time(lastUpdate()) })}</span>
<button type="button" class="pill" style="width:240px" data-act="pop" data-pop="cal" aria-label="${t('period', { range })}" aria-haspopup="true" aria-expanded="${ui.pop?.id === 'cal' ? 'true' : 'false'}"><span>${range}</span>${icon('calendar')}</button></div></div>
<div class="tbl"><table class="t ${cols.length < 8 ? 'few' : ''}"><thead><tr>${cols.map(th)}<th scope="col" class="r" style="width:3%"><span class="th"><button type="button" class="ico" style="margin:-6px 0" data-act="pop" data-pop="preset:gear" aria-label="${t('colActions')}. ${t('presetColumns')}" title="${t('presetColumns')}" aria-haspopup="true">${icon('gear')}</button></span></th></tr></thead>
<tbody>${shown.length ? shown.map(r => html`<tr class="${ui.newId === r.item.id ? 'new' : ''}">${cols.map((id, i) => id === 'segment' ? html`<th scope="row" class="${cellClass(id, i, cols)}">${COLS[id].cell(r)}</th>` : html`<td class="${cellClass(id, i, cols)}">${COLS[id].cell(r)}</td>`)}<td><span class="end"><a class="ico" href="#/new?from=${r.item.id}" title="${t('duplicate')}" aria-label="${t('duplicate')}: ${r.item.name}">${icon('copy', GREEN)}</a></span></td></tr>`) : html`<tr><td class="none" colspan="${cols.length + 1}">${t('noResults')}</td></tr>`}</tbody></table>
${rows.length > 0 && html`<div class="pages"><button type="button" class="ico" data-act="page" data-d="-1" aria-label="${t('previousPage')}" ${on(!ui.page, 'disabled')}>${icon('left', ui.page ? GREEN : GREY)}</button>${t('pages', { from: from + 1, to: from + shown.length, total: rows.length })}<button type="button" class="ico" data-act="page" data-d="1" aria-label="${t('nextPage')}" ${on(ui.page >= pages - 1, 'disabled')}>${icon('right', ui.page < pages - 1 ? GREEN : GREY)}</button></div>`}</div></main>`;
}

/* ---------- Create and edit ---------- */
function groupView(g, i) {
  const n = i + 1, inc = g.type === 'include', size = g.segments.length ? need('union', g.segments) : null;
  return html`<section class="group"><div class="head"><div><button type="button" class="type ${g.type}" data-act="pop" data-pop="type:${g.uid}" aria-label="${t('groupType')} ${n}: ${inc ? 'Include' : 'Exclude'}" aria-haspopup="true" aria-expanded="${ui.pop?.id === 'type:' + g.uid ? 'true' : 'false'}">${inc ? 'Include' : 'Exclude'}${icon('down', inc ? GREEN : '#B93227', 14)}</button><h3>${t('group', { n })}</h3><span class="small muted">${t(inc ? 'includeHint' : 'excludeHint')}</span></div>
<div><span>${size === null ? '' : size === undefined ? loader() : t('usersInGroup', { n: num(size) })}</span><button type="button" class="ico" data-act="del-group" data-uid="${g.uid}" aria-label="${t('deleteGroup', { n })}">${icon('trash', GREY)}</button></div></div>
${g.segments.length > 0 && html`<div>${g.segments.map((id, k) => { const s = segmentById(id); return html`${k > 0 && html`<div class="or">OR</div>`}<div class="seg"><span>${chip(ownerById(s.owner).name)}</span><span>${s.name}</span><span>${num(s.size)}</span><span>${money(s.cpm)}</span><button type="button" class="ico" data-act="del-seg" data-uid="${g.uid}" data-id="${id}" aria-label="${t('remove', { name: s.name })}">${icon('x', GREY)}</button></div>`; })}</div>`}
<div><button type="button" class="link" data-act="picker" data-uid="${g.uid}">${icon('plus', GREEN)}${t('addSegments')}</button></div></section>`;
}

function dspView(f) {
  const found = DSPS.filter(d => has(d, f.dspQ));
  return html`<div id="dsp"><div class="dsp ${f.dsps.length ? 'has' : ''} ${f.dspOpen ? 'open' : ''}" data-act="dsp-open"><span class="tags">${f.dsps.length ? f.dsps.map(d => html`<span class="tag">${d}<button type="button" class="ico" data-act="del-dsp" data-v="${d}" aria-label="${t('remove', { name: d })}">${icon('x', GREEN)}</button></span>`) : t('selectDsps')}</span><button type="button" class="ico" id="dsp-btn" data-act="dsp-open" aria-label="${t('selectDsps')}" aria-expanded="${f.dspOpen ? 'true' : 'false'}">${icon('down')}</button></div>
${f.dspOpen && html`<div class="menu dsplist"><label class="find"><input type="text" id="dsp-q" maxlength="100" value="${f.dspQ}" data-in="dspQ" placeholder="${t('searchDsp')}" aria-label="${t('searchDsp')}">${icon('search')}</label>${found.length ? found.map(d => html`<label class="opt"><input type="checkbox" data-ch="dsp" data-v="${d}" ${on(f.dsps.includes(d), 'checked')}><span>${d}</span></label>`) : html`<div class="nothing">${t('noResults')}</div>`}</div>`}
<p class="hint">${t('accessHint')}</p></div>`;
}

function resultView(f) {
  const ready = m.hasInclude(f.groups), res = ready ? need('result', f.groups) : null;
  const top = v => html`<h2>${t('result')}</h2><div><div class="small muted">${t('resultUsers')}</div>${v}</div>`;
  if (!ready) return html`<aside class="card" aria-live="polite">${top(html`<div class="big zero">0</div>`)}<div class="note">${icon('refresh', GREEN)}${t(f.groups.some(g => g.type === 'include') ? 'resultEmpty' : 'needInclude')}</div><div class="line"></div><div class="between"><h3>${t('cpm')}</h3><span class="mid zero">$0.00</span></div></aside>`;
  const p = price(f.groups), below = res?.below, v = (k, sign = '') => res ? (res[k] ? sign : '') + num(res[k]) : loader();
  return html`<aside class="card" aria-live="polite">${top(html`<div class="big ${below ? 'red' : ''}">${!res ? loader(true) : below ? '< 100' : num(res.size)}</div>`)}
${below ? html`<div class="alert" role="alert">${icon('warn', '#B93227')}<span>${t('below100')}</span></div><div class="line"></div>` : html`<div class="note">${icon('refresh', GREEN)}${t('resultLive')}</div><div class="line"></div>
<div class="between"><span class="muted">${t('inAll')}</span><span>${v('included')}</span></div><div class="between"><span class="muted">${t('excluded')}</span><span>${v('excluded', '-')}</span></div><div class="between strong"><span>${t('combinedSegment')}</span><span>${v('size')}</span></div><div class="line"></div>`}
<div class="between"><h3>${t('cpm')}</h3><span class="mid">${p.max ? t('upTo', { price: money(p.max) }) : t('free')}</span></div>
${p.perOwner.map(o => html`<div class="between">${chip(ownerById(o.owner).name)}<span>${money(o.cpm)}</span></div>`)}
<p class="small muted">${t('cpmHint')}</p><div class="line"></div><h3>${t('logic')}</h3><p class="muted">${logicText(f.groups)}</p></aside>`;
}

function formView() {
  const f = ui.form, item = f.id && m.itemById(f.id), page = t(item ? 'editCombined' : 'newCombined'), live = item ? m.liveDsps(item) : [], taken = m.nameTaken(f), ok = m.canSave(f);
  return html`<nav class="crumbs" aria-label="${t('breadcrumbs')}"><a href="#/">${t('title')}</a>${icon('right', GREY)}<span>${page}</span></nav>
<main data-k="form-${f.key}"><div class="title"><h1>${item ? item.name : page}</h1>${item && html`<span class="muted">${item.id}</span>${toggle(item, need('result', item.groups))}`}</div>
<div class="cols"><div class="left">${live.length > 0 && html`<div class="live" role="note">${icon('info', '#855400')}<span>${t('liveWarning', { dsps: listText(live) })}</span></div>`}
<section class="card"><h2>${t('general')}</h2><div class="field"><label for="name">${t('segmentName')} *</label><div><input type="text" class="text" id="name" maxlength="100" autocomplete="off" value="${f.name}" data-in="name" placeholder="${t('namePlaceholder')}" aria-required="true" aria-invalid="${taken ? 'true' : 'false'}" aria-describedby="name-err"><p class="hint red" id="name-err" role="alert" ${on(!taken, 'hidden')}>${taken && t('nameTaken')}</p></div></div></section>
<section class="card"><div class="head"><h2>${t('logicTitle')}</h2><span class="small muted">${t('logicHint')}</span></div>${f.groups.map((g, i) => html`${i > 0 && html`<div class="and"><span>AND</span></div>`}${groupView(g, i)}`)}<div><button type="button" class="link" data-act="add-group">${icon('plus', GREEN)}${t('addGroup')}</button></div></section>
<section class="card"><h2>${t('access')}</h2><div class="field"><span class="lab">${t('dsps')} *</span>${dspView(f)}</div></section></div>${resultView(f)}</div></main>
<div class="foot"><button type="button" class="btn main" data-act="save" ${on(!ok, 'disabled')}>${t(item ? 'save' : 'create')}</button>${item && html`<button type="button" class="btn" data-act="save" data-stay="1" ${on(!ok, 'disabled')}>${t('apply')}</button>`}<a class="btn" href="#/">${t('cancel')}</a></div>`;
}

/* ---------- Pop-ups ---------- */
export function modalView() {
  const d = ui.modal;
  if (!d) return '';
  return { picker: pickerView, save: saveView, off: offView }[d.type](d);
}
const small = (title, body) => html`<div class="over"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg" tabindex="-1"><h2 id="dlg">${icon('warn', '#855400')}${title}</h2>${body}</div></div>`;

function saveView(d) {
  const item = m.itemById(d.id), live = m.liveDsps(item), before = need('result', item.groups), after = need('result', d.groups), a = price(item.groups).max, b = price(d.groups).max;
  const n = r => !r ? loader() : r.below ? '< 100' : num(r.size), cell = (label, v) => html`<div><div class="small muted">${label}</div><b>${v}</b></div>`;
  return small(t('saveTitle', { id: d.id }), html`<p class="muted">${t('saveText', { n: live.length, dsps: listText(live) })}</p><div class="nums">${cell(t('usersNow'), n(before))}${cell(t('usersAfter'), n(after))}${cell(t('colCpm'), a === b ? money(a) : t('cpmChange', { before: money(a), after: money(b) }))}</div>
<div class="btns"><button type="button" class="btn main" data-act="save-yes" data-autofocus>${t('saveConfirm')}</button><button type="button" class="btn" data-act="close">${t('cancel')}</button></div>`);
}

function offView(d) {
  const item = m.itemById(d.id), live = m.liveDsps(item), last = k => { const x = lastUpdate(); x.setMinutes(-item.requests[k].last); return time(x); };
  return small(t('offTitle', { id: d.id }), html`<p class="muted">${t('offText', { n: live.length })}</p><table class="d"><thead><tr><th scope="col">${t('dsp')}</th><th scope="col">${t('colRequests')}</th><th scope="col">${t('lastRequest')}</th></tr></thead><tbody>${live.map(k => html`<tr><th scope="row">${k}</th><td>${num(item.requests[k].count)}</td><td>${last(k)}</td></tr>`)}</tbody></table>
<p class="muted">${t('offWarning')}</p><p>${t('offSignal', { dsps: listText(item.dsps) })}</p><div class="btns"><button type="button" class="btn danger" data-act="off-yes" data-autofocus>${t('off')}</button><button type="button" class="btn" data-act="close">${t('cancel')}</button></div>`);
}

function pickerView(d) {
  const n = ui.form.groups.findIndex(g => g.uid === d.uid) + 1, count = o => { const all = SEGMENTS.filter(s => !o || s.owner === o); return [all.filter(s => d.sel.includes(s.id)).length, all.length]; };
  const own = (id, name) => { const [k, all] = count(id); return html`<button type="button" class="own" data-act="p-owner" data-v="${id}" aria-pressed="${d.owner === id ? 'true' : 'false'}">${name}<span>${k > 0 && html`<b>${k}</b>`}${all}</span></button>`; };
  const pool = SEGMENTS.filter(s => (!d.owner || s.owner === d.owner) && (has(s.name, d.q) || has(s.cat, d.q))), cats = [...new Set(pool.map(s => s.cat))];
  const cat = c => {
    const all = SEGMENTS.filter(s => s.cat === c), k = all.filter(s => d.sel.includes(s.id)).length, open = !d.closed.includes(c);
    return html`<div class="row"><button type="button" class="fold" data-act="p-fold" data-v="${c}" aria-expanded="${open ? 'true' : 'false'}" aria-label="${c}">${icon('down')}</button><input type="checkbox" data-ch="p-cat" data-v="${c}" aria-label="${c}" ${on(k === all.length, 'checked')} ${on(k && k < all.length, 'data-mixed')}><span class="n strong">${c}</span><span class="small muted">${t('ofTotal', { n: k, total: all.length })}</span></div>
${open && pool.filter(s => s.cat === c).map(s => html`<label class="row"><input type="checkbox" data-ch="p-seg" data-v="${s.id}" ${on(d.sel.includes(s.id), 'checked')}><span class="n">${s.name}</span><span class="w84">${num(s.size)}</span><span class="w52 muted">${money(s.cpm)}</span></label>`)}`;
  };
  const total = d.sel.length ? need('union', d.sel) : 0;
  return html`<div class="over high"><div class="dialog picker" role="dialog" aria-modal="true" aria-labelledby="dlg" tabindex="-1"><div class="p-head"><h2 id="dlg">${t('pickerTitle', { n })}</h2><button type="button" class="ico" data-act="close" aria-label="${t('close')}">${icon('x', GREY)}</button></div>
<div class="p-find"><label class="pill"><input type="text" maxlength="100" value="${d.q}" data-in="pickerQ" data-autofocus placeholder="${t('pickerSearch')}" aria-label="${t('pickerSearch')}">${icon('search')}</label></div>
<div class="p-body"><div class="p-own"><div>${t('dataOwner')}</div>${own('', t('all'))}${OWNERS.map(o => own(o.id, o.name))}</div>
<div class="p-tree"><div class="p-th"><span style="flex:1">${t('colSegment')}</span><span class="w84" style="white-space:nowrap;direction:rtl">${t('colUsers')}</span><span class="w52">${t('cpm')}</span></div>${cats.length ? cats.map(cat) : html`<div class="nothing">${t('noResults')}</div>`}</div>
<div class="p-sel"><div class="p-th"><span>${t('selected', { n: d.sel.length })}</span><button type="button" class="link small" data-act="p-clear" ${on(!d.sel.length, 'hidden')}>${t('clearAll')}</button></div><div class="p-list">${d.sel.map(id => { const s = segmentById(id); return html`<div class="pick"><div><div class="small muted">${ownerById(s.owner).name}</div><div class="strong">${s.name}</div></div><div><div>${num(s.size)}</div><div class="small muted">${money(s.cpm)}</div></div><button type="button" class="ico" data-act="p-del" data-v="${id}" aria-label="${t('remove', { name: s.name })}">${icon('x', GREY)}</button></div>`; })}</div>
<div class="p-sum between"><span>${t('totalUsers')}</span><b>${total === undefined ? loader() : num(total)}</b></div></div></div>
<div class="p-foot"><span class="note">${icon('info')}${t('pickerHint')}</span><div class="btns"><button type="button" class="btn" data-act="close">${t('cancel')}</button><button type="button" class="btn main" data-act="p-add" ${on(!d.sel.length, 'disabled')}>${t('addN', { n: d.sel.length })}</button></div></div></div></div>`;
}

/* ---------- Menus ---------- */
export function popView() {
  if (!ui.pop) return '';
  const [type, arg] = ui.pop.id.split(':');
  return { user: userMenu, type: typeMenu, filter: filterMenu, preset: presetMenu, cal: calendar }[type](arg);
}
const tick = yes => html`<i style="flex:none;width:16px">${yes && icon('check', GREEN)}</i>`;

const userMenu = () => html`<div class="menu" data-right="1">${ACCOUNTS.map(a => html`<button type="button" class="opt" data-act="account" data-v="${a.id}" aria-pressed="${a.id === m.app.accountId ? 'true' : 'false'}">${tick(a.id === m.app.accountId)}<span>${a.name}</span></button>`)}<div class="line"></div><button type="button" class="opt" data-act="reset">${icon('refresh', GREEN)}<span>${t('resetDemo')}</span></button></div>`;

function typeMenu(uid) {
  const g = ui.form.groups.find(x => x.uid === uid);
  return html`<div class="menu">${['include', 'exclude'].map(v => html`<button type="button" class="opt" style="padding-top:8px;padding-bottom:8px" data-act="set-type" data-uid="${uid}" data-v="${v}" aria-pressed="${g.type === v ? 'true' : 'false'}">${tick(g.type === v)}<span><span class="strong">${v === 'include' ? 'Include' : 'Exclude'}</span><br><span class="small muted">${t(v + 'Hint')}</span></span></button>`)}</div>`;
}

function filterMenu(col) {
  const opts = m.filterOptions(col), d = ui.draft, all = d.length === opts.length;
  return html`<div class="menu w300"><label class="opt strong"><input type="checkbox" data-ch="f-all" ${on(all, 'checked')} ${on(d.length && !all, 'data-mixed')}><span>${t('filterAll')}</span></label><div class="line"></div><div class="scroll">${opts.map(o => html`<label class="opt"><input type="checkbox" data-ch="f-one" data-v="${o.v}" ${on(d.includes(o.v), 'checked')}><span>${o.label}</span></label>`)}</div>
<div class="acts"><button type="button" class="btn low" data-act="f-clear">${t('filterClear')}</button><button type="button" class="btn main low" data-act="f-apply" ${on(!d.length, 'disabled')}>${t('filterApply')}</button></div></div>`;
}

function presetMenu(gear) {
  const s = m.app.state, d = ui.draft, own = s.presetId !== 'default', list = [{ id: 'default', name: t('presetDefault') }, ...s.presets];
  return html`<div class="menu w340" ${on(gear, 'data-right="1"')}>${list.map(p => html`<div class="prow"><button type="button" class="opt" data-act="preset" data-v="${p.id}" aria-pressed="${p.id === s.presetId ? 'true' : 'false'}">${tick(p.id === s.presetId)}<span>${p.name}</span></button>${p.id !== 'default' && html`<button type="button" class="ico" data-act="preset-del" data-v="${p.id}" aria-label="${t('presetDelete')}: ${p.name}" title="${t('presetDelete')}">${icon('trash', GREY)}</button>`}</div>`)}
<div class="line"></div><div class="cap">${t('presetColumns')}</div><div class="scroll">${d.cols.map((c, i) => { const name = colName(c.id); return html`<div class="prow"><label class="opt"><input type="checkbox" data-ch="col" data-v="${c.id}" data-f="col-${c.id}" ${on(c.on, 'checked')} ${on(c.id === 'segment', 'disabled')}><span>${name}</span></label><button type="button" class="ico" data-act="col-move" data-v="${c.id}" data-d="-1" data-f="up-${c.id}" aria-label="${t('moveUp', { name })}" ${on(!i, 'disabled')}>${icon('up', i ? '#55605C' : '#C5D3CD')}</button><button type="button" class="ico" data-act="col-move" data-v="${c.id}" data-d="1" data-f="down-${c.id}" aria-label="${t('moveDown', { name })}" ${on(i === d.cols.length - 1, 'disabled')}>${icon('down', i < d.cols.length - 1 ? '#55605C' : '#C5D3CD')}</button></div>`; })}</div>
<div class="pnew">${own && html`<button type="button" class="btn main low" data-act="preset-apply">${t('filterApply')}</button>`}<input type="text" class="text" maxlength="100" value="${d.name}" data-in="presetName" placeholder="${t('presetName')}" aria-label="${t('presetName')}"><button type="button" class="btn low ${own ? '' : 'main'}" data-act="preset-save" ${on(!m.presetNameOk(d.name), 'disabled')}>${t('presetSave')}</button></div></div>`;
}

function calendar() {
  const d = ui.draft, loc = getLang() === 'ua' ? 'uk-UA' : 'en-US', first = new Date(d.y, d.m, 1), today = dayKey(day()), blanks = (first.getDay() + 6) % 7, days = new Date(d.y, d.m + 1, 0).getDate();
  const [a, b] = d.start ? [d.start, d.start] : m.period(), month = first.toLocaleDateString(loc, { month: 'long' }), last = new Date(d.y, d.m + 1, 1) > day();
  return html`<div class="menu cal" data-right="1"><div class="between"><button type="button" class="ico" data-act="month" data-d="-1" aria-label="${t('previousMonth')}">${icon('left')}</button><span class="strong" aria-live="polite">${month[0].toUpperCase() + month.slice(1)} ${d.y}</span><button type="button" class="ico" data-act="month" data-d="1" aria-label="${t('nextMonth')}" ${on(last, 'disabled')}>${icon('right', last ? '#C5D3CD' : '#55605C')}</button></div>
<div class="grid">${Array.from({ length: 7 }, (_, i) => html`<span>${new Date(2024, 0, 1 + i).toLocaleDateString(loc, { weekday: 'short' }).slice(0, 2)}</span>`)}${Array.from({ length: blanks }, () => html`<span></span>`)}${Array.from({ length: days }, (_, i) => { const k = dayKey(new Date(d.y, d.m, i + 1)); return html`<button type="button" data-act="day" data-v="${k}" class="${k === a || k === b ? 'edge' : k > a && k < b ? 'in' : ''}" aria-label="${fmtDate(fromKey(k))}" aria-pressed="${k >= a && k <= b ? 'true' : 'false'}" ${on(k > today, 'disabled')}>${i + 1}</button>`; })}</div></div>`;
}
