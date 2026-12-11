// Practice: exercises made fresh from templates, in five levels for every list operation.
//   1 Recognize the concept     multiple choice
//   2 Recall the syntax         write one line; any line that does the same thing counts
//   3 Predict the output        type what Python prints
//   3 Complete missing code     fill the ____; any answer that works counts
//   5 Write code                a few lines, graded by running real Python
// Answers stay hidden until you have tried once. Hints come one at a time.
// Three right in a row at your level moves that operation up a level.

import { OPS, opByKey, GROUPS, opHref } from './listops.js?v=52c361b6';
import { simulate, errorText, Unsupported } from './minipy.js?v=52c361b6';
import { repr, sameAnswer } from './pyvalue.js?v=52c361b6';
import { rowHtml } from './listdraw.js?v=52c361b6';
import { esc, highlightPython, codeHtml } from './pyhighlight.js?v=52c361b6';
import { page as layoutPage, panel, list } from './layout.js?v=52c361b6';
import * as store from './store.js?v=52c361b6';
import { runPython, pythonStatus } from './pyrun.js?v=52c361b6';

export const LEVELS = ['Recognize', 'Recall the syntax', 'Predict the output', 'Complete the code', 'Write the code'];

// ---------- random helpers ----------

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (xs) => xs[rnd(xs.length)];
const shuffle = (xs) => {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const distinct = (k, lo = 1, hi = 9) => shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, k);
const lit = (xs) => `[${xs.join(', ')}]`;
const newValue = (xs) => pick(Array.from({ length: 9 }, (_, i) => i + 1).filter((v) => !xs.includes(v)));

function run(code) {
  const r = simulate(code);
  return { out: r.output + (r.error ? errorText(r.error) + '\n' : ''), error: r.error, env: r.env };
}
const numsAfter = (code) => {
  const v = simulate(code).env.get('nums');
  return v ? v.v.slice() : [];
};

// ---------- level 1: recognize ----------

function level1(op) {
  const others = shuffle(OPS.filter((o) => o.key !== op.key && o.does !== op.does)).slice(0, 3);
  const kind = pick(op.group === 'reads' ? ['does', 'which'] : ['does', 'which', 'effect']);
  if (kind === 'does') {
    return {
      prompt: `What does <code>${esc(op.form)}</code> do?`,
      choices: shuffle([op.does, ...others.map((o) => o.does)]),
      answer: op.does,
      hints: [GROUPS[op.group].explain, `Its name is a clue: ${op.title}.`],
    };
  }
  if (kind === 'which') {
    return {
      prompt: `Which one does this? <em>${esc(op.does)}</em>`,
      choices: shuffle([op.form, ...others.map((o) => o.form)]),
      answer: op.form,
      codeChoices: true,
      hints: [GROUPS[op.group].explain],
    };
  }
  return {
    prompt: `What does <code>${esc(op.form)}</code> do to the list?`,
    choices: Object.values(GROUPS).map((g) => g.label),
    answer: GROUPS[op.group].label,
    hints: ['Does it give back something new, or rearrange what is already there?', `It returns ${(/^(None|True|False)\b/.test(op.returns) ? op.returns : op.returns.charAt(0).toLowerCase() + op.returns.slice(1))}.`],
  };
}

// ---------- level 2: recall the syntax ----------

