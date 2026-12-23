import { DSPS } from '../data/seed.js';
import { SEGMENTS } from '../data/engine.js';
import { ask, need, onAnswer } from './calc.js';
import * as store from './store.js';
import * as m from './model.js';
import { patch, html, icon, setLang, t, listText, day, dayKey, fromKey, lastUpdate } from './ui.js';
import { pageView, modalView, popView, fitOwners } from './views.js';

const { app, ui } = m;
const $ = id => document.getElementById(id);
const persist = () => store.saveState(app.accountId, app.state);

/* ---------- Render ---------- */
function render() {
  const el = document.activeElement, f = el?.dataset?.f;
  patch($('page'), pageView());
  fitOwners();
  patch($('modal'), modalView());
  patch($('pop'), popView());
  $('page').inert = !!ui.modal;
  if (!!ui.modal !== (document.body.style.overflow === 'hidden')) {   // the page must not jump when its scrollbar disappears
    document.body.style.paddingRight = ui.modal ? innerWidth - document.documentElement.clientWidth + 'px' : '';
    document.body.style.overflow = ui.modal ? 'hidden' : '';
  }
  if (f && document.activeElement?.dataset?.f !== f) document.querySelector(`[data-f="${f}"]`)?.focus();
  placePop();
}
let queued = false;
onAnswer(() => { if (!queued) { queued = true; setTimeout(() => { queued = false; render(); }); } });

function placePop() {
  const a = ui.pop && document.querySelector(`[data-pop="${ui.pop.id}"]`), box = $('pop').firstElementChild;
  if (!a || !box) return;
  const r = a.getBoundingClientRect(), w = box.offsetWidth, left = 'right' in box.dataset ? r.right - w : r.left;
  $('pop').style.left = Math.max(8, Math.min(left, document.documentElement.clientWidth - w - 8)) + scrollX + 'px';
  $('pop').style.top = r.bottom + 6 + scrollY + 'px';
}

let toastTimer;
function toast(text) {
  patch($('toast'), html`<div class="${app.route.name === 'table' ? '' : 'up'}">${icon('check', '#24CAA2')}<span>${text}</span></div>`);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => patch($('toast'), ''), 6000);
}

/* ---------- Menus and pop-ups ---------- */
function closePop(refocus = true) {
  if (!ui.pop) return;
  const a = document.querySelector(`[data-pop="${ui.pop.id}"]`), inside = $('pop').contains(document.activeElement);
  ui.pop = ui.draft = null;
  render();
  if (refocus && inside) a?.focus();
}
function openPop(id) {
  const [type, arg] = id.split(':');
  ui.pop = { id };
  if (type === 'filter') ui.draft = ui.filters[arg]?.filter(v => m.filterOptions(arg).some(o => o.v === v)) ?? m.filterOptions(arg).map(o => o.v);
  if (type === 'preset') ui.draft = m.presetDraft();
  if (type === 'cal') { const d = fromKey(m.period()[1]); ui.draft = { y: d.getFullYear(), m: d.getMonth(), start: null }; }
  render();
  $('pop').querySelector('.edge:last-of-type, button:not(:disabled), input')?.focus({ preventScroll: true });
}
let opener;
function openModal(modal) {
  opener = document.activeElement;
  ui.modal = modal;
  render();
  $('modal').querySelector('[data-autofocus]')?.focus();
}
function closeModal() {
  ui.modal = null;
  render();
  if (opener?.isConnected) opener.focus();
}
function closeDsp(refocus) {
  Object.assign(ui.form, { dspOpen: false, dspQ: '' });
  render();
  if (refocus) $('dsp-btn')?.focus();
}

