// The daily review page (#/_review) and the review session.
//
// Order of a session: cards still in their short learning steps when they come due, then cards
// due for review with the ones you are most likely to have forgotten first (and the ones you
// have missed most), with a new card after every four reviews, up to the daily new-card limit.

import { RATINGS, schedule, preview, formatWait, recallNow, stage, DAY, MINUTE } from './srs.js?v=52c361b6';
import * as store from './store.js?v=52c361b6';
import { KIND_LABEL, checkAnswer } from './cards.js?v=52c361b6';
import { rowHtml } from './listdraw.js?v=52c361b6';
import { esc, highlightPython, codeHtml } from './pyhighlight.js?v=52c361b6';
import { page, panel, list, meter } from './layout.js?v=52c361b6';
import { allPracticeStats } from './practice.js?v=52c361b6';

const LEARN_AHEAD = 20 * MINUTE;
const REVIEWS_PER_NEW = 4;

let ctx = null;       // { main, deck, filter, md, inline, titleOf }
let session = null;   // the session in progress, kept while you move around the site

// ---------- queues ----------

function split(deck, now, filter) {
  const cards = filter ? deck.filter((c) => filter.includes(c.concept)) : deck;
  const learning = [], review = [], fresh = [], suspended = [];
  for (const card of cards) {
    const st = store.cardState(card.id);
    if (st && st.susp) suspended.push(card);
    else if (!st || st.state === 'new') fresh.push(card);
    else if (st.state === 'review') { if (st.due <= now) review.push(card); }
    else if (st.due <= now) learning.push(card);
  }
  learning.sort((a, b) => store.cardState(a.id).due - store.cardState(b.id).due);
  review.sort((a, b) => {
    const sa = store.cardState(a.id), sb = store.cardState(b.id);
    return recallNow(sa, now) - recallNow(sb, now) || sb.lapses - sa.lapses;
  });
  const allowed = filter ? fresh.length : Math.max(0, (store.settings().newPerDay ?? 10) - store.newSeenToday(now));
  return { learning, review, fresh: fresh.slice(0, allowed), freshTotal: fresh.length, suspended, cards };
}

function nextDue(deck) {
  let soonest = Infinity;
  for (const card of deck) {
    const st = store.cardState(card.id);
    if (st && !st.susp && st.state !== 'new' && st.due < soonest) soonest = st.due;
  }
  return soonest;
}

// The number shown beside "Review" in the sidebar.
export function dueCount(deck, now = Date.now()) {
  const q = split(deck, now, null);
  return { due: q.learning.length + q.review.length, fresh: q.fresh.length };
}

// ---------- session ----------

function startSession(filter, { everything = false } = {}) {
  const now = Date.now();
  const q = split(ctx.deck, now, filter);
  let review = q.review.map((c) => c.id);
  let fresh = q.fresh.map((c) => c.id);
  if (everything && !review.length && !fresh.length && !q.learning.length) {
    // "Study these anyway" on a term page: every card of the concept, the least known first.
    review = q.cards.filter((c) => !q.suspended.includes(c)).sort((a, b) => recallNow(store.cardState(a.id), now) - recallNow(store.cardState(b.id), now)).map((c) => c.id);
  }
  session = {
    filter, learning: new Set(q.learning.map((c) => c.id)), review, fresh, sinceNew: 0,
    current: null, revealed: false, typed: '', result: null, choice: null, done: 0, again: 0, shownAt: 0,
  };
  pick();
}

