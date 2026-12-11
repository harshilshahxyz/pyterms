// The lists playground: nums drawn as boxes, a control for every list operation, the result
// of the last one (before, after, what it returned, whether it changed the list, how long it
// takes) and a step-by-step replay of how Python did it.
//
// It is a simulation (assets/minipy.js and listops.js). "Check in real Python" runs the same
// lines in Pyodide and compares.

import { OPS, opByKey, GROUPS, opHref } from './listops.js?v=52c361b6';
import { Interp, parseLiteral, errorText, Unsupported } from './minipy.js?v=52c361b6';
import { repr } from './pyvalue.js?v=52c361b6';
import { rowHtml, rowFromList, captureBoxes, animateBoxes } from './listdraw.js?v=52c361b6';
import { mountPlayer } from './player.js?v=52c361b6';
import { runPython, pythonStatus } from './pyrun.js?v=52c361b6';
import { esc, highlightPython } from './pyhighlight.js?v=52c361b6';
import { page, panel, list } from './layout.js?v=52c361b6';

const STORE = 'pyterms.lab';
const DEFAULT_START = '[3, 1, 2]';
const MAX_ITEMS = 24;

const BUTTON = {
  append: 'Append', extend: 'Extend', insert: 'Insert', remove: 'Remove', pop: 'Pop', sort: 'Sort', reverse: 'Reverse',
  clear: 'Clear', setitem: 'Set', delitem: 'Delete', len: 'Len', getitem: 'Get', count: 'Count', index: 'Index',
  contains: 'Check', slice: 'Slice', sorted: 'Sorted', copy: 'Copy', concat: 'Add',
};

// ---------- state ----------

const lab = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved && typeof saved.start === 'string' && Array.isArray(saved.lines)) return { cap: false, neg: true, ...saved };
  } catch { /* fine */ }
  return { start: DEFAULT_START, lines: [], cap: false, neg: true };
})();

function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ start: lab.start, lines: lab.lines.slice(-200), cap: lab.cap, neg: lab.neg })); } catch { /* fine */ }
}

// Run the start line and every line since, from scratch. Returns the shell transcript and the
// variables. Only the last line is traced, since only it can be stepped through.
function replay() {
  const env = new Map();
  const entries = [];
  const first = new Interp({ env });
  const r0 = first.run(`nums = ${lab.start}`);
  if (r0.error) {
    lab.start = DEFAULT_START;
    return replay();
  }
  entries.push({ code: `nums = ${lab.start}`, out: '', error: null, events: [] });
  lab.lines.forEach((code, i) => {
    const interp = new Interp({ env, repl: true, trace: i === lab.lines.length - 1 });
    const r = interp.run(code);
    entries.push({ code, out: r.output, error: r.error, events: r.events, value: r.value });
  });
  return { env, entries };
}

// ---------- drawing ----------

const groupBadge = (op) => `<span class="badge g-${op.group}" title="${esc(GROUPS[op.group].explain)}">${esc(GROUPS[op.group].label)}</span>`;

// Each control reads as the code it runs, with boxes where the arguments go.
const TEMPLATE = {
  append: 'nums.append({x})', extend: 'nums.extend({iterable})', insert: 'nums.insert({i}, {x})', remove: 'nums.remove({x})',
  pop: 'nums.pop({i})', sort: 'nums.sort(reverse={reverse})', reverse: 'nums.reverse()', clear: 'nums.clear()',
  setitem: 'nums[{i}] = {x}', delitem: 'del nums[{i}]', len: 'len(nums)', getitem: 'nums[{i}]', count: 'nums.count({x})',
  index: 'nums.index({x})', contains: '{x} in nums', slice: 'nums[{start}:{stop}:{step}]', sorted: 'sorted(nums)',
  copy: 'nums.copy()', concat: 'nums + {other}',
};

