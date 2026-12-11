// The interactive parts of a term page, shared by your own terms and the list operation pages:
// a playground to try it in, the reference facts, a worked example, common mistakes, related
// ideas, and the cards and practice for it.

import { OPS, opByKey, GROUPS, opHref, findOp } from './listops.js?v=52c361b6';
import { mountListLab } from './playground.js?v=52c361b6';
import { conceptCounts } from './review.js?v=52c361b6';
import { conceptOfOp, conceptOfTerm } from './cards.js?v=52c361b6';
import { simulate, errorText } from './minipy.js?v=52c361b6';
import * as store from './store.js?v=52c361b6';
import { esc, highlightPython, codeHtml } from './pyhighlight.js?v=52c361b6';
import { page, panel, list } from './layout.js?v=52c361b6';
import { LEVELS } from './practice.js?v=52c361b6';

export const LIST_BASICS = ['append', 'insert', 'pop', 'remove', 'getitem', 'slice', 'sort', 'len'];

// Which playground a term has: from "playground:" in its header, or found from its name
// ("list", "list.append()", "append()").
export function playgroundFor(term) {
  const asked = (term.playground || '').trim().toLowerCase();
  if (asked === 'none' || asked === 'off') return null;
  if (asked === 'list' || (!asked && term.slug === 'list')) return { kind: 'list' };
  const op = findOp(asked.replace(/^list\./, 'list.')) || findOp(asked && !asked.includes('.') ? `.${asked}` : asked);
  if (op) return { kind: 'op', op };
  if (asked) return null;
  for (const name of [term.term, ...(term.aliases || [])]) {
    const found = findOp(name);
    if (found) return { kind: 'op', op: found };
  }
  return null;
}

// The concepts whose cards belong on a page.
export function conceptsFor(term, play) {
  const out = term ? [conceptOfTerm(term.slug)] : [];
  if (play && play.kind === 'op') out.push(conceptOfOp(play.op.key));
  if (play && play.kind === 'list') out.push(...OPS.map((op) => conceptOfOp(op.key)));
  return out;
}

export function exampleCode(op) {
  const defaults = op.inputs.map((i) => i.value || '');
  const line = op.build(...defaults);
  const start = 'nums = [3, 1, 2]';
  let code;
  if (op.group === 'mutates') code = `${start}\n${line}\nprint(nums)`;
  else code = `${start}\nprint(${line})`;
  const r = simulate(code);
  const out = (r.output + (r.error ? errorText(r.error) : '')).trim();
  const lines = code.split('\n');
  const last = lines.pop();
  return `${lines.join('\n')}\n${last}${' '.repeat(Math.max(2, 24 - last.length))}# ${out}`;
}

const lower = (text) => (/^(None|True|False)\b/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1));

export function referenceHtml(op, { refLink }) {
  const group = GROUPS[op.group];
  const params = op.params.length
    ? `<ul class="params">${op.params.map(([name, desc]) => `<li><code>${esc(name)}</code> ${esc(desc)}</li>`).join('')}</ul>`
    : '<span class="muted">none</span>';
  return `<dl class="ref">
    <dt>Syntax</dt><dd><code>${esc(op.form)}</code></dd>
    <dt>Parameters</dt><dd>${params}</dd>
    <dt>Returns</dt><dd>${esc(op.returns)}</dd>
    <dt>Effect</dt><dd><span class="badge g-${op.group}">${esc(group.label)}</span> ${esc(group.explain)}</dd>
    <dt>Time</dt><dd><code>${esc(op.time)}</code> ${esc(op.timeWhy)} <span class="small">${refLink('big O notation', 'What does O(n) mean?')}</span></dd>
    <dt>Space</dt><dd><code>${esc(op.space)}</code> extra memory</dd>
  </dl>`;
}

export function mistakesHtml(op) {
  return `<ul class="mistakes">${op.mistakes.map(([code, why]) => `<li><code>${esc(code)}</code> ${esc(why)}</li>`).join('')}</ul>`;
}

function relatedHtml(op, refLink) {
  const ops = op.related.map((k) => opByKey.get(k)).filter(Boolean);
  return `<dl class="rels">
    <dt>Compare with</dt><dd>${ops.map((o) => `<a href="${opHref(o.key)}"><code>${esc(o.title)}</code></a>`).join(', ')}</dd>
    <dt>Words used</dt><dd>${['list', ...op.terms].map((t) => refLink(t)).join(', ')}</dd>
  </dl>`;
}