function pick() {
  const now = Date.now();
  const s = session;
  const learningDue = [...s.learning].map((id) => [id, store.cardState(id)]).filter(([, st]) => st && st.due <= now).sort((a, b) => a[1].due - b[1].due);
  let id = null;
  if (learningDue.length) id = learningDue[0][0];
  else if (s.review.length && (!s.fresh.length || s.sinceNew < REVIEWS_PER_NEW)) { id = s.review.shift(); s.sinceNew += 1; }
  else if (s.fresh.length) { id = s.fresh.shift(); s.sinceNew = 0; }
  else if (s.review.length) id = s.review.shift();
  else {
    const ahead = [...s.learning].map((x) => [x, store.cardState(x)]).filter(([, st]) => st && st.due <= now + LEARN_AHEAD).sort((a, b) => a[1].due - b[1].due);
    if (ahead.length) id = ahead[0][0];
  }
  s.current = id ? ctx.deck.find((c) => c.id === id) || null : null;
  if (id && !s.current) return pick();
  s.revealed = false;
  s.typed = '';
  s.result = null;
  s.choice = null;
  s.shownAt = now;
}

function remaining() {
  const s = session;
  return s.review.length + s.fresh.length + s.learning.size + (s.current && !s.learning.has(s.current.id) ? 1 : 0);
}

function rate(g) {
  const s = session;
  const card = s.current;
  if (!card || !s.revealed) return;
  const now = Date.now();
  const before = store.cardState(card.id);
  const after = schedule(before, g, now, card.id);
  store.saveReview(card.id, before, after, g, now);
  s.done += 1;
  if (g === 1) s.again += 1;
  if (after.state === 'learning' || after.state === 'relearning') s.learning.add(card.id);
  else s.learning.delete(card.id);
  pick();
  paint();
}

function reveal() {
  const s = session;
  if (!s.current || s.revealed) return;
  const card = s.current;
  if (['predict', 'syntax', 'missing', 'visual'].includes(card.kind)) {
    const input = ctx.main.querySelector('.card-input');
    s.typed = input ? input.value : '';
    s.result = s.typed.trim() ? checkAnswer(card, s.typed) : null;
  }
  s.revealed = true;
  paint();
}

// ---------- drawing a card ----------

const box = (items) => rowHtml({ label: '', slots: items, len: items.length }, { label: false });

function frontHtml(card) {
  const { md, inline } = ctx;
  switch (card.kind) {
    case 'definition':
      return `<p class="card-big">${esc(card.front)}</p><p class="card-ask">What is it? Answer in your own words, then check.</p>`;
    case 'reverse':
      return `<div class="card-text">${md(card.front)}</div><p class="card-ask">Which term is this?</p>`;
    case 'custom':
      return `<div class="card-text">${md(card.front)}</div>`;
    case 'predict':
      return `<p class="card-ask">What does this print? If it raises an error, write the error's name.</p>${codeHtml(card.code)}${typed('Output', true)}`;
    case 'syntax':
      return `<p class="card-text">${inline(card.q)}</p>${codeHtml(card.setup)}${typed('Your code')}`;
    case 'missing':
      return `<p class="card-ask">What goes in the gap (____)?</p>${codeHtml(card.code)}${typed('Fill in')}`;
    case 'choose':
      return `<p class="card-text">${inline(card.q)}</p><p class="card-ask">Which list operation? Say it, then check.</p>`;
    case 'visual':
      return `<p class="card-ask">One line of code turned the first list into the second. Which line?</p>
        <div class="card-visual"><span class="small muted">before</span>${box(card.rows.before)}<span class="small muted">after</span>${box(card.rows.after)}</div>${typed('The line')}`;
    case 'effect':
      return `<p class="card-ask">What does this do to <code>nums</code>?</p>${codeHtml(card.front)}
        <div class="card-choices choices">${card.options.map((o, i) => {
          const mark = session.revealed ? `${o === card.back ? ' right' : ''}${o === session.choice && o !== card.back ? ' picked no' : ''}` : '';
          return `<button type="button" data-choice="${esc(o)}" class="${mark.trim()}">${i + 1}. ${esc(o)}</button>`;
        }).join('')}</div>`;
    case 'complexity':
      return `<p class="card-ask">As the list gets longer, how does the time for this grow?</p>${codeHtml(card.front)}`;
    default:
      return esc(card.front || '');
  }
}

