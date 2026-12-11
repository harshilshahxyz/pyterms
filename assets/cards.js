// Flashcards. They come from three places:
//   1. your terms: the definition you wrote becomes a card (term → definition) and a reverse card
//      (definition → term)
//   2. a "## Cards" section in a term file, with Q: and A: lines, for anything else you want to drill
//   3. the list operations: syntax, predict the output, fill the gap, choose the method,
//      before/after pictures, mutate or new, and time complexity
// Card ids never change, so the review history survives edits to the wording.
//
// Answers that can be checked (output, code) are checked by the simulation in minipy.js, so any
// correct answer counts, not only the one written here.

import { OPS, opByKey, GROUPS, opHref } from './listops.js?v=52c361b6';
import { simulate, errorText, Unsupported } from './minipy.js?v=52c361b6';
import { repr, sameAnswer } from './pyvalue.js?v=52c361b6';

export const KIND_LABEL = {
  definition: 'Definition', reverse: 'Which term?', custom: 'Your card', syntax: 'Write the code',
  predict: 'Predict the output', missing: 'Fill the gap', choose: 'Choose the method', visual: 'What did this?',
  effect: 'Changes it, or new?', complexity: 'Time complexity',
};

// Roadmap order: Python syntax → built-in data types → methods and functions → control flow → the rest.
const STAGE = {
  basics: 1, syntax: 1, 'running code': 1, operators: 1, 'input and output': 1,
  'primitive types': 2, 'data structures': 2,
  functions: 3, modules: 3, oop: 3,
  'control flow': 4, errors: 4, files: 4,
  algorithms: 6,
};
const stageOf = (folder) => STAGE[(folder || '').split('/')[0]] || 5;

// The learning path, from the first line of Python to interview problems. Folders and the
// list operations are placed on it; the later stages fill in as the site grows.
export const ROADMAP = [
  { name: 'Python syntax', folders: ['basics', 'syntax', 'running code', 'operators', 'input and output'] },
  { name: 'Built-in types', folders: ['primitive types', 'data structures'] },
  { name: 'Methods and functions', folders: ['functions', 'modules', 'oop'], ops: true },
  { name: 'Control flow', folders: ['control flow', 'errors', 'files'] },
  { name: 'Data structures', folders: [], later: 'Stacks, queues, linked lists, trees' },
  { name: 'Algorithms', folders: ['algorithms'], later: 'Searching, sorting, recursion' },
  { name: 'Patterns', folders: [], later: 'Two pointers, sliding window' },
  { name: 'LeetCode', folders: [], later: 'Interview problems' },
];
const OP_STAGE = 2.5;