function level2(op) {
  const xs = distinct(3 + rnd(2));
  const v = newValue(xs);
  const i = rnd(xs.length);
  const pickIn = pick(xs);
  const setup = `nums = ${lit(xs)}`;
  const alt = `nums = ${lit(distinct(5, 10, 19))}`;
  const t = {
    append: () => ({ q: `Add ${v} to the end of nums.`, a: `nums.append(${v})` }),
    extend: () => ({ q: `Add ${v} and ${v + 10} to the end of nums as two separate items, in one line.`, a: `nums.extend([${v}, ${v + 10}])` }),
    insert: () => ({ q: `Put ${v} at position ${i}, so that it becomes nums[${i}].`, a: `nums.insert(${i}, ${v})` }),
    remove: () => ({ q: `Delete the value ${pickIn} from nums.`, a: `nums.remove(${pickIn})` }),
    pop: () => pick([
      { q: 'Take the last item off nums and keep it in a variable called x.', a: 'x = nums.pop()', alt: true },
      { q: `Take the item at position ${i} out of nums and keep it in a variable called x.`, a: `x = nums.pop(${i})` },
    ]),
    sort: () => pick([
      { q: 'Sort nums from smallest to largest, changing nums itself.', a: 'nums.sort()' },
      { q: 'Sort nums from largest to smallest, changing nums itself.', a: 'nums.sort(reverse=True)' },
    ]),
    reverse: () => ({ q: 'Reverse the order of nums, changing nums itself.', a: 'nums.reverse()' }),
    clear: () => ({ q: 'Remove every item from nums, keeping the same list.', a: 'nums.clear()' }),
    setitem: () => ({ q: `Change the item at position ${i} to ${v}.`, a: `nums[${i}] = ${v}` }),
    delitem: () => ({ q: `Delete the item at position ${i} with del.`, a: `del nums[${i}]` }),
    len: () => ({ q: 'Store the number of items in nums in a variable called n.', a: 'n = len(nums)', alt: true }),
    getitem: () => pick([
      { q: `Store the item at position ${i} in a variable called x.`, a: `x = nums[${i}]` },
      { q: 'Store the last item of nums in a variable called x. It has to work for a list of any length.', a: 'x = nums[-1]', alt: true },
    ]),
    count: () => ({ q: `Store how many times ${pickIn} appears in nums in a variable called c.`, a: `c = nums.count(${pickIn})` }),
    index: () => ({ q: `Store the position of ${pickIn} in nums in a variable called i.`, a: `i = nums.index(${pickIn})` }),
    contains: () => ({ q: `Store whether ${v} is in nums (True or False) in a variable called found.`, a: `found = ${v} in nums` }),
    slice: () => {
      const a = rnd(xs.length - 1), b = a + 2;
      return { q: `Store a new list with the items at positions ${a} and ${a + 1} in a variable called part.`, a: `part = nums[${a}:${b}]` };
    },
    sorted: () => ({ q: 'Store a sorted copy of nums in a variable called s, leaving nums as it is.', a: 's = sorted(nums)' }),
    copy: () => ({ q: 'Store a copy of nums in a variable called c, so that changing c will not change nums.', a: 'c = nums.copy()', post: 'c.append(0)' }),
    concat: () => ({ q: `Store a new list with the items of nums followed by ${v} in a variable called both, without changing nums.`, a: `both = nums + [${v}]` }),
  }[op.key]();
  return {
    prompt: esc(t.q),
    setup,
    input: 'line',
    reference: t.a,
    alt: t.alt ? alt : null,
    post: t.post || '',
    answer: t.a,
    hints: [`The form is <code>${esc(op.form)}</code>.`, op.params.length ? `${esc(op.params.map(([p, d]) => `${p}: ${d}`).join(' '))}` : 'It takes no arguments.'],
  };
}

// ---------- level 3: predict the output ----------

function level3(op) {
  const xs = distinct(3 + rnd(2));
  const v = newValue(xs);
  const i = rnd(xs.length);
  const inList = pick(xs);
  const start = `nums = ${lit(xs)}`;
  const tricky = Math.random() < 0.3;
  const variants = {
    append: () => tricky ? `x = nums.append(${v})\nprint(x)` : `nums.append(${v})\nprint(nums)`,
    extend: () => tricky ? `nums.extend('ab')\nprint(nums)` : `nums.extend([${v}, ${v + 1}])\nprint(nums)`,
    insert: () => tricky ? `nums.insert(${xs.length + 5}, ${v})\nprint(nums)` : `nums.insert(${i}, ${v})\nprint(nums)`,
    remove: () => tricky ? `nums.remove(${v})\nprint(nums)` : `nums.remove(${inList})\nprint(nums)`,
    pop: () => tricky ? `x = nums.pop(0)\nprint(x, nums)` : `x = nums.pop()\nprint(x)\nprint(nums)`,
    sort: () => tricky ? 'x = nums.sort()\nprint(x)' : pick(['nums.sort()\nprint(nums)', 'nums.sort(reverse=True)\nprint(nums)']),
    reverse: () => tricky ? 'print(nums.reverse())' : 'nums.reverse()\nprint(nums)',
    clear: () => 'other = nums\nnums.clear()\nprint(other)',
    setitem: () => tricky ? `nums[${xs.length}] = ${v}\nprint(nums)` : `nums[${i}] = ${v}\nprint(nums)`,
    delitem: () => `del nums[${tricky ? -1 : i}]\nprint(nums)`,
    len: () => tricky ? `nums.append([${v}, ${v}])\nprint(len(nums))` : 'print(len(nums))',
    getitem: () => tricky ? `print(nums[${xs.length}])` : `print(nums[${pick([i, -1, -2])}])`,
    count: () => tricky ? `print(nums.count(${v}))` : `nums.append(${inList})\nprint(nums.count(${inList}))`,
    index: () => tricky ? `print(nums.index(${v}))` : `print(nums.index(${inList}))`,
    contains: () => `print(${tricky ? v : inList} in nums)`,
    slice: () => `print(nums[${pick([`1:${xs.length - 1}`, ':2', '1:', '::-1', '::2', '-2:'])}])`,
    sorted: () => 'new = sorted(nums)\nprint(nums)\nprint(new)',
    copy: () => tricky ? `other = nums\nother.append(${v})\nprint(nums)` : `other = nums.copy()\nother.append(${v})\nprint(nums)`,
    concat: () => `both = nums + [${v}]\nprint(nums)\nprint(both)`,
  };
  const code = `${start}\n${variants[op.key]()}`;
  const result = run(code);
  return {
    prompt: 'What does this print? If it raises an error, write the error’s name (for example IndexError).',
    code,
    input: 'output',
    expected: result.out,
    answer: result.out.replace(/\n$/, ''),
    answerIsOutput: true,
    hints: [`${esc(op.does)}`, op.returns === 'None' ? `${esc(op.title)} returns None: it changes the list and gives nothing back.` : `It returns ${esc((/^(None|True|False)\b/.test(op.returns) ? op.returns : op.returns.charAt(0).toLowerCase() + op.returns.slice(1)))}.`],
    before: xs,
    trace: code,
  };
}

