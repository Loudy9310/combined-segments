/* Combined segments: demo engine. Everything is synthetic.
   A fixed pool of 250,000 users is generated from a seed. Every segment is a real set of users,
   so OR / AND / Exclude are really counted. Do not change the seeds, sizes or order of SEGMENTS:
   the numbers in the design depend on them.

   groups = [{ type: 'include' | 'exclude', segments: ['S-1001', ...] }, ...]
   First call builds the sets (about 1 second), so run this module in a Web Worker. */
export const POOL = 250000;
export const MIN_SIZE = 100;

export const OWNERS = [
  { id: 'grocery', name: 'Grocery Retailer' },
  { id: 'fitness', name: 'Fitness Club' },
  { id: 'mobile', name: 'Mobile Operator' },
  { id: 'bank', name: 'Bank' },
  { id: 'own', name: 'My data' }
];

// size = unique users, cpm = $ (0 = Free), w = link to hidden traits, used only to build realistic overlaps
export const SEGMENTS = [
  { id: 'S-1001', owner: 'grocery', cat: 'Food & drinks', name: 'Organic food buyers', size: 48216, cpm: 1.2, w: { h: .62, i: .25 } },
  { id: 'S-1002', owner: 'grocery', cat: 'Food & drinks', name: 'Healthy snacks buyers', size: 36540, cpm: 1.1, w: { h: .6, y: .2 } },
  { id: 'S-1003', owner: 'grocery', cat: 'Food & drinks', name: 'Alcohol buyers', size: 61872, cpm: 0.9, w: { h: -.3, y: .15 } },
  { id: 'S-1004', owner: 'grocery', cat: 'Family & home', name: 'Baby products buyers', size: 22394, cpm: 1.5, w: { f: .75 } },
  { id: 'S-1005', owner: 'grocery', cat: 'Family & home', name: 'Pet food buyers', size: 31068, cpm: 0.8, w: { f: .1 } },
  { id: 'S-1006', owner: 'grocery', cat: 'Shopping habits', name: 'Weekly shoppers', size: 94310, cpm: 0.6, w: { f: .3 } },
  { id: 'S-1007', owner: 'grocery', cat: 'Shopping habits', name: 'Promo hunters', size: 57125, cpm: 0.7, w: { i: -.4 } },
  { id: 'S-1008', owner: 'grocery', cat: 'Shopping habits', name: 'Premium buyers', size: 12083, cpm: 2.1, w: { i: .7 } },
  { id: 'S-2001', owner: 'fitness', cat: 'Lifestyle', name: 'Healthy lifestyle', size: 18427, cpm: 2.0, w: { h: .8 } },
  { id: 'S-2002', owner: 'fitness', cat: 'Members', name: 'Active members', size: 9380, cpm: 2.4, w: { h: .7, y: .2 } },
  { id: 'S-2003', owner: 'fitness', cat: 'Members', name: 'Former members', size: 7046, cpm: 1.6, w: { h: .3 } },
  { id: 'S-2004', owner: 'fitness', cat: 'Activities', name: 'Yoga & Pilates', size: 4152, cpm: 2.2, w: { h: .6 } },
  { id: 'S-2005', owner: 'fitness', cat: 'Activities', name: 'Strength training', size: 5618, cpm: 2.2, w: { h: .55, y: .3 } },
  { id: 'S-2006', owner: 'fitness', cat: 'Activities', name: 'Personal training', size: 864, cpm: 3.0, w: { h: .4, i: .5 } },
  { id: 'S-3001', owner: 'mobile', cat: 'Interests', name: 'Frequent travelers', size: 39274, cpm: 1.8, w: { i: .5 } },
  { id: 'S-3002', owner: 'mobile', cat: 'Interests', name: 'Young parents', size: 27539, cpm: 1.9, w: { f: .7, y: .2 } },
  { id: 'S-3003', owner: 'mobile', cat: 'Interests', name: 'Gamers', size: 44861, cpm: 1.1, w: { y: .65 } },
  { id: 'S-3004', owner: 'mobile', cat: 'Location', name: 'Kyiv residents', size: 118450, cpm: 0.5, w: { u: .8 } },
  { id: 'S-3005', owner: 'mobile', cat: 'Location', name: 'Commuters', size: 73902, cpm: 0.6, w: { u: .4 } },
  { id: 'S-4001', owner: 'bank', cat: 'Cards', name: 'Credit card holders', size: 82175, cpm: 1.7, w: { i: .3 } },
  { id: 'S-4002', owner: 'bank', cat: 'Loans', name: 'Mortgage clients', size: 6318, cpm: 2.8, w: { f: .3, i: .3 } },
  { id: 'S-4003', owner: 'bank', cat: 'Savings', name: 'Deposit clients', size: 15640, cpm: 2.5, w: { i: .5 } },
  { id: 'S-9001', owner: 'own', cat: 'CRM', name: 'Existing customers', size: 8735, cpm: 0, w: { h: .5, i: .2 } },
  { id: 'S-9002', owner: 'own', cat: 'CRM', name: 'Newsletter subscribers', size: 14208, cpm: 0, w: { h: .3 } }
];