function typed(label, multiline = false) {
  const value = esc(session.typed || '');
  const field = multiline
    ? `<textarea class="card-input" rows="2" spellcheck="false" autocapitalize="off" placeholder="Type what Python prints">${value}</textarea>`
    : `<input class="card-input" spellcheck="false" autocapitalize="off" autocomplete="off" value="${value}" placeholder="Type your answer">`;
  return `<label class="card-typed"><span>${esc(label)}</span>${field}</label>`;
}

function backHtml(card) {
  const { md, inline } = ctx;
  const s = session;
  const verdict = s.result
    ? s.result.ok === true ? `<p class="verdict ok">Right.${s.result.note ? ' ' + esc(s.result.note) : ''}</p>`
      : s.result.ok === false ? `<p class="verdict no">Not quite.${s.result.note ? ' ' + esc(s.result.note) : ''} Compare with the answer.</p>`
        : `<p class="verdict">${esc(s.result.note)}</p>` : '';
  const choice = card.kind === 'effect' && s.choice
    ? (s.choice === card.back ? '<p class="verdict ok">Right.</p>' : `<p class="verdict no">You picked “${esc(s.choice)}”.</p>`) : '';
  let body;
  switch (card.kind) {
    case 'definition':
      body = `<div class="card-text">${md(card.back)}</div>${card.code ? codeHtml(card.code) : ''}`;
      break;
    case 'reverse':
      body = `<p class="card-big">${esc(card.back)}</p>`;
      break;
    case 'custom':
      body = `<div class="card-text">${md(card.back)}</div>`;
      break;
    case 'predict':
      body = `<p class="small muted">Python prints</p><pre class="card-out">${esc(card.expected.replace(/\n$/, '') || '(nothing)')}</pre>`;
      break;
    case 'syntax':
    case 'missing':
    case 'visual':
      body = `<p class="small muted">Answer</p>${codeHtml(card.a)}`;
      break;
    case 'choose':
      body = `${codeHtml(card.a)}<p class="card-why">${inline(card.why)}</p>`;
      break;
    case 'effect':
      body = `<p class="card-big small-big">${esc(card.back)}</p><p class="card-why">${inline(card.why)}</p>`;
      break;
    case 'complexity':
      body = `<p class="card-big small-big"><code>${esc(card.back)}</code></p><p class="card-why">${inline(card.why)}</p>`;
      break;
    default:
      body = esc(card.back || '');
  }
  return verdict + choice + body;
}

function cardActions(card) {
  const links = [`<a href="${card.href}">${card.op ? 'Open in the playground' : 'Open the term'}</a>`];
  if (card.op) links.push(`<a href="#/_practice/${card.op}">Practice ${esc(card.title.replace(/^list /, ''))}</a>`);
  links.push('<button type="button" class="linkish" data-suspend title="Never show this card again (undo from the review page)">Suspend card</button>');
  return `<p class="card-links small">${links.join(' · ')}</p>`;
}