// ---------- level 4: complete the code ----------

function level4(op) {
  const xs = distinct(4);
  const v = newValue(xs);
  const i = 1 + rnd(xs.length - 2);
  const start = `nums = ${lit(xs)}`;
  const afterOf = (line) => repr({ t: 'list', v: numsAfter(`${start}\n${line}`).map((x) => x) });
  const outOf = (code) => run(`${start}\n${code}`).out.trim();
  const gapMethod = (line) => line.replace(`.${op.key}(`, '.____(');
  const make = {
    append: () => ({ line: gapMethod(`nums.append(${v})`), fill: 'append', note: `# nums is now ${afterOf(`nums.append(${v})`)}` }),
    extend: () => ({ line: gapMethod(`nums.extend([${v}, ${v}])`), fill: 'extend', note: `# nums is now ${afterOf(`nums.extend([${v}, ${v}])`)}` }),
    insert: () => pick([
      { line: `nums.insert(____, ${v})`, fill: String(i), note: `# nums is now ${afterOf(`nums.insert(${i}, ${v})`)}` },
      { line: gapMethod(`nums.insert(0, ${v})`), fill: 'insert', note: `# nums is now ${afterOf(`nums.insert(0, ${v})`)}` },
    ]),
    remove: () => ({ line: gapMethod(`nums.remove(${xs[i]})`), fill: 'remove', note: `# nums is now ${afterOf(`nums.remove(${xs[i]})`)}` }),
    pop: () => ({ line: 'x = nums.pop(____)', fill: String(i), note: `# x is ${xs[i]}, nums is now ${afterOf(`nums.pop(${i})`)}`, check: 'x' }),
    sort: () => ({ line: 'nums.sort(____)', fill: 'reverse=True', note: `# nums is now ${afterOf('nums.sort(reverse=True)')}` }),
    reverse: () => ({ line: gapMethod('nums.reverse()'), fill: 'reverse', note: `# nums is now ${afterOf('nums.reverse()')}` }),
    clear: () => ({ line: gapMethod('nums.clear()'), fill: 'clear', note: '# nums is now []' }),
    setitem: () => ({ line: `nums[____] = ${v}`, fill: String(i), note: `# nums is now ${afterOf(`nums[${i}] = ${v}`)}` }),
    delitem: () => ({ line: '____ nums[0]', fill: 'del', note: `# nums is now ${afterOf('del nums[0]')}` }),
    len: () => ({ line: 'print(____(nums))', fill: 'len', note: `# prints ${xs.length}` }),
    getitem: () => ({ line: 'print(nums[____])', fill: '-1', note: `# prints ${xs[xs.length - 1]}, the last item` }),
    count: () => ({ line: `print(nums.____(${xs[0]}))`, fill: 'count', note: '# prints 1' }),
    index: () => ({ line: `print(nums.____(${xs[i]}))`, fill: 'index', note: `# prints ${i}` }),
    contains: () => ({ line: `print(${xs[i]} ____ nums)`, fill: 'in', note: '# prints True' }),
    slice: () => ({ line: 'print(nums[____])', fill: `1:${xs.length - 1}`, note: `# prints ${outOf(`print(nums[1:${xs.length - 1}])`)}` }),
    sorted: () => ({ line: 'new = ____(nums)', fill: 'sorted', note: `# new is ${afterOf('nums.sort()')} and nums is still ${lit(xs)}`, check: 'new' }),
    copy: () => ({ line: 'other = nums.____()\nother.append(0)', fill: 'copy', note: `# nums is still ${lit(xs)}` }),
    concat: () => ({ line: `both = nums ____ [${v}]`, fill: '+', note: `# both is ${lit([...xs, v])}`, check: 'both' }),
  }[op.key]();
  const code = `${start}\n${make.line}   ${make.note}`;
  return {
    prompt: 'Fill in the gap (____) so the code does what the comment says.',
    code,
    input: 'gap',
    gapCode: `${start}\n${make.line}\nprint(nums${make.check ? ', ' + make.check : ''})`,
    reference: make.fill,
    answer: make.fill,
    hints: [`Look at how nums changed: ${esc(GROUPS[op.group].explain)}`, `The form is <code>${esc(op.form)}</code>.`],
  };
}

