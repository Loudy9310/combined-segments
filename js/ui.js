import { I18N } from '../data/i18n.js';

/* ---------- Texts and formats ---------- */
let lang = 'en';
export const setLang = l => { lang = l; document.documentElement.lang = l === 'ua' ? 'uk' : 'en'; };
export const getLang = () => lang;
export function t(key, vars = {}) {
  let s = I18N[lang][key];
  if (typeof s === 'object') s = vars.n === 1 ? s.one : s.many;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
}
export const num = n => n.toLocaleString('en-US');
export const money = v => v ? '$' + v.toFixed(2) : t('free');
export const listText = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ` ${t('and')} ` + a.at(-1);

const two = n => String(n).padStart(2, '0');
export const time = d => two(d.getHours()) + ':' + two(d.getMinutes());
export const fmtDate = d => lang === 'ua' ? `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}` : `${two(d.getMonth() + 1)}/${two(d.getDate())}/${d.getFullYear()}`;
export const day = (offset = 0, from = new Date()) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
export const dayKey = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const lastUpdate = () => { const d = new Date(); d.setMinutes(0, 0, 0); return d; };

/* ---------- Templates: every value is escaped unless it is made by html`` ---------- */
class Raw { constructor(s) { this.s = s; } }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const out = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(out).join('') : v === null || v === undefined || typeof v === 'boolean' ? '' : esc(v);
export const html = (s, ...v) => new Raw(s.reduce((a, part, i) => a + out(v[i - 1]) + part));

/* ---------- DOM update that keeps focus, scroll and typed text ---------- */
function patchNode(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || (a.nodeType === 1 && a.dataset.k !== b.dataset.k)) { a.replaceWith(b); return; }
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.nodeName === 'INPUT') {
    if (a.type === 'checkbox') a.checked = b.hasAttribute('checked');
    else if (b.hasAttribute('value') && a.value !== b.getAttribute('value')) a.value = b.getAttribute('value');
  }
  patchChildren(a, b);
}
function patchChildren(a, b) {
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => x[i] ? patchNode(x[i], n) : a.append(n));
  x.slice(y.length).forEach(n => n.remove());
}
export function patch(root, view) {
  const tpl = document.createElement('template');
  tpl.innerHTML = out(view).trim();
  patchChildren(root, tpl.content);
  root.querySelectorAll('input[type=checkbox]').forEach(i => { i.indeterminate = 'mixed' in i.dataset; });
}

/* ---------- Icons, taken from the design ---------- */
const PATHS = {
  search: '<circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path>',
  user: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21c1-5 4-7 8-7s7 2 8 7"></path>',
  right: '<path d="m9 6 6 6-6 6"></path>', left: '<path d="m15 6-6 6 6 6"></path>', down: '<path d="m6 9 6 6 6-6"></path>', up: '<path d="m6 15 6-6 6 6"></path>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"></path>',
  plus: '<path d="M12 5v14M5 12h14"></path>', x: '<path d="M6 6l12 12M18 6 6 18"></path>', check: '<path d="m5 12 5 5 9-10"></path>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6"></path>',
  warn: '<path d="M12 4 2.8 20h18.4zM12 10v4M12 17v.01"></path>', info: '<circle cx="12" cy="12" r="9"></circle><path d="M12 11v5M12 8v.01"></path>',
  filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"></path>', calendar: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"></path>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15H4V4h11v1"></path>',
  lock: '<path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4"></path>',
  sortAsc: '<path d="M12 19V5M6 11l6-6 6 6"></path>', sortDesc: '<path d="M12 5v14M6 13l6 6 6-6"></path>',
  gear: '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>'
};
export const icon = (name, color = '#55605C', size = 16, width = 2, fill = 'none') => new Raw(`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`);
export const loader = (big = false) => html`<span class="loader ${big ? 'big' : ''}" role="img" aria-label="${t('loading')}"></span>`;