export function studyHtml(deck, concepts, { op = null, label = 'this' } = {}) {
  const c = conceptCounts(deck, concepts);
  const parts = [];
  if (c.total) {
    const target = `#/_review/${encodeURIComponent(concepts.join(','))}`;
    parts.push(`<p><strong>${c.total}</strong> ${c.total === 1 ? 'card' : 'cards'}: ${c.due} due, ${c.fresh} new, ${c.known} known well. <a href="${target}">${c.due + c.fresh ? `Review ${c.due + c.fresh} now` : 'Study them'}</a></p>`);
  } else {
    parts.push('<p class="muted">No cards yet. A definition, or a <code>## Cards</code> section with Q: and A: lines, makes some.</p>');
  }
  if (op) {
    const p = store.practiceState(op.key);
    parts.push(`<p>Practice: level ${p.level} of 5, ${esc(LEVELS[p.level - 1].toLowerCase())}. <a href="#/_practice/${op.key}">Practice ${esc(op.title)}</a></p>`);
  } else if (concepts.some((x) => x.startsWith('op:'))) {
    parts.push('<p><a href="#/_practice">Practice list operations</a></p>');
  }
  return `<div class="study">${parts.join('')}</div>`;
}

// ---------- the operation pages (#/_play/list/<op>) ----------

export function renderOpPage(main, op, { refLink, deck, notesFor }) {
  document.title = `${op.title} · Lists · pyterms`;
  const notes = notesFor(op);
  const concept = conceptOfOp(op.key);
  const name = op.title.includes('nums') ? op.title : 'list.' + op.title;
  const opsNav = Object.entries(GROUPS).flatMap(([group, info]) => [
    { heading: info.label },
    ...OPS.filter((o) => o.group === group).map((o) => ({ href: opHref(o.key), html: `<code>${esc(o.title)}</code>`, current: o.key === op.key, n: esc(o.time.match(/^O\([^)]*\)/)[0]) })),
  ]);
  const ops = op.related.map((k) => opByKey.get(k)).filter(Boolean);
  main.innerHTML = page({
    crumbs: [['Playground', '#/_play'], ['Lists', '#/_play/list'], [op.title]],
    actions: `<a href="#/_practice/${op.key}">Practice</a><a href="#/_review/${encodeURIComponent(concept)}">Review cards</a>`,
    main: `<article class="entry op-page">
      <div class="entry-head"><h1><code class="h-code">${esc(name)}</code></h1></div>
      <p class="lead">${esc(op.does)}</p>
      <p class="op-badges"><span class="badge g-${op.group}">${esc(GROUPS[op.group].label)}</span> returns ${esc(lower(op.returns))} · <code>${esc(op.time)}</code></p>

      <h2 class="sec">Try it</h2>
      <div id="op-lab"></div>

      <h2 class="sec">Reference</h2>
      ${referenceHtml(op, { refLink })}

      <h2 class="sec">Example</h2>
      ${codeHtml(exampleCode(op))}

      <h2 class="sec">Common mistakes</h2>
      ${mistakesHtml(op)}
    </article>`,
    rail: [
      panel('List operations', list(opsNav), { more: '<a href="#/_play/list">All in one</a>' }),
      panel('Study', studyHtml(deck, [concept], { op })),
      panel('Related', `<dl class="rail-rels">
        <dt>Compare with</dt><dd>${ops.map((o) => `<a href="${opHref(o.key)}"><code>${esc(o.title)}</code></a>`).join(', ')}</dd>
        <dt>Words used</dt><dd>${['list', ...op.terms].map((t) => refLink(t)).join(', ')}</dd>
        ${notes ? `<dt>Your notes</dt><dd>${notes}</dd>` : ''}
      </dl>`),
    ].join(''),
  });
  mountListLab(main.querySelector('#op-lab'), { focus: op.key, compact: true });
}

// ---------- extra sections on your own term pages ----------

export function termExtrasHtml(term, play, { deck, refLink }) {
  const concepts = conceptsFor(term, play);
  let html = '';
  if (play) {
    html += `<h2 class="sec">Try it</h2><div id="term-lab"></div>`;
    if (play.kind === 'list') html += `<p class="small"><a href="#/_play/list">All ${OPS.length} list operations in the playground</a></p>`;
    if (play.kind === 'op') {
      html += `<h2 class="sec">Reference</h2>${referenceHtml(play.op, { refLink })}<h2 class="sec">Common mistakes</h2>${mistakesHtml(play.op)}`;
    }
  }
  return html;
}

export function mountTermExtras(main, play) {
  const holder = main.querySelector('#term-lab');
  if (!holder || !play) return;
  mountListLab(holder, { focus: play.kind === 'op' ? play.op.key : LIST_BASICS, compact: true });
}
