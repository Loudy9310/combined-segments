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

export const isOwnKey = key => key === null || key.startsWith(PREFIX);
export const loadLang = () => read('lang') === 'ua' ? 'ua' : 'en';
export const saveLang = v => write('lang', v);
export const loadAccountId = () => { const id = read('account'); return ACCOUNTS.some(a => a.id === id) ? id : ACCOUNTS[0].id; };
export const saveAccountId = v => write('account', v);
export const saveState = (id, state) => write('state:' + id, state);
export function loadState(id) {
  const s = read('state:' + id);
  return s && Array.isArray(s.items) && Array.isArray(s.presets) && s.nextId >= NEXT_ID ? s : fresh(id);
}
export function resetAll() { ACCOUNTS.forEach(a => saveState(a.id, fresh(a.id))); }