function sessionHtml() {
  const s = session;
  const card = s.current;
  const crumbs = [['Review', '#/_review'], [s.filter ? 'Selected cards' : 'Session']];
  const keys = panel('Keys', `<ul class="keys">
    <li><kbd>Space</kbd>show the answer</li>
    <li><kbd>Enter</kbd>check a typed answer</li>
    <li><kbd>1</kbd>Again <kbd>2</kbd>Hard</li>
    <li><kbd>3</kbd>Good <kbd>4</kbd>Easy</li>
  </ul>`);
  const progress = panel('This session', `<p><strong>${s.done}</strong> done · <strong>${remaining()}</strong> left${s.done ? ` · ${s.done - s.again} remembered` : ''}</p>
    <p class="small muted">Missed cards come back in a minute, then ten.</p>`);
  if (!card) {
    const soon = nextDue(ctx.deck);
    return page({
      crumbs, actions: '<button type="button" data-end>Back to overview</button>',
      main: `<section class="review">
        <h1 class="page-title">${s.done ? 'Done for now' : 'Nothing to review'}</h1>
        <p class="summary-line">${s.done ? `${s.done} ${s.done === 1 ? 'card' : 'cards'}, ${s.done - s.again} remembered.` : 'Nothing is due right now.'} ${Number.isFinite(soon) ? `The next card is due in ${formatWait(Math.max(0, soon - Date.now()))}.` : ''}</p>
        <p class="actions"><a href="#/_practice">Practice instead</a> <a href="#/_play/list">Open the playground</a></p>
      </section>`,
      rail: progress,
    });
  }
  const st = store.cardState(card.id);
  const waits = s.revealed ? preview(st, Date.now(), card.id) : null;
  const suggest = s.result && s.result.ok === false ? 1 : (card.kind === 'effect' && s.choice && s.choice !== card.back) ? 1 : 0;
  const needsTyping = ['predict', 'syntax', 'missing', 'visual'].includes(card.kind);
  return page({
    crumbs,
    actions: `<span class="bar-note">${remaining()} left · ${s.done} done</span><button type="button" data-end>End</button>`,
    main: `<section class="review">
    <article class="card${s.revealed ? ' revealed' : ''}" data-card="${esc(card.id)}">
      <p class="card-meta"><span class="card-kind">${esc(KIND_LABEL[card.kind] || card.kind)}</span> · <a href="${card.href}">${esc(card.title)}</a>${!st ? ' · <span class="new-tag">new</span>' : st.lapses >= 3 ? ` · <span class="leech" title="Missed ${st.lapses} times">missed ${st.lapses}×</span>` : ''}</p>
      <div class="card-front">${frontHtml(card)}</div>
      ${s.revealed ? `<div class="card-back">${backHtml(card)}</div>` : ''}
    </article>
    ${s.revealed
      ? `<div class="rate" role="group" aria-label="How well did you know it?">${RATINGS.map((r) => `<button type="button" data-rate="${r.g}" class="rate-${r.g}${suggest === r.g ? ' suggest' : ''}" title="${esc(r.hint)} (key ${r.key})"><span>${r.label}</span><span class="wait">${formatWait(waits[r.g])}</span></button>`).join('')}</div>
         ${cardActions(card)}`
      : `<div class="reveal-row"><button type="button" class="primary" data-reveal>${needsTyping ? 'Check' : 'Show answer'}</button><span class="small muted">${needsTyping ? 'Enter checks. Leave it empty to just see the answer.' : 'Space shows the answer.'} Then rate it 1 to 4.</span></div>`}
  </section>`,
    rail: progress + keys,
  });
}

// ---------- the overview ----------

function conceptStats(deck) {
  const byConcept = new Map();
  const titleOf = new Map(deck.map((c) => [c.concept, { title: c.title, href: c.href, op: c.op }]));
  const byId = new Map(deck.map((c) => [c.id, c]));
  for (const entry of store.reviewLog()) {
    const card = byId.get(entry.id);
    if (!card) continue;
    const s = byConcept.get(card.concept) || { reviews: 0, again: 0, lapses: 0, practice: 0, wrong: 0 };
    s.reviews += 1;
    if (entry.g === 1) s.again += 1;
    byConcept.set(card.concept, s);
  }
  for (const card of deck) {
    const st = store.cardState(card.id);
    if (st && st.lapses) {
      const s = byConcept.get(card.concept) || { reviews: 0, again: 0, lapses: 0, practice: 0, wrong: 0 };
      s.lapses += st.lapses;
      byConcept.set(card.concept, s);
    }
  }
  for (const [op, p] of Object.entries(allPracticeStats())) {
    const concept = `op:${op}`;
    const s = byConcept.get(concept) || { reviews: 0, again: 0, lapses: 0, practice: 0, wrong: 0 };
    s.practice += p.total;
    s.wrong += p.wrong;
    byConcept.set(concept, s);
  }
  return [...byConcept].map(([concept, s]) => {
    const missRate = (s.again + s.wrong) / (s.reviews + s.practice + 2);
    return { concept, ...s, ...(titleOf.get(concept) || { title: concept, href: '#/' }), weakness: missRate + s.lapses * 0.15 };
  });
}