// ---------- level 5: write the code (real Python) ----------

function level5(op) {
  const xs = distinct(4);
  const n = 4 + rnd(3);
  const k = pick(xs.slice().sort((a, b) => a - b).slice(0, -1));
  const builders = [
    { name: 'squares', setup: '', task: `Write a for loop that builds a list called squares holding the squares of 1 to ${n}, so it starts [1, 4, 9, ...].`, expect: Array.from({ length: n }, (_, j) => (j + 1) ** 2), hint: `Start with squares = [], loop over range(1, ${n + 1}) and append each number times itself.` },
    { name: 'evens', setup: '', task: `Use a loop and append to build a list called evens with every even number from 0 to ${2 * n}, including ${2 * n}.`, expect: Array.from({ length: n + 1 }, (_, j) => 2 * j), hint: `range(0, ${2 * n + 1}, 2) counts in twos. Or test n % 2 == 0.` },
    { name: 'countdown', setup: '', task: `Build a list called countdown that holds ${n}, ${n - 1}, …, 1, using a loop and append.`, expect: Array.from({ length: n }, (_, j) => n - j), hint: `range(${n}, 0, -1) counts down from ${n} to 1.` },
    { name: 'big', setup: `nums = ${lit(xs)}`, task: `Build a new list called big with the items of nums that are greater than ${k}, in their original order.`, expect: xs.filter((x) => x > k), hint: `Loop over nums; inside, use if item > ${k}: big.append(item).` },
    { name: 'doubled', setup: `nums = ${lit(xs)}`, task: 'Build a new list called doubled with each item of nums times 2, in the same order.', expect: xs.map((x) => x * 2), hint: 'Start with doubled = [], then loop over nums and append item * 2.' },
  ];
  const ops = OPS.filter((o) => ['append', 'insert', 'remove', 'pop', 'sort', 'reverse', 'extend'].includes(o.key));
  const steps = [op.group === 'mutates' && op.inputs.length <= 2 && ops.includes(op) ? op : pick(ops), pick(ops)];
  const lines = steps.map((o) => {
    if (o.key === 'append') return `nums.append(${newValue(xs)})`;
    if (o.key === 'insert') return `nums.insert(0, ${newValue(xs)})`;
    if (o.key === 'remove') return `nums.remove(${pick(xs)})`;
    if (o.key === 'pop') return 'nums.pop()';
    if (o.key === 'sort') return 'nums.sort()';
    if (o.key === 'reverse') return 'nums.reverse()';
    return `nums.extend([${newValue(xs)}])`;
  });
  let transform = null;
  const script = `nums = ${lit(xs)}\n${lines.join('\n')}`;
  const target = simulate(script);
  if (!target.error) {
    const before = lit(xs), after = repr(target.env.get('nums'));
    if (before !== after) {
      transform = {
        name: 'nums', setup: `nums = ${before}`, transform: true,
        task: `nums starts as ${before}. Using list methods (not by writing the list out), change it into ${after}.`,
        expectText: after, hint: `One way: ${lines.length} method calls. Compare the two lists: what was added, removed or moved?`, solution: `nums = ${before}\n${lines.join('\n')}`,
      };
    }
  }
  const job = op.group === 'mutates' && transform && Math.random() < 0.6 ? transform : pick(builders);
  const expectText = job.expectText || lit(job.expect);
  return {
    prompt: esc(job.task),
    setup: job.setup,
    input: 'program',
    checkName: job.name,
    expectText,
    transform: Boolean(job.transform),
    answer: job.solution || solutionFor(job),
    hints: [esc(job.hint), `When it runs, <code>${esc(job.name)}</code> should be <code>${esc(expectText)}</code>.`],
  };
}

