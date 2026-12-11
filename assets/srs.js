// Spaced repetition: FSRS-5, the scheduler Anki uses, with Anki-style learning steps.
//
// Each card has a memory state: stability (s, in days: how long until recall drops to 90%) and
// difficulty (d, 1 to 10). A rating updates both; the next due date is when recall is predicted
// to fall to 90%. New and forgotten cards first go through short steps (1 and 10 minutes) so
// they come back in the same sitting.

export const RATINGS = [
  { g: 1, label: 'Again', key: '1', hint: 'Forgot it' },
  { g: 2, label: 'Hard', key: '2', hint: 'Got it with effort' },
  { g: 3, label: 'Good', key: '3', hint: 'Got it' },
  { g: 4, label: 'Easy', key: '4', hint: 'Instant' },
];

// FSRS-5 default parameters (open-spaced-repetition/fsrs4anki).
const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925,
  1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const DECAY = -0.5;
const FACTOR = 19 / 81;          // makes recall exactly 90% after s days
const RETENTION = 0.9;
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const LEARN_STEPS = [1, 10];     // minutes
const RELEARN_STEPS = [10];
const MAX_DAYS = 3650;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function retrievability(elapsedDays, s) {
  return Math.pow(1 + (FACTOR * elapsedDays) / s, DECAY);
}

const initStability = (g) => W[g - 1];
const initDifficulty = (g) => clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10);

function nextDifficulty(d, g) {
  const delta = -W[6] * (g - 3);
  const damped = d + (delta * (10 - d)) / 9;
  return clamp(W[7] * initDifficulty(4) + (1 - W[7]) * damped, 1, 10);
}

function successStability(d, s, r, g) {
  const hard = g === 2 ? W[15] : 1;
  const easy = g === 4 ? W[16] : 1;
  return s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy);
}

function failStability(d, s, r) {
  return Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
}

const shortTermStability = (s, g) => s * Math.exp(W[17] * (g - 3 + W[18]));

// Days until recall falls to RETENTION.
const intervalFor = (s) => clamp(Math.round((s / FACTOR) * (Math.pow(RETENTION, 1 / DECAY) - 1)), 1, MAX_DAYS);

// A small, repeatable nudge (up to ±5%) so cards learned together don't all come due together.
function fuzz(days, seed) {
  if (days < 3) return days;
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const unit = ((h >>> 0) % 1000) / 1000;
  return Math.max(2, Math.round(days * (0.95 + unit * 0.1)));
}

export function newCard() {
  return { state: 'new', step: 0, due: 0, s: 0, d: 0, reps: 0, lapses: 0, last: 0 };
}

// What happens to `card` if it is rated g at time now. Returns the new card (the old one is not changed).
export function schedule(card, g, now, id = '') {
  const c = { ...(card || newCard()) };
  const elapsed = c.last ? (now - c.last) / DAY : 0;
  const was = c.state;

  // Memory state.
  if (was === 'new') {
    c.s = initStability(g);
    c.d = initDifficulty(g);
  } else if (elapsed < 1) {
    c.s = shortTermStability(c.s, g);
    c.d = nextDifficulty(c.d, g);
  } else {
    const r = retrievability(elapsed, c.s);
    c.s = g === 1 ? failStability(c.d, c.s, r) : successStability(c.d, c.s, r, g);
    c.d = nextDifficulty(c.d, g);
  }
  c.s = clamp(c.s, 0.01, 36500);
  c.reps += 1;
  c.last = now;

  // When it comes back.
  const goodDays = intervalFor(c.s);
  const graduate = (days) => {
    c.state = 'review';
    c.step = 0;
    c.ivl = fuzz(days, id + c.reps);
    c.due = now + c.ivl * DAY;
  };
  const stepTo = (steps, i) => {
    c.step = i;
    c.ivl = 0;
    c.due = now + steps[i] * MINUTE;
  };

  if (was === 'new' || was === 'learning') {
    const step = was === 'new' ? 0 : c.step;
    if (g === 1) { c.state = 'learning'; stepTo(LEARN_STEPS, 0); }
    else if (g === 2) {
      c.state = 'learning';
      c.step = step;
      c.ivl = 0;
      // Hard on the first step waits halfway between the first two steps, as Anki does.
      c.due = now + (step === 0 ? (LEARN_STEPS[0] + LEARN_STEPS[1]) / 2 : LEARN_STEPS[step]) * MINUTE;
    } else if (g === 3) {
      const nextStep = was === 'new' ? 1 : step + 1;
      if (nextStep < LEARN_STEPS.length) { c.state = 'learning'; stepTo(LEARN_STEPS, nextStep); }
      else graduate(goodDays);
    } else graduate(Math.max(goodDays, 4));
  } else if (was === 'relearning') {
    if (g === 1) stepTo(RELEARN_STEPS, 0);
    else if (g === 2) { c.ivl = 0; c.due = now + RELEARN_STEPS[c.step] * MINUTE; }
    else graduate(goodDays);
  } else {
    // A card in review.
    if (g === 1) {
      c.lapses += 1;
      c.state = 'relearning';
      stepTo(RELEARN_STEPS, 0);
    } else {
      const last = card.ivl || 1;
      let days = goodDays;
      if (g === 2) days = Math.max(1, Math.min(days, Math.round(last * 1.2)));
      if (g === 3) days = Math.max(days, last + 1);
      if (g === 4) days = Math.max(days, last + 2);
      graduate(days);
    }
  }
  return c;
}

// The wait each button would give, for the labels under them.
export function preview(card, now, id = '') {
  const out = {};
  for (const { g } of RATINGS) out[g] = schedule(card, g, now, id).due - now;
  return out;
}

export function formatWait(ms) {
  const min = ms / MINUTE;
  if (min < 1) return '<1m';
  if (min < 60) return `${Math.round(min)}m`;
  const hours = min / 60;
  if (hours < 24) return `${Math.round(hours)}h`;
  const days = hours / 24;
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}

// How likely you are to remember the card right now (0 to 1). New cards are 0.
export function recallNow(card, now) {
  if (!card || card.state === 'new' || !card.last) return 0;
  return retrievability((now - card.last) / DAY, card.s);
}

// A card is mature (well known) once its stability passes three weeks.
export function stage(card) {
  if (!card || card.state === 'new') return 'new';
  if (card.state === 'learning' || card.state === 'relearning') return 'learning';
  return card.s >= 21 ? 'mature' : 'young';
}

export { DAY, MINUTE };