function opRow(op, { focus = false } = {}) {
  const field = (input) => {
    if (input.choices) {
      return `<select name="${esc(input.name)}" aria-label="${esc(input.name)}">${input.choices.map((c) => `<option${c === input.value ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
    }
    const width = Math.max(2, Math.min(12, (input.value || input.placeholder || '').length + 1));
    return `<input name="${esc(input.name)}" value="${esc(input.value)}" placeholder="${esc(input.placeholder || '')}" aria-label="${esc(input.name)}" title="${esc(input.name)}" autocomplete="off" spellcheck="false" style="width:${width + 1}ch">`;
  };
  const byName = new Map(op.inputs.map((input) => [input.name, input]));
  const code = esc(TEMPLATE[op.key]).replace(/\{(\w+)\}/g, (_, name) => field(byName.get(name)));
  return `<form class="op-row${focus ? ' focus' : ''}" data-op="${op.key}">
    <code class="op-code">${code}</code>
    <button type="submit"${focus ? ' class="primary"' : ''} title="${esc(op.does)}">${BUTTON[op.key] || 'Run'}</button>
  </form>`;
}

function opsPanel(focusKey, compact) {
  if (compact && Array.isArray(focusKey)) {
    return `<div class="ops">${focusKey.map((k) => opByKey.get(k)).filter(Boolean).map((op) => opRow(op)).join('')}</div>`;
  }
  if (compact) {
    const focus = opByKey.get(focusKey);
    const others = focus ? focus.related.map((k) => opByKey.get(k)).filter(Boolean) : [];
    return `<div class="ops">${focus ? opRow(focus, { focus: true }) : ''}${others.length ? `<p class="ops-h">Compare with</p>${others.map((op) => opRow(op)).join('')}` : ''}</div>`;
  }
  const grouped = (keys) => Object.entries(GROUPS).map(([group, info]) => {
    const ops = OPS.filter((op) => op.group === group && keys.includes(op.key));
    return ops.length ? `<p class="ops-h"><span class="dot g-${group}"></span>${esc(info.label)}</p>${ops.map((op) => opRow(op, { focus: op.key === focusKey })).join('')}` : '';
  }).join('');
  const more = OPS.map((op) => op.key).filter((k) => !CORE.includes(k));
  return `<div class="ops">${grouped(CORE)}
    <details class="more-ops"><summary>${more.length} more operations</summary>${grouped(more)}</details>
  </div>`;
}

// The operations shown straight away on the lists page; the others are one click away.
const CORE = ['append', 'extend', 'insert', 'remove', 'pop', 'sort', 'reverse', 'slice', 'sorted', 'len', 'getitem', 'count', 'index'];

function varsHtml(env) {
  const rows = [];
  const others = [];
  for (const [name, value] of env) {
    if (name === 'nums') continue;
    if (value.t === 'list') rows.push(`<div class="var-list">${rowHtml(rowFromList(value, name), { keyed: true })}</div>`);
    else others.push(`<span class="var"><code>${esc(name)} = ${esc(repr(value))}</code></span>`);
  }
  return rows.join('') + (others.length ? `<p class="vars-line">${others.join(' ')}</p>` : '');
}

function effectOf(entry) {
  const ev = entry.events[entry.events.length - 1];
  if (!ev) return null;
  const op = opByKey.get(ev.key === 'extend' && /\+=/.test(entry.code) ? 'extend' : ev.key);
  const changed = ev.before.text !== ev.after.text || ev.before.cap !== ev.after.cap;
  return { ev, op, changed };
}

function resultHtml(entry) {
  if (!entry || entry.code.startsWith('nums = ') && !entry.events.length) {
    return `<ol class="lab-steps small muted">
      <li>Press a button such as <strong>Append</strong>${view && view.compact ? '' : ' on the right'}, or type a line of Python after <code>&gt;&gt;&gt;</code>.</li>
      <li>Watch the boxes change. What happened shows up here.</li>
      <li>Press <strong>Step through</strong> to replay it one step at a time.</li>
    </ol>`;
  }
  const fx = effectOf(entry);
  const err = entry.error;
  const head = `<pre class="res-code"><code><span class="prompt">&gt;&gt;&gt; </span>${highlightPython(entry.code)}${entry.out ? '\n' + esc(entry.out.replace(/\n$/, '')) : ''}</code></pre>`;
  if (err instanceof Unsupported) return head + `<p class="res-note">${esc(err.message)}</p>`;
  if (!fx) {
    return head + (err ? `<p class="res-err">${esc(errorText(err))}</p>${hintFor(err, entry)}` : '<p class="muted small">No list operation on this line.</p>');
  }
  const { ev, op, changed } = fx;
  const name = ev.name || 'the list';
  const returned = ev.error ? null : ev.value;
  const statement = ['setitem', 'delitem'].includes(ev.key);
  const returnedText = statement ? 'nothing: it is a statement, not an expression' : returned ? repr(returned) : '';
  const newList = returned && returned.t === 'list' && returned !== ev.list;
  const effect = ev.error
    ? (changed ? `Raised an error part-way through; ${name} was left partly changed.` : `Raised an error, so ${name} did not change.`)
    : changed ? `Changed ${name} in place.` : op && op.group === 'new' ? `Built a new ${returned && returned.t === 'list' ? 'list' : 'value'}. ${name} did not change.` : `Only read ${name}. Nothing changed.`;
  const many = entry.events.length > 1
    ? `<p class="small muted">This line did ${entry.events.length} list operations: ${entry.events.map((e, i) => `<button type="button" class="linkish" data-step="${i}">${esc(opByKey.get(e.key) ? opByKey.get(e.key).title : e.key)}</button>`).join(', ')}.</p>` : '';
  return `${head}
    <dl class="res">
      <dt>Before</dt><dd>${rowHtml({ label: '', slots: ev.before.items, len: ev.before.items.length }, { label: false })}</dd>
      <dt>After</dt><dd>${rowHtml({ label: '', slots: ev.after.items, len: ev.after.items.length, hi: diffMarks(ev.before.items, ev.after.items) }, { label: false })}</dd>
      ${ev.error ? `<dt>Error</dt><dd class="res-err">${esc(errorText(ev.error))}</dd>` : `<dt>Gave back</dt><dd>${newList ? rowHtml(rowFromList(returned, ''), { label: false }) + '<span class="small muted">a new list</span>' : `<code>${esc(returnedText)}</code>`}</dd>`}
      <dt>What happened</dt><dd><span class="badge ${ev.error ? 'g-err' : changed ? 'g-mutates' : op && op.group === 'new' ? 'g-new' : 'g-reads'}">${ev.error ? 'Error' : changed ? 'Changed the list' : op && op.group === 'new' ? 'New value' : 'Read only'}</span> ${esc(!ev.error && op && (changed ? op.group === 'mutates' : op.group !== 'mutates') ? GROUPS[op.group].explain : effect)}</dd>
      ${op ? `<dt>Speed</dt><dd><code>${esc(op.time)}</code> <span class="small">${esc(op.timeWhy)}</span></dd>` : ''}
    </dl>
    ${ev.error ? hintFor(ev.error, entry) : ''}
    ${many}
    <p class="res-actions"><button type="button" data-step="${entry.events.length - 1}">Step through</button> <span class="small muted">how Python does it, one step at a time</span>${op ? ` <a class="small" href="${opHref(op.key)}">About ${esc(op.title)}</a>` : ''}</p>`;
}

// Mark boxes that are new in `after` (not in `before`).
function diffMarks(before, after) {
  const had = new Set(before);
  const out = {};
  after.forEach((v, i) => { if (!had.has(v)) out[i] = 'new'; });
  return out;
}

function hintFor(error, entry) {
  const text = errorText(error);
  const m = text.match(/^NameError: name '(\w+)' is not defined/);
  if (m) return `<p class="res-hint">Text needs quotes. Python read <code>${esc(m[1])}</code> as the name of a variable; to add the text, write <code>'${esc(m[1])}'</code>.</p>`;
  if (/IndexError/.test(text)) return '<p class="res-hint">Positions run from 0 to len(nums) - 1. Negative ones count from the end, so -1 is the last item.</p>';
  if (/not in list/.test(text)) return '<p class="res-hint">Check first with <code>x in nums</code>, which never raises an error.</p>';
  if (/is not iterable/.test(text) && /extend/.test(entry.code)) return '<p class="res-hint">extend needs a collection, like <code>[4]</code>. To add one item, use append.</p>';
  if (/not supported between instances/.test(text)) return '<p class="res-hint">Python only sorts items it can compare: all numbers, or all strings.</p>';
  return '';
}

function transcriptHtml(entries, limit) {
  const shown = limit ? entries.slice(-limit) : entries;
  return shown.map((e) => {
    const err = e.error ? (e.error instanceof Unsupported ? `# not simulated: ${e.error.message}` : errorText(e.error)) : '';
    return `<span class="tr-in"><span class="prompt">&gt;&gt;&gt; </span>${highlightPython(e.code)}</span>${e.out ? `<span class="tr-out">${esc(e.out.replace(/\n$/, ''))}</span>` : ''}${err ? `<span class="tr-err">${esc(err)}</span>` : ''}`;
  }).join('');
}

// ---------- the view ----------

let view = null;   // the mounted lab: { el, focus, compact, state, player }

export function mountListLab(el, { focus = null, compact = false } = {}) {
  view = { el, focus, compact, state: null, player: null };
  el.classList.add('lab-host');
  el.innerHTML = `<div class="lab${compact ? ' compact' : ''}">
    <div class="lab-main">
      <div class="lab-top">
        <form class="start-form" data-start>
          <label><code>nums =</code> <input name="start" value="${esc(lab.start)}" autocomplete="off" spellcheck="false" aria-label="Starting list"></label>
          <button type="submit">Start over</button>
        </form>
        <span class="lab-tools">
          <button type="button" data-lab="undo" title="Take back the last line">Undo</button>
          <label class="toggle" title="Show the empty slots Python keeps at the end of a list"><input type="checkbox" data-lab="cap"${lab.cap ? ' checked' : ''}> spare slots</label>
        </span>
      </div>
      <div class="lab-view" aria-live="polite"></div>
      <p class="cap-note small muted"${lab.cap ? '' : ' hidden'}>Dotted boxes are spare slots. CPython keeps a few extra so that append rarely has to move the list. (Counts follow CPython 3.14, the Python this site runs.)</p>
      <div class="lab-vars"></div>
      <form class="repl" data-repl>
        <span class="prompt">&gt;&gt;&gt;</span>
        <input name="code" placeholder="Type Python, like nums.insert(0, 7)" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="Python line">
        <button type="submit">Run</button>
      </form>
      <div class="lab-result"></div>
      <div class="lab-player"></div>
    </div>
    <div class="lab-side">
      ${opsPanel(focus, compact)}
      <details class="lab-tr"><summary>Everything you ran</summary><pre class="tr"></pre></details>
      <div class="lab-check">
        <p class="small muted">The boxes come from a step-by-step model of Python, so they work offline. To be sure, run the same lines in real Python.</p>
        <button type="button" data-lab="check">Check in real Python</button>
        <p class="check-out small"></p>
      </div>
    </div>
  </div>`;
  wire(el);
  paint(false);
}

function paint(animate = true) {
  if (!view || !view.el.isConnected) return;
  const el = view.el;
  const holder = el.querySelector('.lab-view');
  const before = animate ? captureBoxes(holder) : null;
  const state = (view.state = replay());
  const nums = state.env.get('nums');
  holder.innerHTML = nums && nums.t === 'list'
    ? rowHtml({ ...rowFromList(nums, 'nums') }, { cap: lab.cap, neg: lab.neg, keyed: true })
    : `<p class="muted"><code>nums</code> is ${nums ? esc(repr(nums)) : 'gone'} now. Press Start over to make it a list again.</p>`;
  if (animate) animateBoxes(holder, before);
  el.querySelector('.lab-vars').innerHTML = varsHtml(state.env);
  const last = state.entries[state.entries.length - 1];
  el.querySelector('.lab-result').innerHTML = resultHtml(lab.lines.length ? last : null);
  el.querySelector('.tr').innerHTML = transcriptHtml(state.entries, view.compact ? 8 : 0);
  el.querySelector('.cap-note').hidden = !lab.cap;
  el.querySelector('[data-lab="undo"]').disabled = !lab.lines.length;
  closePlayer();
}

function closePlayer() {
  if (view.player) view.player.destroy();
  view.player = null;
  view.el.querySelector('.lab-player').innerHTML = '';
}

function openPlayer(index) {
  const last = view.state.entries[view.state.entries.length - 1];
  const ev = last && last.events[index];
  if (!ev || !ev.frames) return;
  closePlayer();
  const holder = view.el.querySelector('.lab-player');
  const op = opByKey.get(ev.key);
  view.player = mountPlayer(holder, { code: ev.code, frames: ev.frames }, {
    title: `${op ? op.title : ev.key}: how Python does it. The code is a Python-like version of CPython's C code.`,
    autoplay: false,
  });
  holder.querySelector('.player').focus({ preventScroll: true });
  holder.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function run(code) {
  code = code.trim();
  if (!code) return;
  // Check the line on its own first: lines that the simulation can't run are not kept.
  const probe = new Interp({ env: cloneEnv(view.state.env), repl: true });
  const r = probe.run(code);
  if (r.error instanceof Unsupported) {
    view.el.querySelector('.lab-result').innerHTML = `<pre class="res-code"><code><span class="prompt">&gt;&gt;&gt; </span>${highlightPython(code)}</code></pre><p class="res-note">${esc(r.error.message)} The simulation only covers lists for now; the Python editor runs anything.</p>`;
    return;
  }
  const nums = r.env.get('nums');
  if (nums && nums.t === 'list' && nums.v.length > MAX_ITEMS && !(r.error)) {
    view.el.querySelector('.lab-result').innerHTML = `<p class="res-note">That would make nums longer than ${MAX_ITEMS} items, which is too long to draw. Start over with a shorter list.</p>`;
    return;
  }
  lab.lines.push(code);
  save();
  paint(true);
}

// A copy of the variables, deep enough that probing a line can't change the real ones.
function cloneEnv(env) {
  const copies = new Map();
  const copy = (v) => {
    if (v.t !== 'list') return v;
    if (copies.has(v)) return copies.get(v);
    const out = { t: 'list', v: [], cap: v.cap };
    copies.set(v, out);
    out.v = v.v.map(copy);
    return out;
  };
  return new Map([...env].map(([k, v]) => [k, copy(v)]));
}

function wire(el) {
  el.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;
    if (form.matches('[data-repl]')) {
      const input = form.elements.code;
      run(input.value);
      input.value = '';
      input.focus();
      return;
    }
    if (form.matches('[data-start]')) {
      const text = form.elements.start.value.trim() || '[]';
      const value = parseLiteral(text);
      if (!value || value.t !== 'list') {
        el.querySelector('.lab-result').innerHTML = `<p class="res-err">Write a list in square brackets, like [3, 1, 2] or ['a', 'b'].</p>`;
        return;
      }
      if (value.v.length > MAX_ITEMS) {
        el.querySelector('.lab-result').innerHTML = `<p class="res-err">Keep it to ${MAX_ITEMS} items or fewer so it fits on screen.</p>`;
        return;
      }
      lab.start = repr(value);
      lab.lines = [];
      save();
      form.elements.start.value = lab.start;
      paint(false);
      return;
    }
    const opForm = form.closest('[data-op]');
    if (opForm) {
      const op = opByKey.get(opForm.dataset.op);
      const values = op.inputs.map((input) => (opForm.elements[input.name].value || '').trim());
      const missing = op.inputs.findIndex((input, i) => !values[i] && !input.placeholder);
      if (missing >= 0) {
        opForm.elements[op.inputs[missing].name].focus();
        return;
      }
      run(op.build(...values));
    }
  });

  el.addEventListener('click', async (event) => {
    const step = event.target.closest('[data-step]');
    if (step) return openPlayer(Number(step.dataset.step));
    const button = event.target.closest('[data-lab]');
    if (!button) return;
    const act = button.dataset.lab;
    if (act === 'undo') {
      lab.lines.pop();
      save();
      paint(true);
    }
    if (act === 'check') check(button);
  });

  // Argument boxes grow with what you type.
  el.addEventListener('input', (event) => {
    const box = event.target;
    if (box.matches('.op-code input')) box.style.width = `${Math.max(3, Math.min(14, box.value.length + 2))}ch`;
  });

  el.addEventListener('change', (event) => {
    if (event.target.matches('[data-lab="cap"]')) {
      lab.cap = event.target.checked;
      save();
      paint(false);
    }
  });
}