function solutionFor(job) {
  const s = {
    squares: `squares = []\nfor n in range(1, ${job.expect.length + 1}):\n    squares.append(n * n)`,
    evens: `evens = []\nfor n in range(0, ${job.expect[job.expect.length - 1] + 1}, 2):\n    evens.append(n)`,
    countdown: `countdown = []\nfor n in range(${job.expect.length}, 0, -1):\n    countdown.append(n)`,
    big: `big = []\nfor item in nums:\n    if item > ${(job.task.match(/greater than (-?\d+)/) || [])[1]}:\n        big.append(item)`,
    doubled: 'doubled = []\nfor item in nums:\n    doubled.append(item * 2)',
  }[job.name];
  return (job.setup ? job.setup + '\n' : '') + s;
}

const MAKERS = [level1, level2, level3, level4, level5];

export function makeExercise(opKey, level) {
  const op = opByKey.get(opKey);
  const ex = MAKERS[level - 1](op);
  return { ...ex, op: opKey, level };
}

// ---------- checking ----------

function stateText(code) {
  const r = simulate(code, { repl: true });
  if (r.unsupported) return { unsupported: r.error.message };
  const vars = [...r.env].filter(([k]) => !k.startsWith('_')).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${repr(v)}`).join('; ');
  return { text: `${r.output}|${vars}|${r.error ? errorText(r.error) : ''}`, error: r.error };
}

export async function checkExercise(ex, given) {
  const text = String(given || '').trim();
  if (!text) return { ok: false, note: 'Type an answer first.' };
  if (ex.level === 1) return { ok: text === ex.answer, note: '' };
  if (ex.input === 'output') {
    if (sameAnswer(text, ex.expected)) return { ok: true, note: '' };
    const errorLine = ex.expected.split('\n').find((l) => /^[A-Z]\w*Error\b/.test(l));
    if (errorLine) {
      const type = errorLine.split(':')[0];
      const printed = ex.expected.slice(0, ex.expected.indexOf(errorLine));
      const typedType = text.match(/[A-Z]\w*Error/);
      if (typedType && typedType[0] === type && (!printed.trim() || sameAnswer(text.slice(0, text.indexOf(typedType[0])), printed))) return { ok: true, note: '' };
    }
    return { ok: false, note: '' };
  }
  if (ex.input === 'line' || ex.input === 'gap') {
    const make = (answer, setup) => (ex.input === 'gap' ? ex.gapCode.replace('____', answer) : `${setup}\n${answer}${ex.post ? '\n' + ex.post : ''}`);
    const got = stateText(make(text, ex.setup));
    if (got.unsupported) return { ok: false, note: got.unsupported };
    const want = stateText(make(ex.reference, ex.setup));
    if (got.text !== want.text) return { ok: false, note: got.error && !want.error ? `That raises ${errorText(got.error)}.` : '' };
    if (ex.alt) {
      const again = stateText(make(text, ex.alt)), wantAgain = stateText(make(ex.reference, ex.alt));
      if (again.text !== wantAgain.text) return { ok: false, note: 'That works for this list but not for every list. Try it on a longer one in your head.' };
    }
    return { ok: true, note: text.replace(/\s/g, '') === ex.reference.replace(/\s/g, '') ? '' : 'Not the same as the model answer, but it does the same thing.' };
  }
  // Level 5: real Python.
  const code = text;
  if (ex.transform && /\bnums\s*=\s*\[/.test(code.split('\n').filter((l) => !l.startsWith(ex.setup)).join('\n'))) {
    return { ok: false, note: 'Use list methods instead of writing the new list out.' };
  }
  try {
    const real = await runPython(code, { inspect: [ex.checkName] });
    if (real.timedOut) return { ok: false, note: real.error, out: '' };
    if (real.error) return { ok: false, note: `Your code raised ${real.error}.`, out: real.out };
    const got = real.values[ex.checkName];
    if (got === null || got === undefined) return { ok: false, note: `There is no variable called ${ex.checkName} after your code runs.`, out: real.out };
    return got === ex.expectText ? { ok: true, note: 'Checked by running it in real Python.', out: real.out } : { ok: false, note: `${ex.checkName} is ${got}, not ${ex.expectText}.`, out: real.out };
  } catch {
    // No real Python (offline): try the simulation, which handles loops and list methods.
    const sim = simulate(code);
    if (sim.unsupported) return { ok: false, note: 'Real Python could not be loaded, and the simulation can’t run this code (it does not know if statements yet). Check it in the Python editor.' };
    if (sim.error) return { ok: false, note: `Your code raised ${errorText(sim.error)}.` };
    const got = sim.env.get(ex.checkName);
    if (!got) return { ok: false, note: `There is no variable called ${ex.checkName}.` };
    return repr(got) === ex.expectText ? { ok: true, note: 'Checked by the simulation (real Python could not be loaded).' } : { ok: false, note: `${ex.checkName} is ${repr(got)}, not ${ex.expectText}.` };
  }
}

// ---------- choosing what to practise ----------

export function allPracticeStats() {
  const out = {};
  for (const [op, p] of Object.entries(store.allPractice())) {
    const recent = p.hist.slice(-20);
    out[op] = { level: p.level, total: p.hist.length, wrong: p.hist.filter((h) => !h[2]).length, recentRight: recent.length ? recent.filter((h) => h[2]).length / recent.length : null, last: p.hist.length ? p.hist[p.hist.length - 1][0] : 0 };
  }
  return out;
}

// Weakest first: operations you have missed most, then the ones you have not tried, then the rest.
function chooseOp() {
  const stats = allPracticeStats();
  const weights = OPS.map((op, i) => {
    const s = stats[op.key];
    if (!s) return 2 + (i < 6 ? 2 : 0);
    const miss = s.recentRight === null ? 0.5 : 1 - s.recentRight;
    return 0.5 + miss * 6 + (5 - s.level) * 0.4;
  });
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < OPS.length; i++) if ((r -= weights[i]) <= 0) return OPS[i].key;
  return OPS[0].key;
}

function chooseLevel(opKey) {
  const level = store.practiceState(opKey).level;
  // Mostly at your level; now and then one below, to keep it fresh.
  return level > 1 && Math.random() < 0.25 ? level - 1 : level;
}

// ---------- the page ----------

const page = { op: null, level: 'auto', ex: null, tries: 0, hintsShown: 0, result: null, revealed: false, typed: '', counted: false, busy: false };
let ctx = null;

export function renderPractice(main, { op = null }) {
  document.title = 'Practice · pyterms';
  const changed = (op || null) !== page.op;
  ctx = { main, route: location.hash };
  if (changed || !page.ex) {
    page.op = op || null;
    next();
  }
  paint();
}

function next() {
  const opKey = page.op || chooseOp();
  const level = page.level === 'auto' ? chooseLevel(opKey) : Number(page.level);
  page.ex = makeExercise(opKey, level);
  page.tries = 0;
  page.hintsShown = 0;
  page.result = null;
  page.revealed = false;
  page.counted = false;
  page.typed = page.ex.input === 'program' ? (page.ex.setup ? page.ex.setup + '\n' : '') : '';
}

function levelDots(level) {
  return `<span class="dots" title="Level ${level} of 5">${[1, 2, 3, 4, 5].map((n) => `<span class="${n <= level ? 'on' : ''}"></span>`).join('')}</span>`;
}

function exerciseHtml() {
  const ex = page.ex;
  const op = opByKey.get(ex.op);
  let answerArea;
  if (ex.level === 1) {
    answerArea = `<div class="choices">${ex.choices.map((c, i) => `<button type="button" data-pick="${esc(c)}" class="${page.result && c === page.typed ? (page.result.ok ? 'picked ok' : 'picked no') : ''}${page.revealed && c === ex.answer ? ' right' : ''}">${i + 1}. ${ex.codeChoices ? `<code>${esc(c)}</code>` : esc(c)}</button>`).join('')}</div>`;
  } else if (ex.input === 'program') {
    answerArea = `<textarea class="ex-input code" rows="7" spellcheck="false" autocapitalize="off" aria-label="Your code">${esc(page.typed)}</textarea>`;
  } else if (ex.input === 'output') {
    answerArea = `<textarea class="ex-input" rows="2" spellcheck="false" autocapitalize="off" placeholder="What Python prints" aria-label="Your answer">${esc(page.typed)}</textarea>`;
  } else {
    answerArea = `<input class="ex-input code" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="${ex.input === 'gap' ? 'What goes in the gap' : 'One line of Python'}" value="${esc(page.typed)}" aria-label="Your answer">`;
  }
  const r = page.result;
  const verdict = r ? `<p class="verdict ${r.ok ? 'ok' : 'no'}">${r.ok ? 'Right.' : 'Not yet.'}${r.note ? ' ' + esc(r.note) : ''}</p>${r.out ? `<pre class="card-out">${esc(r.out)}</pre>` : ''}` : '';
  const hints = ex.hints.slice(0, page.hintsShown).map((h) => `<p class="hint-line">Hint: ${h}</p>`).join('');
  const canReveal = page.tries > 0 || page.hintsShown >= ex.hints.length;
  const explain = page.revealed || (r && r.ok) ? explanationHtml(ex, op) : '';
  return `<article class="exercise">
    <p class="card-meta"><span class="card-kind">Level ${ex.level} · ${esc(LEVELS[ex.level - 1])}</span> · <a href="${opHref(op.key)}">${esc(op.title)}</a></p>
    <p class="ex-prompt">${ex.prompt}</p>
    ${ex.code ? codeHtml(ex.code) : ''}
    ${ex.setup && ex.input === 'line' ? codeHtml(ex.setup) : ''}
    ${answerArea}
    ${hints}
    ${verdict}
    <p class="ex-actions">
      ${ex.level > 1 && !(r && r.ok) ? `<button type="button" class="primary" data-check${page.busy ? ' disabled' : ''}>${page.busy ? (pythonStatus() === 'ready' ? 'Running…' : 'Loading Python…') : 'Check'}</button>` : ''}
      ${page.hintsShown < ex.hints.length && !(r && r.ok) ? `<button type="button" data-hint>Hint${ex.hints.length > 1 ? ` (${page.hintsShown + 1} of ${ex.hints.length})` : ''}</button>` : ''}
      ${!page.revealed && !(r && r.ok) ? `<button type="button" data-reveal ${canReveal ? '' : 'disabled title="Try once (or use the hints) first"'}>Show answer</button>` : ''}
      ${(r && r.ok) || page.revealed ? '<button type="button" class="primary" data-next>Next exercise →</button>' : '<button type="button" class="linkish" data-skip>Skip</button>'}
    </p>
    ${explain}
  </article>`;
}

function explanationHtml(ex, op) {
  const answer = ex.level === 1 ? `<p>${ex.codeChoices ? `<code>${esc(ex.answer)}</code>` : esc(ex.answer)}</p>` : ex.answerIsOutput ? `<pre class="card-out">${esc(ex.answer || '(nothing)')}</pre>` : codeHtml(ex.answer);
  let picture = '';
  if (ex.trace && ex.before) {
    const r = simulate(ex.trace);
    const after = r.env.get('nums');
    if (after && after.t === 'list') {
      picture = `<div class="card-visual"><span class="small muted">nums before</span>${rowHtml({ label: '', slots: ex.before.map((v) => ({ t: 'int', v })), len: ex.before.length }, { label: false })}<span class="small muted">nums after</span>${rowHtml({ label: '', slots: after.v, len: after.v.length }, { label: false })}</div>`;
    }
  }
  return `<div class="explain">
    <p class="small muted">${page.revealed && !(page.result && page.result.ok) ? 'Answer' : 'Model answer'}</p>${answer}
    ${picture}
    <p class="card-why">${esc(op.does)} <code>${esc(op.form)}</code> · returns ${esc((/^(None|True|False)\b/.test(op.returns) ? op.returns : op.returns.charAt(0).toLowerCase() + op.returns.slice(1)))} · ${esc(op.time)}</p>
    <p class="small"><a href="${opHref(op.key)}">Try ${esc(op.title)} in the playground</a> and step through it.</p>
  </div>`;
}

function levelsPanel() {
  const stats = allPracticeStats();
  const current = page.ex ? page.ex.op : null;
  return panel('Your levels', list(Object.entries(GROUPS).flatMap(([group, info]) => [
    { heading: info.label },
    ...OPS.filter((op) => op.group === group).map((op) => {
      const s = stats[op.key];
      return {
        href: `#/_practice/${op.key}`,
        html: `<code>${esc(op.title)}</code>`,
        current: op.key === current,
        n: `${levelDots(s ? s.level : 1)}${s && s.total ? ` <span class="pct">${Math.round(100 * (1 - s.wrong / s.total))}%</span>` : ''}`,
      };
    }),
  ])), { more: '3 right in a row: level up' });
}