const OP_CARDS = {
  append: [
    { kind: 'syntax', q: 'Add 5 to the end of nums.', setup: 'nums = [3, 1, 2]', a: 'nums.append(5)' },
    { kind: 'predict', code: 'nums = [3, 1, 2]\nx = nums.append(4)\nprint(x)' },
    { kind: 'predict', code: 'nums = [1, 2]\nnums.append([3, 4])\nprint(nums)' },
    { kind: 'choose', q: 'You have one new item and want it at the end of the list.', a: 'nums.append(item)', why: 'append adds exactly one item, at the end. extend adds the items of a collection; insert needs a position.' },
    { kind: 'predict', code: 'nums = [1, 2]\nnums.append([3, 4])\nprint(len(nums))' },
  ],
  extend: [
    { kind: 'predict', code: 'nums = [1, 2]\nnums.extend([3, 4])\nprint(nums)' },
    { kind: 'predict', code: "letters = ['a']\nletters.extend('hi')\nprint(letters)" },
    { kind: 'missing', code: 'nums = [1, 2]\nnums.____([3, 4])\nprint(nums)   # [1, 2, 3, 4]', a: 'extend' },
    { kind: 'choose', q: 'You want every item of another list added to the end of yours, one by one.', a: 'nums.extend(other)', why: 'append(other) would add the whole list as one item.' },
    { kind: 'visual', before: '[1, 2]', alt: 'nums = [5]', a: 'nums.extend([7, 8])' },
  ],
  insert: [
    { kind: 'syntax', q: 'Put 9 at position 1, so it becomes the second item.', setup: 'nums = [3, 1, 2]', a: 'nums.insert(1, 9)' },
    { kind: 'predict', code: 'nums = [3, 1, 2]\nnums.insert(0, 7)\nprint(nums)' },
    { kind: 'predict', code: 'nums = [3, 1, 2]\nnums.insert(10, 7)\nprint(nums)' },
    { kind: 'missing', code: 'nums = [3, 1, 2]\nnums.insert(____, 8)\nprint(nums)   # [3, 1, 8, 2]', a: '2' },
    { kind: 'visual', before: '[3, 1, 2]', alt: 'nums = [9, 8]', a: 'nums.insert(0, 5)' },
  ],
  remove: [
    { kind: 'predict', code: 'nums = [1, 2, 1]\nnums.remove(1)\nprint(nums)' },
    { kind: 'predict', code: 'nums = [4, 5]\nnums.remove(0)\nprint(nums)' },
    { kind: 'syntax', q: 'Delete the value 8 from nums.', setup: 'nums = [3, 8, 2]', a: 'nums.remove(8)' },
    { kind: 'choose', q: 'You know the value you want gone, but not where it is.', a: 'nums.remove(value)', why: 'remove searches by value. pop and del work by position.' },
  ],
  pop: [
    { kind: 'predict', code: 'nums = [3, 1, 2]\nx = nums.pop()\nprint(x, nums)' },
    { kind: 'predict', code: 'nums = [3, 1, 2]\nprint(nums.pop(0))' },
    { kind: 'predict', code: 'nums = []\nnums.pop()' },
    { kind: 'syntax', q: 'Take the last item off nums and store it in a variable called last.', setup: 'nums = [3, 1, 2]', a: 'last = nums.pop()' },
    { kind: 'choose', q: 'You want the item at a position, and you want it gone from the list.', a: 'nums.pop(i)', why: 'pop removes the item and gives it back. del nums[i] removes it without giving it back.' },
  ],
  sort: [
    { kind: 'predict', code: 'nums = [3, 1, 2]\nx = nums.sort()\nprint(x)' },
    { kind: 'predict', code: 'nums = [3, 1, 2]\nnums.sort(reverse=True)\nprint(nums)' },
    { kind: 'predict', code: "words = ['pear', 'Apple', 'fig']\nwords.sort()\nprint(words)" },
    { kind: 'visual', before: '[3, 1, 2]', alt: 'nums = [9, 4, 7, 1]', a: 'nums.sort()' },
    { kind: 'syntax', q: 'Sort nums from biggest to smallest, changing nums itself.', setup: 'nums = [3, 1, 2]', a: 'nums.sort(reverse=True)' },
  ],
  reverse: [
    { kind: 'predict', code: 'nums = [3, 1, 2]\nnums.reverse()\nprint(nums)' },
    { kind: 'predict', code: 'nums = [1, 2, 3]\nprint(nums.reverse())' },
    { kind: 'visual', before: '[1, 5, 2]', alt: 'nums = [7, 8, 9, 6]', a: 'nums.reverse()' },
  ],
  clear: [
    { kind: 'predict', code: 'nums = [1, 2]\nother = nums\nnums.clear()\nprint(other)' },
    { kind: 'syntax', q: 'Remove every item from nums, keeping the same list.', setup: 'nums = [3, 1, 2]', a: 'nums.clear()' },
  ],
  setitem: [
    { kind: 'predict', code: 'nums = [3, 1, 2]\nnums[0] = 9\nprint(nums)' },
    { kind: 'predict', code: 'nums = [3, 1, 2]\nnums[3] = 9' },
    { kind: 'syntax', q: 'Replace the last item of nums with 0.', setup: 'nums = [3, 1, 2]', alt: 'nums = [4, 8, 6, 5]', a: 'nums[-1] = 0' },
  ],
  delitem: [
    { kind: 'predict', code: 'nums = [3, 1, 2]\ndel nums[1]\nprint(nums)' },
    { kind: 'syntax', q: 'Delete the first item of nums with del.', setup: 'nums = [3, 1, 2]', a: 'del nums[0]' },
  ],
  len: [
    { kind: 'predict', code: 'nums = [[1, 2], [3]]\nprint(len(nums))' },
    { kind: 'predict', code: 'print(len([]))' },
    { kind: 'syntax', q: 'Write the expression that gives how many items nums has.', setup: 'nums = [3, 1, 2]', alt: 'nums = [8, 6]', a: 'len(nums)' },
  ],
  getitem: [
    { kind: 'predict', code: 'nums = [10, 20, 30]\nprint(nums[1])' },
    { kind: 'predict', code: 'nums = [10, 20, 30]\nprint(nums[-1])' },
    { kind: 'predict', code: 'nums = [10, 20, 30]\nprint(nums[3])' },
    { kind: 'syntax', q: 'Write the expression for the last item of nums, whatever its length.', setup: 'nums = [3, 1, 2]', alt: 'nums = [4, 8, 6, 5]', a: 'nums[-1]' },
  ],
  count: [
    { kind: 'predict', code: 'nums = [1, 2, 1, 1]\nprint(nums.count(1))' },
    { kind: 'predict', code: 'nums = [1, 2]\nprint(nums.count(5))' },
  ],
  index: [
    { kind: 'predict', code: 'nums = [5, 7, 5]\nprint(nums.index(5))' },
    { kind: 'predict', code: 'nums = [5, 7]\nprint(nums.index(9))' },
    { kind: 'syntax', q: 'Write the expression for the position of 7 in nums.', setup: 'nums = [5, 7, 5]', a: 'nums.index(7)' },
  ],
  contains: [
    { kind: 'predict', code: 'nums = [1, 2, 3]\nprint(4 in nums)' },
    { kind: 'predict', code: 'nums = [1, 2, 3]\nprint(2 in nums, 2 not in nums)' },
    { kind: 'choose', q: 'You only need to know whether a value is somewhere in the list.', a: 'value in nums', why: 'in gives True or False and never raises an error. index raises ValueError when the value is missing.' },
  ],
  slice: [
    { kind: 'predict', code: 'nums = [10, 20, 30, 40]\nprint(nums[1:3])' },
    { kind: 'predict', code: 'nums = [10, 20, 30, 40]\nprint(nums[::-1])' },
    { kind: 'predict', code: 'nums = [10, 20, 30, 40]\nprint(nums[:2], nums[2:])' },
    { kind: 'predict', code: 'nums = [10, 20, 30]\nnums[0:2]\nprint(nums)' },
    { kind: 'missing', code: 'nums = [10, 20, 30, 40, 50]\nprint(nums[____])   # [20, 30, 40]', a: '1:4' },
  ],
  sorted: [
    { kind: 'predict', code: 'nums = [3, 1, 2]\nnew = sorted(nums)\nprint(nums, new)' },
    { kind: 'choose', q: 'You want a sorted version of the list but must keep the original order too.', a: 'sorted(nums)', why: 'sorted builds a new list. nums.sort() would rearrange nums itself.' },
  ],
  copy: [
    { kind: 'predict', code: 'a = [1, 2]\nb = a\nb.append(3)\nprint(a)' },
    { kind: 'predict', code: 'a = [1, 2]\nb = a.copy()\nb.append(3)\nprint(a)' },
  ],
  concat: [
    { kind: 'predict', code: 'nums = [1, 2]\nboth = nums + [3]\nprint(nums, both)' },
    { kind: 'predict', code: 'nums = [1, 2]\nnums + 3' },
  ],
};