/* ---------- Routes ---------- */
function parse() {
  const [path, query] = location.hash.replace(/^#/, '').split('?'), edit = path.match(/^\/edit\/(SEG-\d+)$/);
  if (edit && m.itemById(edit[1])) return { name: 'edit', id: edit[1] };
  if (path === '/new') return { name: 'new', from: new URLSearchParams(query).get('from') };
  if (path !== '/') history.replaceState(null, '', '#/');
  return { name: 'table' };
}
function go() {
  const was = app.route.name;
  app.route = parse();
  ui.pop = ui.draft = ui.modal = null;
  ui.form = app.route.name === 'table' ? null : m.makeForm(app.route);
  if (app.route.name !== 'table') { ui.newId = null; patch($('toast'), ''); }
  render();
  if (was !== app.route.name || ui.form) scrollTo(0, 0);
}
const toTable = () => location.replace('#/');

/* ---------- Saving ---------- */
async function commit(stay) {
  const f = ui.form, groups = m.plain(f.groups), size = await ask('result', groups);
  if (ui.form !== f || !m.fieldsOk(f) || size.below) return render();   // the rules are checked again right before saving
  const name = f.name.trim(), s = app.state;
  if (f.id) {
    const item = m.itemById(f.id);
    const next = DSPS.filter(d => f.dsps.includes(d)), changed = !m.sameLogic(item.groups, groups);
    if (changed || item.name !== name || item.dsps.join() !== next.join()) item.modifiedAt = Date.now();
    if (changed) { item.change = null; if (item.status === 'locked') item.status = 'off'; }
    Object.assign(item, { name, groups, dsps: next });
    f.name = name;
    persist();
    ui.modal = null;
    if (stay) render(); else toTable();
    return toast(t('toastSaved', { id: item.id }));
  }
  const id = 'SEG-' + String(s.nextId++).padStart(4, '0'), dsps = DSPS.filter(d => f.dsps.includes(d));
  s.items.unshift({ id, name, status: 'on', change: null, createdAt: Date.now(), modifiedAt: Date.now(), dsps, groups, requests: {} });
  persist();
  m.resetTableUi();
  ui.newId = id;
  toTable();
  setTimeout(() => toast(t('toastCreated', { id, dsps: listText(dsps) })), 50);
}
function setStatus(item, status) {
  item.status = status;
  item.modifiedAt = Date.now();
  persist();
  toast(t(status === 'on' ? 'toastOn' : 'toastOff', { id: item.id }));
}
function switchAccount(id) {
  app.accountId = id;
  store.saveAccountId(id);
  app.state = store.loadState(id);
  m.resetTableUi();
  patch($('toast'), '');
  ui.pop = null;
  if (/^#\/?$/.test(location.hash)) go(); else location.hash = '#/';
}

/* ---------- Actions ---------- */
const group = el => ui.form.groups.find(g => g.uid === el.dataset.uid);
const flip = (list, v) => list.includes(v) ? list.filter(x => x !== v) : [...list, v];

const actions = {
  lang(el) { setLang(el.dataset.v); store.saveLang(el.dataset.v); patch($('toast'), ''); },
  pop(el) { const id = el.dataset.pop; if (ui.pop?.id === id) closePop(); else openPop(id); },
  account(el) { switchAccount(el.dataset.v); },
  reset() { store.resetAll(); switchAccount(app.accountId); },

  sort({ dataset: { col } }) { const s = m.currentSort(); ui.sort = { col, dir: s.col !== col ? m.firstDir(col) : s.dir === 'asc' ? 'desc' : 'asc' }; ui.page = 0; },
  page(el) { ui.page += Number(el.dataset.d); },
  async toggle(el) {
    const item = m.itemById(el.dataset.id);
    if (item.status === 'on') { if (m.liveDsps(item).length) openModal({ type: 'off', id: item.id }); else setStatus(item, 'off'); }
    else if (item.status === 'off' && !(await ask('result', item.groups)).below) { setStatus(item, 'on'); render(); }
  },
  'off-yes'() { const item = m.itemById(ui.modal.id); setStatus(item, 'off'); closeModal(); },

  'f-clear'() { delete ui.filters[ui.pop.id.split(':')[1]]; ui.page = 0; closePop(); },
  'f-apply'() { const col = ui.pop.id.split(':')[1]; if (ui.draft.length === m.filterOptions(col).length) delete ui.filters[col]; else ui.filters[col] = ui.draft; ui.page = 0; closePop(); },

  preset(el) { app.state.presetId = el.dataset.v; persist(); ui.draft = m.presetDraft(); },
  'preset-del'(el) { const s = app.state; s.presets = s.presets.filter(p => p.id !== el.dataset.v); if (s.presetId === el.dataset.v) s.presetId = 'default'; persist(); ui.draft = m.presetDraft(); },
  'col-move'(el) { const c = ui.draft.cols, i = c.findIndex(x => x.id === el.dataset.v), j = i + Number(el.dataset.d); [c[i], c[j]] = [c[j], c[i]]; },
  'preset-apply'() { app.state.presets.find(p => p.id === app.state.presetId).cols = ui.draft.cols.filter(c => c.on).map(c => c.id); persist(); closePop(); },
  'preset-save'() { const s = app.state, id = 'p' + Date.now(); s.presets.push({ id, name: ui.draft.name.trim(), cols: ui.draft.cols.filter(c => c.on).map(c => c.id) }); s.presetId = id; persist(); closePop(); },

  month(el) { const d = new Date(ui.draft.y, ui.draft.m + Number(el.dataset.d), 1); Object.assign(ui.draft, { y: d.getFullYear(), m: d.getMonth() }); },
  day(el) {
    const v = el.dataset.v, d = ui.draft;
    if (!d.start) { d.start = v; return; }
    const r = [d.start, v].sort();
    ui.range = r[0] === dayKey(day(-1)) && r[1] === dayKey(day()) ? null : r;
    closePop();
  },

  'add-group'() { ui.form.groups.push(m.newGroup()); },
  'del-group'(el) { ui.form.groups = ui.form.groups.filter(g => g.uid !== el.dataset.uid); },
  'set-type'(el) { group(el).type = el.dataset.v; closePop(); },
  'del-seg'(el) { const g = group(el); g.segments = g.segments.filter(id => id !== el.dataset.id); },
  'dsp-open'() { if (ui.form.dspOpen) closeDsp(); else { ui.form.dspOpen = true; render(); $('dsp-q').focus(); } },
  'del-dsp'(el) { ui.form.dsps = ui.form.dsps.filter(d => d !== el.dataset.v); },
  save(el) {
    const f = ui.form, item = f.id && m.itemById(f.id), stay = !!el.dataset.stay;
    if (item && m.liveDsps(item).length && !m.sameLogic(item.groups, f.groups)) openModal({ type: 'save', id: f.id, groups: m.plain(f.groups), stay });
    else commit(stay);
  },
  'save-yes'() { commit(ui.modal.stay); },

  picker(el) { openModal({ type: 'picker', uid: el.dataset.uid, owner: '', q: '', sel: [...group(el).segments], closed: [] }); },
  close() { closeModal(); },
  'p-owner'(el) { ui.modal.owner = el.dataset.v; $('modal').querySelector('.p-tree').scrollTop = 0; },
  'p-fold'(el) { ui.modal.closed = flip(ui.modal.closed, el.dataset.v); },
  'p-clear'() { ui.modal.sel = []; },
  'p-del'(el) { ui.modal.sel = ui.modal.sel.filter(id => id !== el.dataset.v); },
  'p-add'() { ui.form.groups.find(g => g.uid === ui.modal.uid).segments = ui.modal.sel; closeModal(); }
};
const checks = {
  dsp(el) { ui.form.dsps = DSPS.filter(d => flip(ui.form.dsps, el.dataset.v).includes(d)); },
  'f-all'() { const all = m.filterOptions(ui.pop.id.split(':')[1]).map(o => o.v); ui.draft = ui.draft.length === all.length ? [] : all; },
  'f-one'(el) { ui.draft = flip(ui.draft, el.dataset.v); },
  col(el) { const c = ui.draft.cols.find(x => x.id === el.dataset.v); c.on = !c.on; },
  'p-seg'(el) { ui.modal.sel = flip(ui.modal.sel, el.dataset.v); },
  'p-cat'(el) {
    const ids = SEGMENTS.filter(s => s.cat === el.dataset.v).map(s => s.id), d = ui.modal, all = ids.every(id => d.sel.includes(id));
    d.sel = all ? d.sel.filter(id => !ids.includes(id)) : [...d.sel, ...ids.filter(id => !d.sel.includes(id))];
  }
};
const inputs = {
  q(v) { ui.q = v; ui.page = 0; }, name(v) { ui.form.name = v; }, dspQ(v) { ui.form.dspQ = v; },
  pickerQ(v) { ui.modal.q = v; }, presetName(v) { ui.draft.name = v; }
};

/* ---------- Events ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'), inPop = $('pop').contains(e.target), inDsp = $('dsp')?.contains(e.target);
  if (ui.pop && !inPop && el?.dataset.pop !== ui.pop.id) closePop(false);
  if (ui.form?.dspOpen && !inDsp) closeDsp();
  if (!el || el.disabled || !el.isConnected) return;
  actions[el.dataset.act](el);
  render();
});
document.addEventListener('change', e => { const k = e.target.dataset?.ch; if (k) { checks[k](e.target); render(); } });
document.addEventListener('input', e => { const k = e.target.dataset?.in; if (k) { inputs[k](e.target.value); render(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    hideTip();
    if (ui.pop) closePop(); else if (ui.modal) closeModal(); else if (ui.form?.dspOpen) closeDsp(true);
  }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && ui.pop && $('pop').contains(document.activeElement)) {
    const all = [...$('pop').querySelectorAll('button:not(:disabled),input:not(:disabled)')], i = all.indexOf(document.activeElement);
    e.preventDefault();
    all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus();
  }
});
/* A click closes menus by itself: closing them on focus would move the page under the pointer. */
let pointer = false;
document.addEventListener('pointerdown', () => { pointer = true; }, true);
document.addEventListener('click', () => { pointer = false; });
document.addEventListener('keydown', () => { pointer = false; }, true);
document.addEventListener('focusin', e => {
  if (pointer) return;
  if (ui.pop && !$('pop').contains(e.target) && e.target.dataset?.pop !== ui.pop.id) closePop(false);
  if (ui.form?.dspOpen && !$('dsp')?.contains(e.target)) closeDsp();
});

const tip = $('tip');
function hideTip() { tip.hidden = true; }
function showTip(e) {
  const el = e.target.closest?.('[data-tip]');
  if (!el) return hideTip();
  tip.textContent = el.dataset.tip;
  tip.hidden = false;
  const r = el.getBoundingClientRect(), top = r.top - tip.offsetHeight - 6;
  tip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8)) + 'px';
  tip.style.top = (top < 8 ? r.bottom + 6 : top) + 'px';
}
document.addEventListener('mouseover', showTip);
document.addEventListener('focusin', showTip);
document.addEventListener('focusout', hideTip);
document.addEventListener('scroll', e => { hideTip(); if (e.target.classList?.contains('tbl')) closePop(false); }, true);

addEventListener('resize', () => { fitOwners(); placePop(); });
addEventListener('hashchange', go);
addEventListener('storage', e => { if (store.isOwnKey(e.key)) { app.state = store.loadState(app.accountId); if (ui.form?.id && !m.itemById(ui.form.id)) toTable(); else render(); } });
let hour = lastUpdate().getTime();
setInterval(() => { const h = lastUpdate().getTime(); if (h !== hour) { hour = h; render(); } }, 15000);

setLang(store.loadLang());
app.accountId = store.loadAccountId();
app.state = store.loadState(app.accountId);
go();
need('union', ['S-1001']);   // builds the pool in advance
document.fonts?.ready.then(() => { fitOwners(); placePop(); });
