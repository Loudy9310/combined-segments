/* Counting in a Web Worker. Answers are stored by the exact question (the groups themselves),
   so an answer for old groups can never be shown for new ones. */
const answers = new Map();
const waiting = new Map();
let worker = null, notify = () => {};

export const onAnswer = fn => { notify = fn; };

function settle(key, value) {
  answers.set(key, value);
  const w = waiting.get(key);
  waiting.delete(key);
  if (w) w.done.forEach(f => f(value));
  notify();
}

async function runHere() {
  worker = 'none';
  const { run } = await import('./worker.js');
  for (const [key, w] of [...waiting]) settle(key, run(w.kind, w.arg));
}

function send(key, kind, arg) {
  if (!worker) {
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = e => settle(e.data.key, e.data.value);
      worker.onerror = e => { e.preventDefault(); worker.terminate(); runHere(); };
    } catch { worker = null; }
  }
  if (worker && worker !== 'none') worker.postMessage({ key, kind, arg });
  else setTimeout(runHere);
}

const clean = (kind, arg) => kind === 'union' ? arg : arg.filter(g => g.segments.length).map(g => ({ type: g.type, segments: g.segments }));

/* Returns the answer, or undefined while it is being counted. */
export function need(kind, arg) {
  const a = clean(kind, arg), key = kind + JSON.stringify(a);
  if (answers.has(key)) return answers.get(key);
  if (!waiting.has(key)) { waiting.set(key, { kind, arg: a, done: [] }); send(key, kind, a); }
  return undefined;
}

export function ask(kind, arg) {
  const v = need(kind, arg);
  if (v !== undefined) return Promise.resolve(v);
  return new Promise(res => waiting.get(kind + JSON.stringify(clean(kind, arg))).done.push(res));
}