function paint() {
  if (!ctx || !ctx.main.isConnected || ctx.route !== location.hash) return;
  const opTitle = page.op ? opByKey.get(page.op).title : '';
  ctx.main.innerHTML = layoutPage({
    crumbs: page.op ? [['Practice', '#/_practice'], [opTitle]] : [['Practice']],
    actions: `<a href="${page.op ? opHref(page.op) : '#/_play/list'}">${page.op ? `Try ${esc(opTitle)}` : 'Playground'}</a>`,
    main: `<section class="practice">
    <h1 class="page-title">Practice${page.op ? ` <code class="h-code">${esc(opTitle)}</code>` : ''}</h1>
    <p class="summary-line">${page.op ? esc(opByKey.get(page.op).does) : 'Lists, in five levels: recognize, recall the syntax, predict the output, complete the code, write the code. Every exercise is new.'}</p>
    <div class="ex-bar">
      <label>Operation <select data-op-pick><option value="">Weakest first</option>${OPS.map((op) => `<option value="${op.key}"${op.key === page.op ? ' selected' : ''}>${esc(op.title)}</option>`).join('')}</select></label>
      <label>Level <select data-level-pick><option value="auto"${page.level === 'auto' ? ' selected' : ''}>Mine (${store.practiceState(page.ex.op).level})</option>${LEVELS.map((name, i) => `<option value="${i + 1}"${String(i + 1) === String(page.level) ? ' selected' : ''}>${i + 1}. ${esc(name)}</option>`).join('')}</select></label>
    </div>
    ${exerciseHtml()}
  </section>`,
    rail: levelsPanel(),
  });
  const input = ctx.main.querySelector('.ex-input');
  if (input && !(page.result && page.result.ok) && !page.revealed) {
    input.focus();
    if (input.tagName === 'TEXTAREA') input.setSelectionRange(input.value.length, input.value.length);
  }
}

