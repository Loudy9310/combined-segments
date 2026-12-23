import { ACCOUNTS, COMBINED, NEXT_ID } from '../data/seed.js';

const PREFIX = 'combined-segments:v1:';
const memory = {};   // used when localStorage is not available

function read(key) {
  try { const v = localStorage.getItem(PREFIX + key); if (v !== null) return JSON.parse(v); } catch { /* blocked or broken */ }
  return memory[key] ? JSON.parse(memory[key]) : null;
}
function write(key, value) {
  memory[key] = JSON.stringify(value);
  try { localStorage.setItem(PREFIX + key, memory[key]); } catch { /* blocked or full */ }
}

const fresh = id => ({ items: id === 'agency' ? structuredClone(COMBINED) : [], nextId: NEXT_ID, presets: [], presetId: 'default' });

/* Demo items get real dates when they are first loaded; from then on the dates are stored. */
function withDates(state) {
  const at = days => { const d = new Date(); d.setDate(d.getDate() - days); return days ? d.setHours(12, 0, 0, 0) : d.getTime(); };
  state.items.forEach(i => {
    const seed = COMBINED.find(c => c.id === i.id) ?? i;
    i.createdAt ??= at(seed.createdDaysAgo ?? 0);
    i.modifiedAt ??= at(seed.modifiedDaysAgo ?? seed.createdDaysAgo ?? 0);
  });
  return state;
}

export const isOwnKey = key => key === null || key.startsWith(PREFIX);
export const loadLang = () => read('lang') === 'ua' ? 'ua' : 'en';
export const saveLang = v => write('lang', v);
export const loadAccountId = () => { const id = read('account'); return ACCOUNTS.some(a => a.id === id) ? id : ACCOUNTS[0].id; };
export const saveAccountId = v => write('account', v);
export const saveState = (id, state) => write('state:' + id, state);
export function loadState(id) {
  const s = read('state:' + id);
  return withDates(s && Array.isArray(s.items) && Array.isArray(s.presets) && s.nextId >= NEXT_ID ? s : fresh(id));
}
export function resetAll() { ACCOUNTS.forEach(a => saveState(a.id, fresh(a.id))); }