function weakestHtml(stats) {
  const weak = stats.filter((s) => s.again + s.wrong + s.lapses > 0).sort((a, b) => b.weakness - a.weakness).slice(0, 8);
  if (!weak.length) return '<p class="muted small">Nothing yet. Concepts you get wrong will show up here, and they are shown to you first.</p>';
  return `<table class="tbl"><thead><tr><th>Concept</th><th>Remembered</th><th>Practice</th><th></th></tr></thead><tbody>
    ${weak.map((s) => `<tr>
      <td><a href="${s.href}">${esc(s.title)}</a>${s.lapses ? ` <span class="leech">forgot ${s.lapses}×</span>` : ''}</td>
      <td>${s.reviews ? `${Math.round(100 * (1 - s.again / s.reviews))}% of ${s.reviews}` : '–'}</td>
      <td>${s.practice ? `${Math.round(100 * (1 - s.wrong / s.practice))}% of ${s.practice}` : '–'}</td>
      <td class="right"><a href="#/_review/${encodeURIComponent(s.concept)}">Review</a>${s.op ? ` · <a href="#/_practice/${s.op}">Practice</a>` : ''}</td>
    </tr>`).join('')}</tbody></table>`;
}

function areaOf(card) {
  if (card.op) return 'list operations';
  const term = card.slug && ctx.termFolder(card.slug);
  return term ? term.split('/')[0] : 'no folder';
}

function masteryHtml(deck, now) {
  const areas = new Map();
  for (const card of deck) {
    const area = areaOf(card);
    const a = areas.get(area) || { new: 0, learning: 0, young: 0, mature: 0, total: 0 };
    const st = store.cardState(card.id);
    a[st && st.susp ? 'new' : stage(st)] += 1;
    a.total += 1;
    areas.set(area, a);
  }
  const rows = [...areas].sort((a, b) => a[0].localeCompare(b[0])).map(([area, a]) => `<li>
      <div class="ml-head"><span>${esc(area)}</span><span class="n">${a.mature + a.young}/${a.total}</span></div>
      ${meter(a, `${a.mature} known well, ${a.young} learned, ${a.learning} learning, ${a.new} not started`)}
    </li>`).join('');
  return `<ul class="mastery-list">${rows}</ul>
    <p class="legend small muted"><span class="sw b-mature"></span> known well <span class="sw b-young"></span> learned <span class="sw b-learning"></span> learning <span class="sw b-new"></span> not started</p>`;
}

function historyHtml(now) {
  const days = [];
  const start = store.dayStart(now);
  for (let i = 29; i >= 0; i--) days.push({ t: start - i * DAY, n: 0, again: 0 });
  const first = days[0].t;
  for (const e of store.reviewLog()) {
    if (e.t < first) continue;
    const day = days[Math.min(29, Math.floor((store.dayStart(e.t) - first) / DAY + 0.5))];
    if (!day) continue;
    day.n += 1;
    if (e.g === 1) day.again += 1;
  }
  const max = Math.max(1, ...days.map((d) => d.n));
  const total = days.reduce((n, d) => n + d.n, 0);
  const missed = days.reduce((n, d) => n + d.again, 0);
  const active = days.filter((d) => d.n).length;
  const label = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const recent = store.reviewLog().slice(-8).reverse().map((e) => {
    const card = ctx.deck.find((c) => c.id === e.id);
    return `<li><span class="muted">${new Date(e.t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span> ${card ? `<a href="${card.href}">${esc(card.title)}</a> <span class="muted">${esc(KIND_LABEL[card.kind] || '')}</span>` : esc(e.id)} <span class="rated r${e.g}">${RATINGS[e.g - 1].label}</span></li>`;
  }).join('');
  return `<div class="hist" role="img" aria-label="Reviews per day for the last 30 days">
      ${days.map((d) => `<span class="hist-day" title="${label(d.t)}: ${d.n} reviews${d.again ? `, ${d.again} forgotten` : ''}"><span class="hist-bar" style="height:${(100 * d.n) / max}%"><span class="hist-again" style="height:${d.n ? (100 * d.again) / d.n : 0}%"></span></span></span>`).join('')}
    </div>
    <p class="small muted">Last 30 days: ${total} reviews on ${active} ${active === 1 ? 'day' : 'days'}${total ? `, ${Math.round(100 * (1 - missed / total))}% remembered` : ''}. The darker part of each bar is cards you forgot.</p>
    ${recent ? `<ul class="recent small">${recent}</ul>` : ''}`;
}

