// Everything the app remembers lives in localStorage under "arl:" keys.
// Wrapped in try/catch because storage can be disabled (private mode, etc.).

const PREFIX = 'arl:';

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or disabled: progress just won't persist */
  }
}

// Progress: { seen: { lessonId: highestStepSeen }, done: { lessonId: { score, total } } }
export function getProgress() {
  const p = load('progress', {});
  return { seen: p.seen || {}, done: p.done || {} };
}

export function markSeen(lessonId, step) {
  const p = getProgress();
  p.seen[lessonId] = Math.max(p.seen[lessonId] ?? -1, step);
  save('progress', p);
}

export function markDone(lessonId, score, total) {
  const p = getProgress();
  const best = p.done[lessonId];
  if (!best || score >= best.score) p.done[lessonId] = { score, total };
  save('progress', p);
}

export function resetProgress() {
  save('progress', {});
}
