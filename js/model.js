/* Demo state and the rules of the spec. No DOM here. */
import { OWNERS, price } from '../data/engine.js';
import { need } from './calc.js';
import { t, day, dayKey, fromKey, fmtDate } from './ui.js';

export const app = { accountId: 'agency', state: null, route: { name: 'table' } };
export const ui = {};
export function resetTableUi() { Object.assign(ui, { q: '', sort: { col: 'id', dir: 'desc' }, filters: {}, page: 0, range: null, newId: null }); }
resetTableUi();
Object.assign(ui, { pop: null, modal: null, draft: null, form: null });

export const itemById = id => app.state.items.find(i => i.id === id);
export const liveDsps = item => item.dsps.filter(d => item.requests[d]);   // requested in the last 24 hours and still have access

/* ---------- Requests ---------- */
export const period = () => ui.range ?? [dayKey(day(-1)), dayKey(day())];
export const rangeText = () => period().map(k => fmtDate(fromKey(k))).join(' - ');

function stable(text) {   // 0..1, always the same for the same text
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
function requestsIn(item) {
  const total = Object.values(item.requests).reduce((a, r) => a + r.count, 0);
  if (!total) return 0;
  const [from, to] = period(), today = dayKey(day()), yesterday = dayKey(day(-1)), created = dayKey(new Date(item.createdAt));
  const part = k => Math.round(total / 2 * (0.85 + 0.3 * stable(item.id + k)));
  let sum = 0;
  for (let d = fromKey(from > created ? from : created); dayKey(d) <= to; d = day(1, d)) {
    const k = dayKey(d);
    sum += k === yesterday ? total - part(today) : part(k);   // yesterday and today together give exactly the seed number
  }
  return sum;
}

/* ---------- Table ---------- */
function rowOf(item) {
  const size = need('result', item.groups), p = price(item.groups), requests = requestsIn(item), live = liveDsps(item).length;
  const matches = size && !size.below ? Math.round(requests * size.size / 250000) : 0;
  const act = item.status === 'locked' || size?.below ? 'below' : item.status === 'off' ? 'off' : live ? 'used' : Object.keys(item.requests).length ? 'not24' : 'never';
  return { item, size, cpm: p.max, owners: p.perOwner.map(o => o.owner), requests, matches, rate: requests ? matches / requests : 0, live, act };
}
const ACT = { used: 'actUsedAny', never: 'actNotUsed', not24: 'actNot24', off: 'actOff', below: 'actBelow' };
export const activityText = r => r.act === 'used' ? t('actUsed', { n: r.live }) : t(ACT[r.act]);

export function filterOptions(col) {
  if (col === 'activity') return Object.entries(ACT).map(([v, k]) => ({ v, label: t(k) }));
  if (col === 'owners') return OWNERS.map(o => ({ v: o.id, label: o.name }));
  return app.state.items.map(i => ({ v: i.id, label: i.name })).sort((a, b) => a.label.localeCompare(b.label));
}

const idNum = r => Number(r.item.id.slice(4));
const STATUS_ORDER = ['on', 'off', 'locked'], ACT_ORDER = Object.keys(ACT);
const SORT = {
  status: r => STATUS_ORDER.indexOf(r.act === 'below' ? 'locked' : r.item.status),
  activity: r => ACT_ORDER.indexOf(r.act) - (r.act === 'used' ? r.live : 0),   // more DSPs go first
  id: idNum, segment: r => r.item.name.toLowerCase(), created: r => r.item.createdAt, modified: r => r.item.modifiedAt, users: r => r.size?.size ?? 0, cpm: r => r.cpm, requests: r => r.requests, matches: r => r.matches, rate: r => r.rate };
export const firstDir = col => ['segment', 'status', 'activity'].includes(col) ? 'asc' : 'desc';   // names from A, statuses in their own order, everything else from the newest or the biggest
/* The table is always sorted by a visible column. If a preset hides that column, the newest rows go first. */
export function currentSort() {
  const cols = activeCols();
  if (cols.includes(ui.sort.col)) return ui.sort;
  const col = ['id', 'created', 'segment'].find(c => cols.includes(c));
  return { col, dir: firstDir(col) };
}
export function visibleRows() {
  const q = ui.q.trim().toLowerCase(), f = ui.filters;
  const rows = app.state.items.filter(i => !q || i.name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q)).map(rowOf)
    .filter(r => (!f.segment || f.segment.includes(r.item.id)) && (!f.activity || f.activity.includes(r.act)) && (!f.owners || r.owners.some(o => f.owners.includes(o))));
  rows.sort((a, b) => idNum(b) - idNum(a));
  const sort = currentSort(), v = SORT[sort.col], k = sort.dir === 'asc' ? 1 : -1;
  return rows.sort((a, b) => { const x = v(a), y = v(b); return k * (typeof x === 'string' ? x.localeCompare(y) : x - y); });
}

/* ---------- Table presets ---------- */
export const ALL_COLS = ['id', 'segment', 'status', 'activity', 'owners', 'created', 'modified', 'users', 'cpm', 'requests', 'matches', 'rate'];
const DEFAULT_COLS = ALL_COLS.filter(id => id !== 'created');
const activePreset = () => app.state.presets.find(p => p.id === app.state.presetId);
export const activeCols = () => activePreset()?.cols ?? DEFAULT_COLS;
export const presetLabel = () => activePreset()?.name ?? t('presetDefault');
export const presetNameOk = name => { const n = name.trim().toLowerCase(); return !!n && n !== 'default' && !app.state.presets.some(p => p.name.toLowerCase() === n); };
export function presetDraft() {
  const cols = activeCols().map(id => ({ id, on: true }));
  ALL_COLS.forEach((id, i) => { if (!cols.some(c => c.id === id)) cols.splice(cols.findIndex(c => c.id === ALL_COLS[i - 1]) + 1, 0, { id, on: false }); });   // a hidden column stands after its usual neighbour
  return { name: '', cols };
}

/* ---------- Form ---------- */
let uid = 0;
export const newGroup = (type = 'include', segments = []) => ({ uid: 'g' + ++uid, type, segments: [...segments] });
export function makeForm(route) {
  const src = itemById(route.id) ?? itemById(route.from), copy = !route.id && src, suffix = ' ' + t('copySuffix');
  return {
    key: ++uid, id: route.id ?? null, dspOpen: false, dspQ: '',
    name: copy ? src.name.slice(0, 100 - suffix.length) + suffix : src?.name ?? '',
    groups: src ? src.groups.map(g => newGroup(g.type, g.segments)) : [newGroup()],
    dsps: src ? [...src.dsps] : []
  };
}
export const plain = groups => groups.map(g => ({ type: g.type, segments: [...g.segments] }));
export const hasInclude = groups => groups.some(g => g.type === 'include' && g.segments.length);
export const nameTaken = f => { const n = f.name.trim().toLowerCase(); return !!n && app.state.items.some(i => i.id !== f.id && i.name.toLowerCase() === n); };
export const fieldsOk = f => !!f.name.trim() && f.name.trim().length <= 100 && !nameTaken(f) && f.dsps.length > 0 && hasInclude(f.groups) && f.groups.every(g => g.segments.length);
export const canSave = f => { if (!fieldsOk(f)) return false; const r = need('result', f.groups); return !!r && !r.below; };
const canon = groups => JSON.stringify(groups.map(g => g.type + [...g.segments].sort()).sort());   // the order of groups and segments does not matter
export const sameLogic = (a, b) => canon(a) === canon(b);