function overviewHtml() {
  const now = Date.now();
  const { deck, filter } = ctx;
  const q = split(deck, now, filter);
  const due = q.learning.length + q.review.length;
  const total = due + q.fresh.length;
  const todayLog = store.reviewLog().filter((e) => e.t >= store.dayStart(now));
  const remembered = todayLog.filter((e) => e.g > 1).length;
  const first = filter ? deck.find((c) => c.concept === filter[0]) : null;
  const filterTitle = filter ? `${first ? first.title : filter[0]}${filter.length > 1 ? ` and ${filter.length - 1} related` : ''}` : '';
  const soon = nextDue(filter ? q.cards : deck);
  const grouped = (cards) => {
    const counts = new Map();
    cards.forEach((c) => counts.set(c.concept, { n: (counts.get(c.concept)?.n || 0) + 1, c }));
    return [...counts.values()].map(({ n, c }) => ({ href: c.href, text: c.title, n }));
  };
  const start = total
    ? `<button type="button" class="strong" data-start>Start review ${total}</button>`
    : filter && q.cards.length ? '<button type="button" data-start-all>Study them anyway</button>' : '';

  if (filter) {
    return page({
      crumbs: [['Review', '#/_review'], [filterTitle]],
      actions: start,
      main: `<section class="review">
        <h1 class="page-title">${esc(filterTitle)}</h1>
        <p class="summary-line"><strong>${q.cards.length}</strong> ${q.cards.length === 1 ? 'card' : 'cards'}: ${due} due, ${q.fresh.length} new${q.suspended.length ? `, ${q.suspended.length} suspended` : ''}.</p>
        <p class="actions">${total ? `<button type="button" class="primary" data-start>Review ${total}</button>` : q.cards.length ? '<button type="button" class="primary" data-start-all>Study them anyway</button>' : ''}
        ${first ? `<a href="${first.href}">Back to ${esc(first.title)}</a>` : ''}</p>
        ${!total && Number.isFinite(soon) ? `<p class="meta">Next due in ${formatWait(Math.max(0, soon - now))}. Studying early is fine; the schedule takes it into account.</p>` : ''}
        ${q.suspended.length ? `<p class="meta">Suspended: ${q.suspended.map((c) => `${esc(KIND_LABEL[c.kind])} <button type="button" class="linkish" data-unsuspend="${esc(c.id)}">restore</button>`).join(', ')}</p>` : ''}
      </section>`,
      rail: panel('Cards here', list([
        ...grouped([...q.learning, ...q.review]).map((g) => ({ ...g, n: `${g.n} due` })),
        ...grouped(q.fresh).map((g) => ({ ...g, n: `${g.n} new` })),
      ], { empty: 'Nothing due or new.' })),
    });
  }

  const stats = conceptStats(deck);
  return page({
    crumbs: [['Review']],
    actions: '<a href="#/_practice">Practice</a>',
    main: `<section class="review">
      <h1 class="page-title">Review</h1>
      <p class="summary-line"><strong>${due}</strong> due · <strong>${q.fresh.length}</strong> new${q.freshTotal > q.fresh.length ? ` (of ${q.freshTotal} waiting)` : ''} · <strong>${todayLog.length}</strong> done today${todayLog.length ? `, ${remembered} remembered` : ''}</p>
      <p class="actions">${total ? `<button type="button" class="primary" data-start>Start review (${total})</button>` : `<span class="muted">All done for now.${Number.isFinite(soon) ? ` Next card in ${formatWait(Math.max(0, soon - now))}.` : ''}</span>`}</p>
      <div class="cols panel-cols">
        ${panel('Due now', list(grouped([...q.learning, ...q.review]).slice(0, 12), { empty: 'Nothing due.' }), { more: due ? `${due} cards` : '' })}
        ${panel('New next', list(grouped(q.fresh).slice(0, 12), { empty: 'No new cards today.' }), { more: q.fresh.length ? `${q.fresh.length} cards` : '' })}
      </div>
      ${panel('Weakest concepts', weakestHtml(stats), { more: 'shown first' })}
      ${panel('History', historyHtml(now), { more: 'last 30 days' })}
    </section>`,
    rail: [
      panel('Mastery', masteryHtml(deck, now)),
      panel('Settings', `<label class="small setting">New cards a day <input type="number" min="0" max="100" value="${store.settings().newPerDay ?? 10}" data-setting="newPerDay"></label>`),
      panel('Backup', `<p class="small muted">Progress is saved in this browser only.</p>
        <p class="actions"><button type="button" data-export>Export</button> <label class="file-button"><input type="file" accept="application/json,.json" data-import hidden><span>Import</span></label></p>`),
    ].join(''),
  });
}