async function check(given) {
  if (page.busy) return;
  page.typed = given;
  page.busy = page.ex.level === 5;
  if (page.busy) paint();
  const result = await checkExercise(page.ex, given);
  page.busy = false;
  page.result = result;
  if (!page.counted) {
    page.counted = true;
    const p = store.recordPractice(page.ex.op, page.ex.level, result.ok);
    if (p.moved) result.note = `${result.note ? result.note + ' ' : ''}Three in a row: ${opByKey.get(page.ex.op).title} is now level ${p.level}.`;
  }
  if (!result.ok) page.tries += 1;
  paint();
}

document.addEventListener('click', (event) => {
  if (!ctx || !ctx.main.contains(event.target) || ctx.route !== location.hash) return;
  const t = event.target;
  const chosen = t.closest('[data-pick]');
  if (chosen && !(page.result && page.result.ok) && !page.revealed) return check(chosen.dataset.pick);
  if (t.closest('[data-check]')) return check(ctx.main.querySelector('.ex-input').value);
  if (t.closest('[data-hint]')) {
    const input = ctx.main.querySelector('.ex-input');
    if (input) page.typed = input.value;
    page.hintsShown += 1;
    return paint();
  }
  if (t.closest('[data-reveal]')) {
    const input = ctx.main.querySelector('.ex-input');
    if (input) page.typed = input.value;
    if (!page.counted) { page.counted = true; store.recordPractice(page.ex.op, page.ex.level, false); }
    page.revealed = true;
    return paint();
  }
  if (t.closest('[data-next]') || t.closest('[data-skip]')) {
    next();
    return paint();
  }
});

