import { countUnion, countResult, MIN_SIZE } from '../data/engine.js';

/* A result below the minimum leaves the worker without exact numbers. */
export function run(kind, arg) {
  if (kind === 'union') return countUnion(arg);
  const r = countResult(arg);
  return r.size < MIN_SIZE ? { below: true } : r;
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data: { key, kind, arg } }) => self.postMessage({ key, value: run(kind, arg) });
}