function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }

let ready = false;
const sets = {};
function build() {
  if (ready) return;
  ready = true;
  const r = rng(20261223), T = {};
  ['h', 'f', 'i', 'u', 'y'].forEach(k => { const a = new Float32Array(POOL); for (let n = 0; n < POOL; n++) a[n] = gauss(r); T[k] = a; });
  SEGMENTS.forEach((s, idx) => {
    const rr = rng(1000 + idx), ks = Object.keys(s.w);
    let sum = 0; ks.forEach(k => { sum += s.w[k] * s.w[k]; });
    const noise = Math.sqrt(Math.max(0, 1 - sum)), v = new Float32Array(POOL);
    for (let n = 0; n < POOL; n++) { let x = noise * gauss(rr); for (const k of ks) x += s.w[k] * T[k][n]; v[n] = x; }
    const cut = Float32Array.from(v).sort()[POOL - s.size], b = new Uint8Array(POOL);
    let c = 0;
    for (let n = 0; n < POOL && c < s.size; n++) if (v[n] >= cut) { b[n] = 1; c++; }
    sets[s.id] = b;
  });
}

export const segmentById = id => SEGMENTS.find(s => s.id === id);
export const ownerById = id => OWNERS.find(o => o.id === id);

/* Unique users in one group, or in the picker selection: a shared user is counted once. */
export function countUnion(ids) {
  build();
  let c = 0;
  for (let n = 0; n < POOL; n++) for (const id of ids) if (sets[id][n]) { c++; break; }
  return c;
}

/* Result block: users in all Include groups, excluded, and what is left. */
export function countResult(groups) {
  build();
  const inc = groups.filter(g => g.type === 'include' && g.segments.length);
  const exc = groups.filter(g => g.type === 'exclude').flatMap(g => g.segments);
  if (!inc.length) return { included: 0, excluded: 0, size: 0 };
  let included = 0, size = 0;
  for (let n = 0; n < POOL; n++) {
    if (!inc.every(g => g.segments.some(id => sets[id][n]))) continue;
    included++;
    if (!exc.some(id => sets[id][n])) size++;
  }
  return { included, excluded: included - size, size };
}

/* CPM: the highest CPM inside one data owner, then the sum over data owners. Exclude groups count too.
   Owners come in the order in which they appear in the groups. */
export function price(groups) {
  const per = new Map();
  groups.flatMap(g => g.segments).forEach(id => { const s = segmentById(id); per.set(s.owner, Math.max(per.get(s.owner) ?? 0, s.cpm)); });
  const perOwner = [...per].map(([owner, cpm]) => ({ owner, cpm }));
  return { perOwner, max: Math.round(perOwner.reduce((a, b) => a + b.cpm, 0) * 100) / 100 };
}

/* "(A OR B) AND C, EXCLUDE D". A group with several segments goes in brackets only when there is another group. */
export function logicText(groups) {
  const full = groups.filter(g => g.segments.length);
  const part = g => { const t = g.segments.map(id => segmentById(id).name).join(' OR '); return g.segments.length > 1 && full.length > 1 ? `(${t})` : t; };
  const inc = full.filter(g => g.type === 'include').map(part).join(' AND ');
  const out = full.filter(g => g.type === 'exclude').flatMap(g => g.segments).map(id => segmentById(id).name);
  if (!out.length) return inc;
  return `${inc}, EXCLUDE ${out.length > 1 ? `(${out.join(' OR ')})` : out[0]}`;
}