// ---------- page ----------

function paint() {
  if (!ctx || !ctx.main.isConnected || ctx.route !== location.hash) return;
  ctx.main.innerHTML = session ? sessionHtml() : overviewHtml();
  const input = ctx.main.querySelector('.card-input');
  if (input && !session.revealed) input.focus();
  else ctx.main.querySelector('.review').focus?.();
}

export function renderReview(main, { deck, filter = null, md, inline, termFolder }) {
  document.title = 'Review · pyterms';
  const concepts = filter ? String(filter).split(',').filter(Boolean) : null;
  ctx = { main, deck, filter: concepts, md, inline, termFolder, route: location.hash };
  if (session && String(session.filter) !== String(concepts)) session = null;
  if (session) {
    // Coming back to a session: the deck may have changed.
    if (session.current) session.current = deck.find((c) => c.id === session.current.id) || null;
  }
  paint();
}

export function leaveReview() {
  ctx = null;
}

function handleKey(event) {
  if (!ctx || !session || !ctx.main.isConnected || ctx.route !== location.hash) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const typing = event.target.matches && event.target.matches('input, textarea');
  if (!session.revealed) {
    if (event.key === 'Enter' && typing && !(event.target.tagName === 'TEXTAREA' && event.shiftKey)) {
      event.preventDefault();
      reveal();
    } else if (!typing && (event.key === ' ' || event.key === 'Enter')) {
      event.preventDefault();
      reveal();
    } else if (!typing && session.current && session.current.kind === 'effect' && /^[1-3]$/.test(event.key)) {
      session.choice = session.current.options[Number(event.key) - 1];
      reveal();
    }
    return;
  }
  if (typing) return;
  const r = RATINGS.find((x) => x.key === event.key);
  if (r) {
    event.preventDefault();
    rate(r.g);
  }
}

document.addEventListener('keydown', handleKey);