// ---------- checking answers ----------

function expectedOutput(code) {
  const r = simulate(code);
  return r.output + (r.error ? errorText(r.error) + '\n' : '');
}

// Every variable after running code, as text, so two answers can be compared.
function stateOf(code) {
  const r = simulate(code, { repl: true });
  if (r.unsupported) return { unsupported: r.error.message };
  const vars = [...r.env].filter(([k]) => !k.startsWith('_')).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${repr(v)}`).join('; ');
  return { text: `${r.output}|${vars}|${r.error ? errorText(r.error) : ''}`, error: r.error, output: r.output };
}

const lastLine = (text) => String(text).trim().split('\n').pop();

// Returns { ok, note } for an answer typed on a card. Self-graded cards return null.
export function checkAnswer(card, given) {
  const text = String(given || '').trim();
  if (!text) return { ok: false, note: 'Type an answer first, or press Show answer.' };
  if (card.kind === 'predict') {
    const expected = card.expected;
    if (sameAnswer(text, expected)) return { ok: true, note: '' };
    const errorLine = expected.split('\n').find((l) => /^[A-Z]\w*Error\b/.test(l));
    if (errorLine) {
      const type = errorLine.split(':')[0];
      const printed = expected.slice(0, expected.indexOf(errorLine));
      const givenType = text.match(/[A-Z]\w*Error/);
      if (givenType && givenType[0] === type && (!printed.trim() || sameAnswer(text.slice(0, text.indexOf(givenType[0])), printed))) {
        return { ok: true, note: '' };
      }
    }
    return { ok: false, note: '' };
  }
  if (card.kind === 'syntax' || card.kind === 'missing' || card.kind === 'visual') {
    const candidate = card.kind === 'missing' ? card.code.replace('____', text) : `${card.setup}\n${text}`;
    const reference = card.kind === 'missing' ? card.code.replace('____', card.a) : `${card.setup}\n${card.a}`;
    const got = stateOf(candidate);
    if (got.unsupported) return { ok: null, note: `${got.unsupported} Compare with the answer yourself.` };
    const want = stateOf(reference);
    // A second starting list catches answers that only work for the first one (nums[2] for "the last item").
    if (got.text === want.text && card.alt) {
      const again = stateOf(`${card.alt}\n${text}`), wantAgain = stateOf(`${card.alt}\n${card.a}`);
      if (again.text !== wantAgain.text) return { ok: false, note: `That works for ${card.setup.replace(/^\w+ = /, '')} but not for every list: try ${card.alt.replace(/^\w+ = /, '')}.` };
    }
    if (got.text === want.text) return { ok: true, note: text === card.a || card.kind === 'missing' && text === card.a ? '' : 'Different from the answer below, but it does the same thing.' };
    if (got.error && !want.error) return { ok: false, note: `That raises ${errorText(got.error)}.` };
    return { ok: false, note: '' };
  }
  return null;
}

// ---------- building the deck ----------

const hash = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
};

// The "## Cards" section of a term body: Q: and A: pairs. Returns { cards, rest } where rest is
// the body without that section.
export function splitCards(body) {
  const lines = String(body || '').replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((l) => /^#{1,3}\s+cards\s*$/i.test(l.trim()));
  if (start < 0) return { cards: [], rest: body };
  let end = lines.findIndex((l, i) => i > start && /^#{1,3}\s+\S/.test(l.trim()));
  if (end < 0) end = lines.length;
  const cards = [];
  let current = null, field = null;
  for (const line of lines.slice(start + 1, end)) {
    const q = line.match(/^\s*Q:\s?(.*)$/i), a = line.match(/^\s*A:\s?(.*)$/i);
    if (q) { current = { q: q[1], a: '' }; cards.push(current); field = 'q'; }
    else if (a && current) { current.a = a[1]; field = 'a'; }
    else if (current && field && line.trim()) current[field] += '\n' + line;
    else if (!line.trim()) field = field === 'a' ? null : field;
  }
  const rest = [...lines.slice(0, start), ...lines.slice(end)].join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { cards: cards.filter((c) => c.q.trim() && c.a.trim()).map((c) => ({ q: c.q.trim(), a: c.a.trim() })), rest };
}

// The first paragraph of a term body, the way the dictionary shows it.
export function definitionOf(body) {
  const { rest } = splitCards(body);
  const first = (rest.split(/\n\s*\n/)[0] || '').trim();
  if (!first || first.startsWith('```') || first.startsWith('![') || first.startsWith('#')) return '';
  return first;
}

export function firstCode(body) {
  const m = String(body || '').match(/```(?:python|py)?\s*\n([\s\S]*?)```/);
  return m ? m[1].replace(/\n$/, '') : '';
}

function mask(text, names) {
  let out = text;
  for (const name of names.filter(Boolean).sort((a, b) => b.length - a.length)) {
    const pattern = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`\\[\\[(${pattern})(\\|[^\\]]*)?\\]\\]`, 'gi'), '____')
      .replace(new RegExp(`(^|[^\\w])${pattern}(s|es)?(?=$|[^\\w])`, 'gi'), '$1____');
  }
  return out;
}