document.addEventListener('change', (event) => {
  if (!ctx || !ctx.main.contains(event.target)) return;
  if (event.target.matches('[data-op-pick]')) {
    const key = event.target.value;
    location.hash = key ? `#/_practice/${key}` : '#/_practice';
  }
  if (event.target.matches('[data-level-pick]')) {
    page.level = event.target.value;
    next();
    paint();
  }
});

document.addEventListener('keydown', (event) => {
  if (!ctx || !ctx.main.isConnected || ctx.route !== location.hash || !page.ex) return;
  const t = event.target;
  if (event.key === 'Enter' && t.matches && t.matches('.ex-input')) {
    const program = page.ex.input === 'program' || page.ex.input === 'output';
    if (program ? event.metaKey || event.ctrlKey : true) {
      event.preventDefault();
      if (page.result && page.result.ok) { next(); return paint(); }
      return check(t.value);
    }
  }
  if (t.matches && t.matches('textarea.ex-input.code') && event.key === 'Tab' && !event.shiftKey) {
    event.preventDefault();
    t.setRangeText('    ', t.selectionStart, t.selectionEnd, 'end');
  }
  if (!(t.matches && t.matches('input, textarea, select'))) {
    if (page.ex.level === 1 && /^[1-4]$/.test(event.key) && !(page.result && page.result.ok) && !page.revealed) {
      const c = page.ex.choices[Number(event.key) - 1];
      if (c) check(c);
    }
    if (event.key === 'Enter' && ((page.result && page.result.ok) || page.revealed)) { next(); paint(); }
  }
});