document.addEventListener('click', (event) => {
  if (!ctx || !ctx.main.contains(event.target)) return;
  const t = event.target;
  if (t.closest('[data-start]')) { startSession(ctx.filter); return paint(); }
  if (t.closest('[data-start-all]')) { startSession(ctx.filter, { everything: true }); return paint(); }
  if (t.closest('[data-end]')) { session = null; return paint(); }
  if (t.closest('[data-reveal]')) return reveal();
  const choice = t.closest('[data-choice]');
  if (choice && session && !session.revealed) { session.choice = choice.dataset.choice; return reveal(); }
  const rateBtn = t.closest('[data-rate]');
  if (rateBtn) return rate(Number(rateBtn.dataset.rate));
  if (t.closest('[data-suspend]') && session && session.current) {
    store.setSuspended(session.current.id, true);
    session.learning.delete(session.current.id);
    pick();
    return paint();
  }
  const un = t.closest('[data-unsuspend]');
  if (un) { store.setSuspended(un.dataset.unsuspend, false); return paint(); }
  if (t.closest('[data-export]')) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([store.exportJson()], { type: 'application/json' }));
    link.download = `pyterms-progress-${store.dayKey(Date.now())}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
});

document.addEventListener('change', async (event) => {
  if (!ctx || !ctx.main.contains(event.target)) return;
  const t = event.target;
  if (t.matches('[data-setting="newPerDay"]')) {
    store.setSetting('newPerDay', Math.max(0, Math.min(100, Number(t.value) || 0)));
    paint();
  }
  if (t.matches('[data-import]') && t.files[0]) {
    try {
      const n = store.importJson(await t.files[0].text());
      alertInline(`Imported progress for ${n} cards.`);
    } catch (error) {
      alertInline(error.message || 'That file could not be read.');
    }
  }
});

function alertInline(text) {
  paint();
  const p = document.createElement('p');
  p.className = 'meta';
  p.textContent = text;
  (ctx.main.querySelector('.rail') || ctx.main.querySelector('.review')).appendChild(p);
}

// For term and operation pages: how many cards a concept has and how many are due.
export function conceptCounts(deck, concepts, now = Date.now()) {
  const cards = deck.filter((c) => concepts.includes(c.concept));
  let due = 0, fresh = 0, known = 0;
  for (const card of cards) {
    const st = store.cardState(card.id);
    if (st && st.susp) continue;
    if (!st || st.state === 'new') fresh += 1;
    else if (st.due <= now) due += 1;
    if (st && stage(st) === 'mature') known += 1;
  }
  return { total: cards.length, due, fresh, known };
}

// ---------- summaries for other pages (home, term pages) ----------

function groupByConcept(cards) {
  const groups = new Map();
  for (const c of cards) {
    const g = groups.get(c.concept) || { concept: c.concept, title: c.title, href: c.href, n: 0 };
    g.n += 1;
    groups.set(c.concept, g);
  }
  return [...groups.values()];
}

// What is due now and what is new today, grouped by concept.
export function todayLists(deck, now = Date.now()) {
  const q = split(deck, now, null);
  return { due: groupByConcept([...q.learning, ...q.review]), fresh: groupByConcept(q.fresh), nextDue: nextDue(deck) };
}

// The concepts you miss most: reviews forgotten, practice answers wrong, lapses.
export function weakestConcepts(deck, limit = 5) {
  return conceptStats(deck).filter((s) => s.again + s.wrong + s.lapses > 0).sort((a, b) => b.weakness - a.weakness).slice(0, limit);
}

// How far along a set of concepts is: cards not started, learning, learned and known well.
export function stageCounts(deck, concepts, now = Date.now()) {
  const set = new Set(concepts);
  const out = { new: 0, learning: 0, young: 0, mature: 0, total: 0, due: 0 };
  for (const card of deck) {
    if (!set.has(card.concept)) continue;
    const st = store.cardState(card.id);
    if (st && st.susp) continue;
    out[stage(st)] += 1;
    out.total += 1;
    if (st && st.state !== 'new' && st.due <= now) out.due += 1;
  }
  return out;
}

export { formatWait };