// Run the same lines in Pyodide and compare what each printed and the final nums.
async function check(button) {
  const out = view.el.querySelector('.check-out');
  const lines = [`nums = ${lab.start}`, ...lab.lines];
  button.disabled = true;
  out.textContent = pythonStatus() === 'ready' ? 'Running…' : 'Loading Python (about 10 MB, only the first time)…';
  // Each line runs as a shell line would: expressions show their value.
  const script = lines.map((line) => {
    const echo = `__v = eval(compile(${JSON.stringify(line)}, '<shell>', 'eval'))\nif __v is not None: print(repr(__v))`;
    return `try:\n    compile(${JSON.stringify(line)}, '<shell>', 'eval')\n    __e = True\nexcept SyntaxError:\n    __e = False\ntry:\n    if __e:\n${indent(echo, 8)}\n    else:\n        exec(${JSON.stringify(line)})\nexcept Exception as __x:\n    print(type(__x).__name__ + ': ' + str(__x))`;
  }).join('\n');
  try {
    const real = await runPython(script, { inspect: ['nums'] });
    const sim = view.state.entries.map((e) => e.out + (e.error && !(e.error instanceof Unsupported) ? errorText(e.error) + '\n' : '')).join('');
    const simNums = view.state.env.get('nums');
    const same = real.out === sim && real.values.nums === (simNums ? repr(simNums) : null);
    out.innerHTML = real.error
      ? `Real Python stopped: ${esc(real.error)}`
      : same
        ? `Real Python agrees: every line gave the same result, and nums is <code>${esc(real.values.nums)}</code>.`
        : `Real Python gave something different. Python printed:<pre>${esc(real.out || '(nothing)')}</pre>and nums is <code>${esc(real.values.nums)}</code>. Please note this line so the simulation can be fixed.`;
  } catch (error) {
    out.textContent = `${error.message || 'Python could not be loaded.'} The simulation still works offline.`;
  } finally {
    button.disabled = false;
  }
}