export const conceptOfTerm = (slug) => `term:${slug}`;
export const conceptOfOp = (key) => `op:${key}`;

let cache = null;

// All cards, in the order new ones are introduced.
export function buildDeck(terms) {
  const signature = terms.map((t) => t.slug + ':' + hash(t.body + t.aliases.join(','))).join('|');
  if (cache && cache.signature === signature) return cache.cards;
  const cards = [];
  const byStage = [...terms].sort((a, b) => stageOf(a.folder) - stageOf(b.folder) || (a.folder || '').localeCompare(b.folder || '') || (a.added || '').localeCompare(b.added || '') || a.term.localeCompare(b.term));
  byStage.forEach((term, i) => {
    const concept = conceptOfTerm(term.slug);
    const base = { concept, title: term.term, href: '#/' + encodeURIComponent(term.slug), order: stageOf(term.folder) * 1000 + i * 3, slug: term.slug };
    const def = definitionOf(term.body);
    if (def) {
      cards.push({ ...base, id: `${concept}:def`, kind: 'definition', front: term.term, back: def, code: firstCode(term.body) });
      const masked = mask(def, [term.term, ...term.aliases]);
      if (masked.includes('____') || def.length > 30) cards.push({ ...base, id: `${concept}:rev`, kind: 'reverse', front: masked, back: term.term, order: base.order + 1 });
    }
    splitCards(term.body).cards.forEach((c) => {
      cards.push({ ...base, id: `${concept}:q:${hash(c.q)}`, kind: 'custom', front: c.q, back: c.a, order: base.order + 2 });
    });
  });

  OPS.forEach((op, i) => {
    const concept = conceptOfOp(op.key);
    const base = { concept, title: `list ${op.title}`, href: opHref(op.key), op: op.key, order: OP_STAGE * 1000 + i * 10 };
    (OP_CARDS[op.key] || []).forEach((spec, n) => {
      const card = { ...base, ...spec, id: `${concept}:${n}`, order: base.order + (n === 0 ? 0 : 1000 + n) };
      if (spec.kind === 'predict') card.expected = expectedOutput(spec.code);
      if (spec.kind === 'visual') {
        const before = simulate(`nums = ${spec.before}`).env.get('nums');
        const after = simulate(`nums = ${spec.before}\n${spec.a}`).env.get('nums');
        card.rows = { before: before.v.slice(), after: after.v.slice() };
        card.setup = `nums = ${spec.before}`;
      }
      cards.push(card);
    });
    if (op.group !== 'reads') {
      cards.push({ ...base, id: `${concept}:effect`, kind: 'effect', front: op.form, back: GROUPS[op.group].label, why: GROUPS[op.group].explain + (op.returns ? ` It returns ${(/^(None|True|False)\b/.test(op.returns) ? op.returns : op.returns.charAt(0).toLowerCase() + op.returns.slice(1))}.` : ''), options: Object.values(GROUPS).map((g) => g.label), order: base.order + 2000 });
    }
    cards.push({ ...base, id: `${concept}:time`, kind: 'complexity', front: op.form, back: op.time, why: op.timeWhy, order: base.order + 3000 });
  });

  cards.sort((a, b) => a.order - b.order);
  cache = { signature, cards };
  return cards;
}

export const cardsForConcepts = (deck, concepts) => deck.filter((c) => concepts.includes(c.concept));
export { Unsupported };
