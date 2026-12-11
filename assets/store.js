// Learning progress: card schedules, the review log and practice results, kept in this browser.
//
// Everything lives in one versioned object under localStorage["pyterms.learn"]:
//   { v: 1,
//     cards:    { [card id]: { state, step, due, s, d, reps, lapses, last, ivl, susp, u } },
//     log:      [ { t, id, g, st, ivl } ]          one entry per review, never edited
//     practice: { [concept]: { level, hist: [[t, level, right]] } },
//     settings: { newPerDay } }
//
// Each card record carries u (when it last changed) and log entries are never edited, so two
// copies (this browser and, later, a synced one) can be merged record by record: see merge().

const KEY = 'pyterms.learn';
const MAX_LOG = 20000;
const MAX_HIST = 60;
const DAY_STARTS_AT = 4;    // a new study day starts at 4 am, as in Anki

const empty = () => ({ v: 1, cards: {}, log: [], practice: {}, settings: { newPerDay: 10 } });

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && raw.v === 1 && raw.cards && Array.isArray(raw.log)) {
      return { ...empty(), ...raw, settings: { ...empty().settings, ...(raw.settings || {}) }, practice: raw.practice || {} };
    }
  } catch { /* fall through */ }
  return empty();
}

let data = read();
const listeners = new Set();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage full: keep the newest half of the log and try again.
    data.log = data.log.slice(-Math.floor(data.log.length / 2));
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* give up quietly */ }
  }
  listeners.forEach((fn) => fn());
}

// Another tab changed it: pick that up.
window.addEventListener('storage', (event) => {
  if (event.key !== KEY) return;
  data = read();
  listeners.forEach((fn) => fn());
});

export const onChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

// ---------- cards ----------

export const cardState = (id) => data.cards[id] || null;

export function saveReview(id, before, after, g, now = Date.now()) {
  data.cards[id] = { ...after, u: now };
  data.log.push({ t: now, id, g, st: before ? before.state : 'new', ivl: after.ivl || 0 });
  if (data.log.length > MAX_LOG) data.log = data.log.slice(-MAX_LOG);
  persist();
}

export function setSuspended(id, susp) {
  const card = data.cards[id] || { state: 'new', step: 0, due: 0, s: 0, d: 0, reps: 0, lapses: 0, last: 0 };
  data.cards[id] = { ...card, susp: Boolean(susp), u: Date.now() };
  persist();
}

export const reviewLog = () => data.log;

// ---------- days ----------

// The start of the study day that `t` falls in.
export function dayStart(t = Date.now()) {
  const d = new Date(t);
  if (d.getHours() < DAY_STARTS_AT) d.setDate(d.getDate() - 1);
  d.setHours(DAY_STARTS_AT, 0, 0, 0);
  return d.getTime();
}

export const dayKey = (t) => {
  const d = new Date(dayStart(t));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function newSeenToday(now = Date.now()) {
  const start = dayStart(now);
  let n = 0;
  for (let i = data.log.length - 1; i >= 0 && data.log[i].t >= start; i--) if (data.log[i].st === 'new') n += 1;
  return n;
}

// ---------- practice ----------

export const practiceState = (concept) => data.practice[concept] || { level: 1, hist: [] };

// Record one answer. Three right in a row at your current level moves you up one.
export function recordPractice(concept, level, right, now = Date.now()) {
  const p = { ...practiceState(concept) };
  p.hist = [...p.hist, [now, level, right ? 1 : 0]].slice(-MAX_HIST);
  const atLevel = p.hist.filter((h) => h[1] === p.level).slice(-3);
  let moved = false;
  if (level === p.level && atLevel.length === 3 && atLevel.every((h) => h[2]) && p.level < 5) {
    p.level += 1;
    moved = true;
  }
  p.u = now;
  data.practice[concept] = p;
  persist();
  return { ...p, moved };
}

export function setPracticeLevel(concept, level) {
  data.practice[concept] = { ...practiceState(concept), level: Math.max(1, Math.min(5, level)), u: Date.now() };
  persist();
}

export const allPractice = () => data.practice;

// ---------- settings ----------

export const settings = () => data.settings;
export function setSetting(key, value) {
  data.settings = { ...data.settings, [key]: value };
  persist();
}

// ---------- backup and sync ----------

export const exportJson = () => JSON.stringify({ ...data, exported: new Date().toISOString() }, null, 1);

// Combine two copies: the newer version of each card and practice record wins, and the review
// logs are joined (an entry is the same if it has the same time and card).
export function merge(a, b) {
  const out = empty();
  out.settings = { ...a.settings, ...b.settings };
  const ids = new Set([...Object.keys(a.cards || {}), ...Object.keys(b.cards || {})]);
  for (const id of ids) {
    const x = a.cards[id], y = (b.cards || {})[id];
    out.cards[id] = !x ? y : !y ? x : (y.u || 0) > (x.u || 0) ? y : x;
  }
  const seen = new Set();
  out.log = [...(a.log || []), ...(b.log || [])]
    .filter((e) => e && typeof e.t === 'number' && !seen.has(`${e.t}|${e.id}`) && seen.add(`${e.t}|${e.id}`))
    .sort((x, y) => x.t - y.t)
    .slice(-MAX_LOG);
  const concepts = new Set([...Object.keys(a.practice || {}), ...Object.keys(b.practice || {})]);
  for (const c of concepts) {
    const x = (a.practice || {})[c], y = (b.practice || {})[c];
    if (!x || !y) { out.practice[c] = x || y; continue; }
    const hist = new Map([...x.hist, ...y.hist].map((h) => [h[0], h]));
    out.practice[c] = { level: Math.max(x.level, y.level), hist: [...hist.values()].sort((p, q) => p[0] - q[0]).slice(-MAX_HIST), u: Math.max(x.u || 0, y.u || 0) };
  }
  return out;
}

export function importJson(text) {
  const incoming = JSON.parse(text);
  if (!incoming || incoming.v !== 1 || typeof incoming.cards !== 'object') throw new Error('That file is not a pyterms progress file.');
  data = merge(data, { ...empty(), ...incoming });
  persist();
  return Object.keys(incoming.cards).length;
}