const indent = (text, n) => text.split('\n').map((l) => ' '.repeat(n) + l).join('\n');

// ---------- pages ----------

export function renderPlayIndex(main) {
  document.title = 'Playground · pyterms';
  main.innerHTML = page({
    crumbs: [['Playground']],
    main: `
      <h1 class="page-title">Playground</h1>
      <p class="summary-line">Data structures drawn the way Python stores them. Press a button, watch the boxes change, then replay it one step at a time.</p>
      ${panel('Ready', `<div class="tiles">
        <a class="tile" href="#/_play/list"><span class="tile-pic"><span class="pic-cells"><span>3</span><span>1</span><span>2</span><span class="new">5</span></span></span><span class="tile-name">Lists</span><span class="tile-sub">${OPS.length} operations</span></a>
      </div>`, { flush: true })}
      <p class="meta">Coming later: strings, tuples, dictionaries, sets, then stacks, queues, linked lists, trees and graphs.</p>`,
    rail: panel('List operations', list(Object.entries(GROUPS).flatMap(([group, info]) => [
      { heading: info.label },
      ...OPS.filter((o) => o.group === group).map((o) => ({ href: opHref(o.key), html: `<code>${esc(o.title)}</code>`, n: esc(o.time.match(/^O\([^)]*\)/)[0]) })),
    ]))),
  });
}

export function renderListPage(main, { termLink }) {
  document.title = 'Lists · Playground · pyterms';
  main.innerHTML = page({
    cls: 'wide',
    crumbs: [['Playground', '#/_play'], ['Lists']],
    actions: '<a href="#/_practice">Practice</a><a href="#/_review/' + encodeURIComponent(OPS.map((o) => 'op:' + o.key).join(',')) + '">Review list cards</a>',
    main: `<section class="lab-page">
      <div class="entry-head"><h1>Lists</h1></div>
      <p class="summary-line">A ${termLink('list')} keeps items in order, in numbered slots starting at 0. Run an operation and watch which slots change.</p>
      <div id="lab"></div>
    </section>`,
  });
  mountListLab(main.querySelector('#lab'), { focus: null, compact: false });
}
