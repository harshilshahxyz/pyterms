// Python lists, simulated step by step the way CPython does it.
//
// A list here is a block of slots (its capacity) of which the first `len` are in use, which is
// how CPython stores one. Every operation below changes that block exactly as CPython 3.14 does
// and, when asked, records frames for the step player: the active line of a Python-like
// version of the C code, the variables, a plain-English note and a picture of the slots.
//
// OPS holds the reference facts for each operation (syntax, parameters, return value, whether it
// changes the list, time and space, common mistakes) that the term pages, cards and practice share.

import {
  PyError, Unsupported, pyError, int, bool, list, NONE, repr, eq, lt, truthy, typeName,
  isInt, num, items,
} from './pyvalue.js?v=52c361b6';

// ---------- the machine: slots, length, capacity, frames ----------

// CPython's list_resize (Objects/listobject.c): the rule that decides when a list moves to a
// bigger or smaller block, and how big the new block is.
export function nextCapacity(allocated, size, newsize) {
  if (allocated >= newsize && newsize >= allocated >> 1) return allocated;
  if (newsize === 0) return 0;
  let n = (newsize + (newsize >> 3) + 6) & ~3;
  if (newsize - size > n - newsize) n = (newsize + 3) & ~3;
  return n;
}

// The capacity CPython gives a brand-new list of n items, by how it was made.
export function startCapacity(n, how) {
  if (how === 'exact') return n;                          // copy(), slices, +, *
  if (how === 'literal') return n <= 2 ? n : (n + 1) & ~1; // [1, 2, 3] in your code
  return n === 0 ? 0 : (n + 1) & ~1;                     // list(), sorted(), extend() of an empty list
}

function parseCode(text) {
  const labels = {};
  const raw = text.replace(/^\n/, '').split('\n').map((line, i) => {
    const m = line.match(/\s+@(\w+)\s*$/);
    if (!m) return line.replace(/\s+$/, '');
    labels[m[1]] = i + 1;
    return line.slice(0, m.index).replace(/\s+$/, '');
  });
  // Line the comments up just past the longest line of code, so the block stays narrow.
  const parts = raw.map((line) => {
    const at = line.search(/\s{2,}# /);
    return at < 0 ? [line, ''] : [line.slice(0, at).replace(/\s+$/, ''), line.slice(at).trim()];
  });
  const width = Math.max(...parts.filter(([, c]) => c).map(([code]) => code.length), 0) + 2;
  const lines = parts.map(([code, comment]) => (comment ? code.padEnd(width) + comment : code));
  return { lines, labels };
}

class Machine {
  constructor(lst, { trace = false, label = 'nums', code = null, extra = null } = {}) {
    this.list = lst;
    this.s = lst.v.slice();
    this.n = lst.v.length;
    while (this.s.length < Math.max(lst.cap || 0, this.n)) this.s.push(null);
    this.frames = trace ? [] : null;
    this.label = label;
    this.code = code;
    this.extra = extra;   // () => [rows] drawn under the main one, such as a new list being built
  }

  get cap() { return this.s.length; }

  resize(newsize) {
    const cap = nextCapacity(this.cap, this.n, newsize);
    if (cap > this.cap) while (this.s.length < cap) this.s.push(null);
    else this.s.length = cap;
    for (let i = newsize; i < this.s.length; i++) this.s[i] = null;
    this.n = newsize;
  }

  setCap(cap) {
    if (cap > this.cap) while (this.s.length < cap) this.s.push(null);
    else this.s.length = cap;
  }

  // One frame for the step player.
  step(label, note, { vars = {}, hi = {}, ptr = {}, hold = null } = {}) {
    if (!this.frames) return;
    const row = { label: this.label, slots: this.s.slice(), len: this.n, hi: { ...hi }, ptr: { ...ptr } };
    const rows = [row, ...(this.extra ? this.extra() : [])];
    this.frames.push({
      line: (this.code && this.code.labels[label]) || 0,
      note,
      vars: Object.entries(vars).map(([k, v]) => [k, v && v.t ? repr(v) : String(v)]),
      rows,
      hold,
    });
  }

  commit() {
    this.list.v = this.s.slice(0, this.n);
    this.list.cap = this.cap;
  }
}

const R = (v) => repr(v);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---------- argument checks with Python's own messages ----------

function exactlyOne(name, args) {
  if (args.length !== 1) throw pyError('TypeError', `list.${name}() takes exactly one argument (${args.length} given)`);
}
function noArgs(name, args) {
  if (args.length) throw pyError('TypeError', `list.${name}() takes no arguments (${args.length} given)`);
}
function asIndex(x) {
  if (!isInt(x)) throw pyError('TypeError', `'${typeName(x)}' object cannot be interpreted as an integer`);
  return num(x);
}
function noKeywords(name, kw) {
  const keys = Object.keys(kw || {});
  if (keys.length) throw pyError('TypeError', `list.${name}() takes no keyword arguments`);
}

// ---------- the operations ----------

const CODE = {
  append: parseCode(`
def append(nums, x):
    n = len(nums)                       @n
    if n == capacity:                   @check
        grow(nums)                      # copy into a bigger block @grow
    slot[n] = x                         # the first free slot @put
    length = n + 1                      @len
    return None                         @ret`),

  extend: parseCode(`
def extend(nums, other):
    new = list(other)                   # the items to add @copy
    make_room(nums, len(nums) + len(new))   @room
    for item in new:                    @loop
        slot[length] = item             @put
        length = length + 1             @len
    return None                         @ret`),

  insert: parseCode(`
def insert(nums, i, x):
    n = len(nums)                       @n
    make_room(nums, n + 1)              # one more slot at the end @room
    if i < 0:                           @neg
        i = max(i + n, 0)               # count from the end @negfix
    i = min(i, n)                       # past the end means the end @clamp
    for j in range(n - 1, i - 1, -1):   @loop
        slot[j + 1] = slot[j]           # shift one place right @shift
    slot[i] = x                         @put
    return None                         @ret`),

  remove: parseCode(`
def remove(nums, x):
    for i in range(len(nums)):          @loop
        if slot[i] == x:                @cmp
            for j in range(i, len(nums) - 1):   @sloop
                slot[j] = slot[j + 1]   # shift one place left @shift
            shrink(nums, len(nums) - 1) @shrink
            return None                 @ret
    raise ValueError("list.remove(x): x not in list")   @raise`),

  pop: parseCode(`
def pop(nums, i=-1):
    if len(nums) == 0:                  @empty
        raise IndexError("pop from empty list")   @raiseempty
    if i < 0:                           @neg
        i = i + len(nums)               # count from the end @negfix
    if not 0 <= i < len(nums):          @range
        raise IndexError("pop index out of range")   @raiserange
    item = slot[i]                      @take
    for j in range(i, len(nums) - 1):   @loop
        slot[j] = slot[j + 1]           # shift one place left @shift
    shrink(nums, len(nums) - 1)         @shrink
    return item                         @ret`),

  clear: parseCode(`
def clear(nums):
    free_all_slots(nums)                # length and capacity become 0 @free
    return None                         @ret`),

  sort: parseCode(`
def sort(nums):                         # Python's sort, on a short list
    k = ordered_start(nums)             # items already in order @run
    for k in range(k, len(nums)):       @loop
        pivot = slot[k]                 # the next item to place @pivot
        lo, hi = 0, k                   # it goes somewhere in slot[0:k] @bounds
        while lo < hi:                  @while
            mid = (lo + hi) // 2        @mid
            if pivot < slot[mid]:       @cmp
                hi = mid                @hi
            else:
                lo = mid + 1            @lo
        for m in range(k, lo, -1):      @sloop
            slot[m] = slot[m - 1]       # shift right to open a gap @shift
        slot[lo] = pivot                @put
    return None                         @ret`),

  sortReverse: parseCode(`
def sort(nums, reverse=True):
    reverse(nums)                       # keeps equal items in order @rev1
    k = ordered_start(nums)             # items already in order @run
    for k in range(k, len(nums)):       @loop
        pivot = slot[k]                 # the next item to place @pivot
        lo, hi = 0, k                   @bounds
        while lo < hi:                  @while
            mid = (lo + hi) // 2        @mid
            if pivot < slot[mid]:       @cmp
                hi = mid                @hi
            else:
                lo = mid + 1            @lo
        for m in range(k, lo, -1):      @sloop
            slot[m] = slot[m - 1]       @shift
        slot[lo] = pivot                @put
    reverse(nums)                       # biggest first @rev2
    return None                         @ret`),

  reverse: parseCode(`
def reverse(nums):
    lo, hi = 0, len(nums) - 1           # one pointer at each end @start
    while lo < hi:                      @while
        slot[lo], slot[hi] = slot[hi], slot[lo]   # swap @swap
        lo = lo + 1                     @lo
        hi = hi - 1                     @hi
    return None                         @ret`),

  count: parseCode(`
def count(nums, x):
    total = 0                           @start
    for i in range(len(nums)):          # always checks every item @loop
        if slot[i] == x:                @cmp
            total = total + 1           @add
    return total                        @ret`),

  index: parseCode(`
def index(nums, x, start=0, stop=len(nums)):
    for i in range(start, stop):        @loop
        if slot[i] == x:                @cmp
            return i                    # the first match wins @ret
    raise ValueError("list.index(x): x not in list")   @raise`),

  len: parseCode(`
def len(nums):
    return length                       # stored with the list, never counted @ret`),

  getitem: parseCode(`
def get(nums, i):                       # nums[i]
    if i < 0:                           @neg
        i = i + len(nums)               # -1 is the last item @negfix
    if not 0 <= i < len(nums):          @range
        raise IndexError("list index out of range")   @raise
    return slot[i]                      # straight to the slot @ret`),

  setitem: parseCode(`
def set(nums, i, x):                    # nums[i] = x
    if i < 0:                           @neg
        i = i + len(nums)               @negfix
    if not 0 <= i < len(nums):          @range
        raise IndexError("list assignment index out of range")   @raise
    slot[i] = x                         # the old item is let go @put`),

  delitem: parseCode(`
def delete(nums, i):                    # del nums[i]
    if i < 0:                           @neg
        i = i + len(nums)               @negfix
    if not 0 <= i < len(nums):          @range
        raise IndexError("list assignment index out of range")   @raise
    for j in range(i, len(nums) - 1):   @loop
        slot[j] = slot[j + 1]           # shift one place left @shift
    length = length - 1                 # capacity stays the same @len`),

  slice: parseCode(`
def get_slice(nums, start, stop, step):   # nums[start:stop:step]
    start, stop, step = fit(start, stop, step, len(nums))   @fit
    new = []                            # a brand-new list @new
    i = start                           @init
    while (i < stop) if step > 0 else (i > stop):   @while
        new.append(slot[i])             # copies a reference, not the item @copy
        i = i + step                    @inc
    return new                          # nums is not touched @ret`),

  contains: parseCode(`
def contains(nums, x):                  # x in nums
    for i in range(len(nums)):          @loop
        if slot[i] == x:                @cmp
            return True                 # stops at the first match @yes
    return False                        # had to check every item @no`),

  copy: parseCode(`
def copy(nums):
    new = empty_list(len(nums))         # exactly enough slots @new
    for i in range(len(nums)):          @loop
        new.slot[i] = slot[i]           # the same items, a new list @copy
    return new                          @ret`),

  sorted: parseCode(`
def sorted(nums):
    new = list(nums)                    # copy first @copy
    new.sort()                          # then sort the copy @sort
    return new                          # nums is not touched @ret`),

  concat: parseCode(`
def add(nums, other):                   # nums + other
    new = empty_list(len(nums) + len(other))   @new
    for i in range(len(nums)):          @loop1
        new.slot[i] = slot[i]           @copy1
    for j in range(len(other)):         @loop2
        new.slot[len(nums) + j] = other[j]   @copy2
    return new                          # neither list changes @ret`),
};

// Each function takes the Machine for the list and the arguments. It returns the value the
// operation gives back, and throws PyError exactly when Python would.

function doAppend(m, args, kw) {
  noKeywords('append', kw);
  exactlyOne('append', args);
  const x = args[0];
  const n = m.n;
  m.step('n', `nums holds ${plural(n, 'item')} and has room for ${plural(m.cap, 'item')}.`, { vars: { n, capacity: m.cap, x } });
  const old = m.cap;
  m.step('check', n === m.cap
    ? 'Every slot is in use, so there is no room for one more.'
    : `There ${m.cap - n === 1 ? 'is a spare slot' : `are ${m.cap - n} spare slots`}, so nothing has to move.`, { vars: { n, capacity: m.cap } });
  m.resize(n + 1);
  m.n = n;
  if (m.cap !== old) {
    m.step('grow', `Python asks for a bigger block with room for ${m.cap} and copies the ${plural(n, 'item')} across. This is the only slow part of append, and it happens rarely, which is why append counts as O(1) on average.`,
      { vars: { n, capacity: m.cap } });
  }
  m.s[n] = x;
  m.n = n + 1;
  m.step('put', `${R(x)} goes into slot ${n}, the first free one.`, { vars: { n, x }, hi: { [n]: 'new' } });
  m.step('ret', 'append changed nums and returns None.', { vars: { 'len(nums)': m.n } });
  return NONE;
}

function doExtend(m, args, kw) {
  noKeywords('extend', kw);
  exactlyOne('extend', args);
  const other = args[0];
  const add = items(other).map((x) => ({ ...x }));
  const start = m.n;
  m.step('copy', other.t === 'str'
    ? `A string is a sequence of characters, so extend adds each character separately: ${add.map(R).join(', ') || 'nothing'}.`
    : `extend walks through ${R(other)} and will add each item separately: ${plural(add.length, 'item')}.`,
  { vars: { other, 'len(new)': add.length } });
  if (add.length) {
    const old = m.cap;
    // A list that has never had any slots gets exactly what it needs (rounded up to even).
    if (old === 0) m.setCap(startCapacity(add.length, 'grown'));
    else m.resize(start + add.length);
    m.n = start;
    m.step('room', m.cap !== old
      ? `nums needs ${start + add.length} slots but had ${old}, so Python moves it to a block with room for ${m.cap}.`
      : `There is already room for ${start + add.length} items.`, { vars: { 'len(nums)': start, capacity: m.cap } });
  }
  add.forEach((item, k) => {
    m.step('loop', `Next item: ${R(item)}.`, { vars: { item, length: m.n } });
    m.s[m.n] = item;
    m.n += 1;
    m.step('put', `${R(item)} goes into slot ${m.n - 1}.`, { vars: { item, length: m.n }, hi: { [m.n - 1]: 'new' } });
    if (k === add.length - 1) m.step('len', `nums now holds ${m.n} items.`, { vars: { length: m.n } });
  });
  m.step('ret', 'extend changed nums and returns None.', {});
  return NONE;
}

function doInsert(m, args, kw) {
  noKeywords('insert', kw);
  if (args.length !== 2) throw pyError('TypeError', `insert expected 2 arguments, got ${args.length}`);
  let i = asIndex(args[0]);
  const x = args[1];
  const n = m.n;
  const asked = i;
  m.step('n', `nums holds ${plural(n, 'item')}.`, { vars: { i, x, n } });
  const old = m.cap;
  m.resize(n + 1);
  m.n = n;
  m.step('room', m.cap !== old
    ? `To hold one more item, nums moves to a block with room for ${m.cap}.`
    : 'There is a spare slot at the end to shift into.', { vars: { n, capacity: m.cap } });
  m.n = n + 1;
  if (i < 0) {
    m.step('neg', `${asked} is negative, so it counts from the end.`, { vars: { i, n } });
    i = Math.max(i + n, 0);
    m.step('negfix', `${asked} + ${n} → position ${i}.`, { vars: { i } });
  }
  if (i > n) {
    m.step('clamp', `Position ${i} is past the end, so Python uses the end (${n}) instead. No error.`, { vars: { i: n } });
    i = n;
  }
  for (let j = n - 1; j >= i; j--) {
    m.step('loop', `Slot ${j} has to move right to make room.`, { vars: { i, j }, hi: { [j]: 'cmp' }, ptr: { j } });
    m.s[j + 1] = m.s[j];
    m.step('shift', `${R(m.s[j])} is copied from slot ${j} to slot ${j + 1}.`, { vars: { i, j }, hi: { [j + 1]: 'move', [j]: 'stale' }, ptr: { j } });
  }
  m.s[i] = x;
  m.step('put', `${R(x)} goes into slot ${i}.${n - i > 0 ? ` That took ${plural(n - i, 'shift')}: inserting near the front is slow on long lists.` : ''}`, { vars: { i, x }, hi: { [i]: 'new' } });
  m.step('ret', 'insert changed nums and returns None.', {});
  return NONE;
}

function shiftLeftFrom(m, i, labels) {
  for (let j = i; j < m.n - 1; j++) {
    m.s[j] = m.s[j + 1];
    m.step(labels.shift, `${R(m.s[j])} moves from slot ${j + 1} to slot ${j}.`, { vars: { j }, hi: { [j]: 'move', [j + 1]: 'stale' }, ptr: { j } });
  }
}

function doRemove(m, args, kw) {
  noKeywords('remove', kw);
  exactlyOne('remove', args);
  const x = args[0];
  for (let i = 0; i < m.n; i++) {
    m.step('loop', `Look at slot ${i}.`, { vars: { i, x }, hi: { [i]: 'cmp' }, ptr: { i } });
    const same = eq(m.s[i], x);
    m.step('cmp', same ? `${R(m.s[i])} == ${R(x)}. Found it.` : `${R(m.s[i])} is not ${R(x)}. Keep looking.`,
      { vars: { i, x }, hi: { [i]: same ? 'found' : 'cmp' }, ptr: { i } });
    if (same) {
      m.s[i] = null;
      shiftLeftFrom(m, i, { shift: 'shift' });
      const n = m.n - 1;
      if (n === 0) m.setCap(0);
      m.resize(n);
      m.step('shrink', n === 0 ? 'The list is empty now, so its slots are given back.' : `nums now holds ${plural(n, 'item')}.`, { vars: { 'len(nums)': n, capacity: m.cap } });
      m.step('ret', 'remove changed nums and returns None. Only the first match is removed.', {});
      return NONE;
    }
  }
  m.step('raise', `${R(x)} is not in nums, so remove raises an error.`, { vars: { x } });
  throw pyError('ValueError', 'list.remove(x): x not in list');
}

function doPop(m, args, kw) {
  noKeywords('pop', kw);
  if (args.length > 1) throw pyError('TypeError', `pop expected at most 1 argument, got ${args.length}`);
  let i = args.length ? asIndex(args[0]) : -1;
  const asked = i;
  m.step('empty', m.n === 0 ? 'nums is empty: there is nothing to take.' : `nums holds ${plural(m.n, 'item')}.`, { vars: { i, 'len(nums)': m.n } });
  if (m.n === 0) {
    m.step('raiseempty', 'pop raises an error on an empty list.', {});
    throw pyError('IndexError', 'pop from empty list');
  }
  if (i < 0) {
    i += m.n;
    m.step('negfix', `${asked} counts from the end: position ${i}${asked === -1 ? ', the last item' : ''}.`, { vars: { i } });
  }
  if (i < 0 || i >= m.n) {
    m.step('raiserange', `There is no slot ${asked} in a list of ${m.n}.`, { vars: { i } });
    throw pyError('IndexError', 'pop index out of range');
  }
  const item = m.s[i];
  m.step('take', `Take ${R(item)} out of slot ${i}.`, { vars: { i, item }, hi: { [i]: 'found' }, ptr: { i }, hold: { label: 'item', value: item } });
  m.s[i] = null;
  shiftLeftFrom(m, i, { shift: 'shift' });
  const n = m.n - 1;
  if (i === n && n > 0) m.step('loop', 'It was the last item, so nothing has to shift. That is why pop() is O(1).', { vars: { i }, hold: { label: 'item', value: item } });
  if (n === 0) m.setCap(0);
  m.resize(n);
  m.step('shrink', n === 0 ? 'The list is empty now, so its slots are given back.' : `nums now holds ${plural(n, 'item')}.`, { vars: { 'len(nums)': n, capacity: m.cap }, hold: { label: 'item', value: item } });
  m.step('ret', `pop changed nums and returns the item it took: ${R(item)}.`, { vars: { item }, hold: { label: 'returned', value: item } });
  return item;
}

function doClear(m, args, kw) {
  noKeywords('clear', kw);
  noArgs('clear', args);
  m.n = 0;
  m.setCap(0);
  m.step('free', 'Every slot is given back. nums is now [].', { vars: { 'len(nums)': 0, capacity: 0 } });
  m.step('ret', 'clear changed nums and returns None.', {});
  return NONE;
}

function doReverse(m, args, kw) {
  noKeywords('reverse', kw);
  noArgs('reverse', args);
  reverseSlots(m, 0, m.n, { start: 'start', while: 'while', swap: 'swap' });
  m.step('ret', 'reverse changed nums and returns None.', {});
  return NONE;
}

function reverseSlots(m, from, to, labels, quiet = false) {
  let lo = from, hi = to - 1;
  if (!quiet) m.step(labels.start, to - from < 2 ? 'Fewer than two items: nothing to swap.' : `lo starts at ${lo}, hi at ${hi}.`, { vars: { lo, hi }, ptr: { lo, hi } });
  while (lo < hi) {
    [m.s[lo], m.s[hi]] = [m.s[hi], m.s[lo]];
    if (!quiet) m.step(labels.swap, `Swap slots ${lo} and ${hi}, then move both pointers inward.`, { vars: { lo, hi }, hi: { [lo]: 'move', [hi]: 'move' }, ptr: { lo, hi } });
    lo += 1;
    hi -= 1;
  }
  if (!quiet && to - from >= 2) m.step(labels.while, 'The pointers met, so every item has been swapped once.', { vars: { lo, hi }, ptr: { lo, hi } });
}

// CPython's count_run (3.13 and later): how long the run at the start already is. A strictly falling run
// is reversed in place to make it rise.
function countRun(m, n) {
  const a = m.s;
  let k = 1;
  for (; k < n; k++) if (lt(a[k], a[k - 1])) break;
  if (k === n) return k;
  if (k > 1) {
    if (lt(a[0], a[k - 1])) return k;
    reverseRange(a, 0, k);
  }
  k += 1;
  let neq = 0;
  const reverseLastEqual = () => {
    if (neq) {
      neq += 1;
      reverseRange(a, k - neq, k);
      neq = 0;
    }
  };
  for (; k < n; k++) {
    if (lt(a[k], a[k - 1])) reverseLastEqual();
    else if (lt(a[k - 1], a[k])) break;
    else neq += 1;
  }
  reverseLastEqual();
  reverseRange(a, 0, k);
  for (; k < n; k++) if (lt(a[k], a[k - 1])) break;
  return k;
}

function reverseRange(a, from, to) {
  for (let lo = from, hi = to - 1; lo < hi; lo++, hi--) [a[lo], a[hi]] = [a[hi], a[lo]];
}

function sortSlots(m) {
  const n = m.n;
  if (n < 2) {
    m.step('run', 'Fewer than two items: already sorted.', {});
    return;
  }
  if (n >= 64) {
    // Long lists are merged in runs; the result is the same stable order.
    const sorted = m.s.slice(0, n);
    mergeSort(sorted);
    for (let i = 0; i < n; i++) m.s[i] = sorted[i];
    m.step('run', 'Long lists are sorted in runs that are then merged. The result is shown.', {});
    return;
  }
  const before = m.s.slice(0, n);
  let ok = countRun(m, n);
  const flipped = m.s.slice(0, ok).some((x, i) => x !== before[i]);
  m.step('run', ok === n
    ? (flipped ? 'The items were in falling order, so Python just flips them. Done.' : 'Already in order: one pass of comparisons and nothing moves.')
    : `${flipped ? 'The first items were falling, so Python flipped them. Now t' : 'T'}he first ${plural(ok, 'item')} ${ok === 1 ? 'is' : 'are'} in order. Each item after that is inserted into place.`,
  { vars: { k: ok }, hi: Object.fromEntries(Array.from({ length: ok }, (_, i) => [i, 'done'])) });
  for (; ok < n; ok++) {
    const pivot = m.s[ok];
    const done = Object.fromEntries(Array.from({ length: ok }, (_, i) => [i, 'done']));
    m.step('pivot', `Place ${R(pivot)} (slot ${ok}) among the ${ok} sorted items to its left.`, { vars: { k: ok, pivot }, hi: { ...done, [ok]: 'cmp' }, ptr: { k: ok }, hold: { label: 'pivot', value: pivot } });
    let lo = 0, hi = ok;
    m.step('bounds', `It belongs somewhere between slot 0 and slot ${ok}. Binary search halves that range each time.`, { vars: { lo, hi, pivot }, hi: done, ptr: { lo, hi }, hold: { label: 'pivot', value: pivot } });
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const less = lt(pivot, m.s[mid]);
      m.step('cmp', `Is ${R(pivot)} < ${R(m.s[mid])} (slot ${mid})? ${less ? `Yes, so it goes left of slot ${mid}.` : `No, so it goes right of slot ${mid}.`}`,
        { vars: { lo, mid, hi, pivot }, hi: { ...done, [mid]: 'cmp' }, ptr: { lo, mid, hi }, hold: { label: 'pivot', value: pivot } });
      if (less) hi = mid;
      else lo = mid + 1;
    }
    for (let k = ok; k > lo; k--) {
      m.s[k] = m.s[k - 1];
      m.step('shift', `${R(m.s[k])} shifts right, slot ${k - 1} → ${k}.`, { vars: { lo, m: k }, hi: { [k]: 'move', [k - 1]: 'stale' }, hold: { label: 'pivot', value: pivot } });
    }
    m.s[lo] = pivot;
    m.step('put', ok === lo ? `${R(pivot)} is already in the right place.` : `${R(pivot)} goes into slot ${lo}.`, { vars: { lo, pivot }, hi: { ...Object.fromEntries(Array.from({ length: ok + 1 }, (_, i) => [i, 'done'])), [lo]: 'new' } });
  }
}

function mergeSort(a) {
  if (a.length < 2) return a;
  const mid = a.length >> 1;
  const left = mergeSort(a.slice(0, mid)), right = mergeSort(a.slice(mid));
  let i = 0, j = 0, k = 0;
  while (i < left.length && j < right.length) a[k++] = lt(right[j], left[i]) ? right[j++] : left[i++];
  while (i < left.length) a[k++] = left[i++];
  while (j < right.length) a[k++] = right[j++];
  return a;
}

function doSort(m, args, kw) {
  if (args.length) throw pyError('TypeError', 'sort() takes no positional arguments');
  const keys = Object.keys(kw || {});
  if (keys.length > 2) throw pyError('TypeError', `sort() takes at most 2 keyword arguments (${keys.length} given)`);
  for (const key of keys) {
    if (key === 'key') {
      if (kw.key.t !== 'none') throw new Unsupported('sort(key=...) is not simulated yet. Run it in real Python.');
    } else if (key !== 'reverse') {
      throw pyError('TypeError', `sort() got an unexpected keyword argument '${key}'`);
    }
  }
  const reverse = kw && kw.reverse ? truthy(kw.reverse) : false;
  if (reverse) m.code = CODE.sortReverse;
  if (reverse && m.n > 1) {
    reverseSlots(m, 0, m.n, {}, true);
    m.step('rev1', 'First reverse the list. Sorting forward and reversing again keeps equal items in their original order.', {});
  }
  try {
    sortSlots(m);
  } finally {
    // CPython reverses back even when a comparison fails part-way, and keeps what it has done.
    if (reverse && m.n > 1) reverseSlots(m, 0, m.n, {}, true);
  }
  if (reverse && m.n > 1) m.step('rev2', 'Reverse again, so the biggest item comes first.', {});
  m.step('ret', 'sort changed nums and returns None. Use sorted(nums) to get a new list instead.', {});
  return NONE;
}

function doCount(m, args, kw) {
  noKeywords('count', kw);
  exactlyOne('count', args);
  const x = args[0];
  let total = 0;
  m.step('start', `Count how many items equal ${R(x)}.`, { vars: { x, total } });
  for (let i = 0; i < m.n; i++) {
    const same = eq(m.s[i], x);
    if (same) total += 1;
    m.step(same ? 'add' : 'cmp', same ? `${R(m.s[i])} == ${R(x)}, total is now ${total}.` : `${R(m.s[i])} is not ${R(x)}.`,
      { vars: { i, x, total }, hi: { [i]: same ? 'found' : 'cmp' }, ptr: { i } });
  }
  m.step('ret', `Every item was checked. count returns ${total}; nums is unchanged.`, { vars: { total } });
  return int(total);
}

function clampSliceIndex(i, n) {
  if (i < 0) return Math.max(i + n, 0);
  return Math.min(i, n);
}

function doIndex(m, args, kw) {
  noKeywords('index', kw);
  if (args.length < 1) throw pyError('TypeError', `index expected at least 1 argument, got ${args.length}`);
  if (args.length > 3) throw pyError('TypeError', `index expected at most 3 arguments, got ${args.length}`);
  const x = args[0];
  const bound = (v) => {
    if (!isInt(v)) throw pyError('TypeError', 'slice indices must be integers or have an __index__ method');
    return num(v);
  };
  const start = args.length > 1 ? clampSliceIndex(bound(args[1]), m.n) : 0;
  const stop = args.length > 2 ? clampSliceIndex(bound(args[2]), m.n) : m.n;
  for (let i = start; i < stop && i < m.n; i++) {
    const same = eq(m.s[i], x);
    m.step(same ? 'ret' : 'cmp', same ? `${R(m.s[i])} == ${R(x)} at slot ${i}. index returns ${i}.` : `Slot ${i} holds ${R(m.s[i])}, not ${R(x)}.`,
      { vars: { i, x }, hi: { [i]: same ? 'found' : 'cmp' }, ptr: { i } });
    if (same) return int(i);
  }
  m.step('raise', `${R(x)} was not found, so index raises an error.`, { vars: { x } });
  throw pyError('ValueError', 'list.index(x): x not in list');   // Python 3.13 and older said "9 is not in list"
}

// Index checks shared by nums[i], nums[i] = x and del nums[i].
function itemIndex(m, key, message) {
  if (key.t === 'tuple') throw pyError('TypeError', 'list indices must be integers or slices, not tuple');
  if (!isInt(key)) throw pyError('TypeError', `list indices must be integers or slices, not ${typeName(key)}`);
  let i = num(key);
  const asked = i;
  if (i < 0) {
    i += m.n;
    m.step('negfix', `${asked} counts from the end: ${asked} + ${m.n} = ${i}.`, { vars: { i } });
  }
  if (i < 0 || i >= m.n) {
    m.step('raise', `nums has slots 0 to ${m.n - 1}${m.n ? ` (or -${m.n} to -1)` : ''}, so ${asked} is out of range.`, { vars: { i: asked } });
    throw pyError('IndexError', message);
  }
  return i;
}

function doGetItem(m, key) {
  const i = itemIndex(m, key, 'list index out of range');
  m.step('ret', `Read slot ${i}: ${R(m.s[i])}. Python jumps straight there, so this is O(1) however long the list is.`, { vars: { i }, hi: { [i]: 'found' }, ptr: { i } });
  return m.s[i];
}

function doSetItem(m, key, x) {
  const i = itemIndex(m, key, 'list assignment index out of range');
  const old = m.s[i];
  m.s[i] = x;
  m.step('put', `Slot ${i} held ${R(old)}; now it holds ${R(x)}. Nothing else moves.`, { vars: { i, x }, hi: { [i]: 'new' }, ptr: { i } });
  return NONE;
}

function doDelItem(m, key) {
  const i = itemIndex(m, key, 'list assignment index out of range');
  const gone = m.s[i];
  m.s[i] = null;
  m.step('loop', `Remove ${R(gone)} from slot ${i}.`, { vars: { i }, hi: { [i]: 'stale' }, ptr: { i }, hold: { label: 'deleted', value: gone } });
  shiftLeftFrom(m, i, { shift: 'shift' });
  m.n -= 1;
  m.s[m.n] = null;
  m.step('len', `nums now holds ${plural(m.n, 'item')}.`, { vars: { 'len(nums)': m.n } });
  return NONE;
}

// slice.indices(): Python's rules for turning start, stop and step into real positions.
export function sliceIndices(n, lo, hi, step) {
  const get = (v) => {
    if (!v || v.t === 'none') return null;
    if (!isInt(v)) throw pyError('TypeError', 'slice indices must be integers or None or have an __index__ method');
    return num(v);
  };
  let s = get(step);
  if (s === null) s = 1;
  if (s === 0) throw pyError('ValueError', 'slice step cannot be zero');
  let start = get(lo), stop = get(hi);
  const lower = s < 0 ? -1 : 0, upper = s < 0 ? n - 1 : n;
  const fit = (v, dflt) => {
    if (v === null) return dflt;
    if (v < 0) return Math.max(v + n, lower);
    return Math.min(v, upper);
  };
  start = fit(start, s < 0 ? upper : lower);
  stop = fit(stop, s < 0 ? lower : upper);
  return { start, stop, step: s };
}

function doSlice(m, lo, hi, stepValue) {
  const { start, stop, step } = sliceIndices(m.n, lo, hi, stepValue);
  const out = [];
  const view = () => [{ label: 'new list', slots: out.slice(), len: out.length, hi: { [out.length - 1]: 'new' }, ptr: {} }];
  m.extra = view;
  m.step('fit', `The slice becomes start=${start}, stop=${stop}, step=${step}. The item at stop is never included.`, { vars: { start, stop, step }, ptr: { start } });
  m.step('new', 'Slicing builds a new list. nums itself does not change.', { vars: { start, stop, step } });
  for (let i = start; step > 0 ? i < stop : i > stop; i += step) {
    out.push(m.s[i]);
    m.step('copy', `Copy slot ${i}: ${R(m.s[i])}.`, { vars: { i, 'len(new)': out.length }, hi: { [i]: 'found' }, ptr: { i } });
  }
  m.extra = () => [{ label: 'new list', slots: out.slice(), len: out.length, hi: {}, ptr: {} }];
  m.step('ret', `The slice returns a new list of ${plural(out.length, 'item')}.`, {});
  return list(out.map((x) => x), startCapacity(out.length, 'exact'));
}

function doContains(m, x) {
  for (let i = 0; i < m.n; i++) {
    const same = eq(m.s[i], x);
    m.step(same ? 'yes' : 'cmp', same ? `${R(m.s[i])} == ${R(x)}. Found it, so the answer is True.` : `Slot ${i} holds ${R(m.s[i])}, not ${R(x)}.`,
      { vars: { i, x }, hi: { [i]: same ? 'found' : 'cmp' }, ptr: { i } });
    if (same) return bool(true);
  }
  m.step('no', `Checked all ${plural(m.n, 'item')} without a match: False.`, { vars: { x } });
  return bool(false);
}

function doLen(m, args) {
  if (args && args.length !== 1) throw pyError('TypeError', `len() takes exactly one argument (${args.length} given)`);
  m.step('ret', `The list keeps its length next to its slots, so len reads ${m.n} without counting.`, { vars: { length: m.n } });
  return int(m.n);
}

function doCopy(m, args, kw) {
  noKeywords('copy', kw);
  noArgs('copy', args);
  const out = [];
  m.extra = () => [{ label: 'new list', slots: out.slice(), len: out.length, hi: { [out.length - 1]: 'new' }, ptr: {} }];
  m.step('new', `A new list with exactly ${m.n} slots.`, {});
  for (let i = 0; i < m.n; i++) {
    out.push(m.s[i]);
    m.step('copy', `Copy slot ${i}.`, { vars: { i }, hi: { [i]: 'found' }, ptr: { i } });
  }
  m.step('ret', 'copy returns the new list. Changing it later does not change nums.', {});
  return list(out, startCapacity(out.length, 'exact'));
}

// ---------- running an operation ----------

const METHODS = {
  append: doAppend, extend: doExtend, insert: doInsert, remove: doRemove, pop: doPop,
  clear: doClear, sort: doSort, reverse: doReverse, count: doCount, index: doIndex, copy: doCopy,
};
export const LIST_METHODS = Object.keys(METHODS);

// Call nums.<name>(*args, **kw). Returns { value, frames, code } and changes the list in place.
// With trace: false nothing is recorded, which is what cards and practice use.
export function callMethod(lst, name, args, kw = {}, { trace = false, label = 'nums' } = {}) {
  const fn = METHODS[name];
  if (!fn) throw pyError('AttributeError', `'list' object has no attribute '${name}'`);
  const m = new Machine(lst, { trace, label, code: CODE[name] });
  let value, error = null;
  try {
    value = fn(m, args, kw);
  } catch (e) {
    error = e;
  }
  // A method that fails leaves the list as it was, because each one checks before it changes
  // anything. sort is the exception: a comparison can fail part-way, and CPython keeps the
  // partly sorted list. The simulation does the same work in the same order, so it keeps it too.
  if (!error || (name === 'sort' && error instanceof PyError)) m.commit();
  return { value, error, frames: m.frames, code: m.code };
}

// The other list operations: nums[i], nums[i] = x, del nums[i], nums[a:b:c], x in nums,
// len(nums), sorted(nums), nums + other.
export function callOp(lst, op, operands = {}, { trace = false, label = 'nums' } = {}) {
  const m = new Machine(lst, { trace, label, code: CODE[op] });
  let value, error = null;
  try {
    if (op === 'getitem') value = doGetItem(m, operands.key);
    else if (op === 'setitem') value = doSetItem(m, operands.key, operands.value);
    else if (op === 'delitem') value = doDelItem(m, operands.key);
    else if (op === 'slice') value = doSlice(m, operands.lo, operands.hi, operands.step);
    else if (op === 'contains') value = doContains(m, operands.value);
    else if (op === 'len') value = doLen(m, operands.args);
    else if (op === 'sorted') value = doSorted(m, operands.kw || {});
    else if (op === 'concat') value = doConcat(m, operands.other);
    else throw new Unsupported(op);
  } catch (e) {
    error = e;
  }
  if (!error && (op === 'setitem' || op === 'delitem')) m.commit();
  return { value, error, frames: m.frames, code: m.code };
}

function doSorted(m, kw) {
  const copy = list(m.s.slice(0, m.n), startCapacity(m.n, 'grown'));
  const original = { slots: m.s.slice(), len: m.n };
  const inner = new Machine(copy, { trace: Boolean(m.frames), label: 'new list', code: CODE.sorted });
  inner.extra = () => [{ label: m.label, slots: original.slots, len: original.len, hi: {}, ptr: {} }];
  inner.step('copy', 'sorted first copies nums into a new list.', {});
  const before = inner.frames ? inner.frames.length : 0;
  const keys = Object.keys(kw);
  for (const key of keys) if (key !== 'reverse' && key !== 'key') throw pyError('TypeError', `sorted() got an unexpected keyword argument '${key}'`);
  doSort(inner, [], kw);
  inner.code = CODE.sorted;
  if (inner.frames) {
    // The sort steps are drawn on the copy; keep the sorted() code on screen with the sort line lit.
    for (let i = before; i < inner.frames.length; i++) inner.frames[i].line = CODE.sorted.labels.sort;
    inner.frames.pop();
    inner.step('ret', 'sorted returns the new, sorted list. nums is exactly as it was.', {});
  }
  inner.commit();
  m.frames && m.frames.push(...inner.frames);
  m.code = CODE.sorted;
  return copy;
}

function doConcat(m, other) {
  if (other.t !== 'list') throw pyError('TypeError', `can only concatenate list (not "${typeName(other)}") to list`);
  const out = [];
  m.extra = () => [
    { label: 'other', slots: other.v.slice(), len: other.v.length, hi: {}, ptr: {} },
    { label: 'new list', slots: out.slice(), len: out.length, hi: { [out.length - 1]: 'new' }, ptr: {} },
  ];
  m.step('new', `+ makes a new list with room for ${m.n} + ${other.v.length} items.`, {});
  for (let i = 0; i < m.n; i++) {
    out.push(m.s[i]);
    m.step('copy1', `Copy ${R(m.s[i])} from nums.`, { vars: { i }, hi: { [i]: 'found' } });
  }
  other.v.forEach((x, j) => {
    out.push(x);
    m.step('copy2', `Copy ${R(x)} from the other list.`, { vars: { j } });
  });
  m.step('ret', 'The result is a new list. nums is unchanged.', {});
  return list(out, startCapacity(out.length, 'exact'));
}

// ---------- reference facts ----------
//
// group: 'mutates' changes the list in place; 'new' builds and returns a new value; 'reads' only looks.
// form is the syntax; inputs are the boxes the playground shows; build(...) turns them into code.

export const GROUPS = {
  mutates: { label: 'Changes the list', short: 'changes nums', explain: 'Changes the list itself (it mutates it). Anything else that refers to the same list sees the change.' },
  new: { label: 'Returns a new value', short: 'new value', explain: 'Leaves the list alone and gives back a new value. To keep the result, store it in a variable.' },
  reads: { label: 'Only reads', short: 'reads only', explain: 'Looks at the list and gives back an answer. The list does not change.' },
};

export const OPS = [
  {
    key: 'append', title: 'append()', group: 'mutates', form: 'nums.append(x)',
    does: 'Adds one item to the end of the list.',
    params: [['x', 'The item to add. It can be any value, even another list.']],
    returns: 'None', time: 'O(1)', timeWhy: 'On average. When every slot is full, Python moves the list to a bigger block (O(n)), but the block grows by about an eighth each time, so that is rare.', space: 'O(1)',
    inputs: [{ name: 'x', value: '5' }], build: (x) => `nums.append(${x})`,
    mistakes: [
      ['nums = nums.append(5)', 'append returns None, so this replaces your list with None. Write nums.append(5) on its own line.'],
      ['nums.append(4, 5)', 'append takes exactly one item. To add several, use extend([4, 5]).'],
      ['nums.append([4, 5])', 'Adds one item, the list [4, 5], so nums ends with a list inside it. Use extend to add 4 and 5 separately.'],
    ],
    related: ['extend', 'insert', 'concat'], terms: ['method', 'argument', 'return value', 'None', 'mutable'],
  },
  {
    key: 'extend', title: 'extend()', group: 'mutates', form: 'nums.extend(iterable)',
    does: 'Adds every item of another collection to the end, one by one.',
    params: [['iterable', 'Anything you can loop over: a list, a tuple, a string, a range.']],
    returns: 'None', time: 'O(k)', timeWhy: 'k is the number of items being added. Each one is copied into a slot.', space: 'O(k)',
    inputs: [{ name: 'iterable', value: '[4, 5]' }], build: (x) => `nums.extend(${x})`,
    mistakes: [
      ["nums.extend('hi')", "A string is a sequence of characters, so this adds 'h' and 'i' separately. Use append('hi') to add the whole word."],
      ['nums.extend(5)', "5 is a single number, not a collection, so Python raises TypeError: 'int' object is not iterable. Use append(5)."],
      ['nums = nums.extend([4])', 'extend returns None, like append.'],
    ],
    related: ['append', 'concat', 'insert'], terms: ['iterable', 'method', 'mutable'],
  },
  {
    key: 'insert', title: 'insert()', group: 'mutates', form: 'nums.insert(i, x)',
    does: 'Puts an item at position i. Everything from i onwards moves one place right.',
    params: [['i', 'The position the new item will have. Negative counts from the end; past the end means the end.'], ['x', 'The item to put there.']],
    returns: 'None', time: 'O(n)', timeWhy: 'Every item after position i shifts one slot right. insert(0, x) shifts all of them.', space: 'O(1)',
    inputs: [{ name: 'i', value: '1' }, { name: 'x', value: '9' }], build: (i, x) => `nums.insert(${i}, ${x})`,
    mistakes: [
      ['nums.insert(9)', 'insert needs two things: the position first, then the item.'],
      ['nums.insert(5, 0)', 'The position comes first. This puts 0 at position 5, not 5 at position 0.'],
      ['nums.insert(100, 7)', 'Not an error: a position past the end just adds 7 at the end.'],
    ],
    related: ['append', 'pop', 'setitem'], terms: ['index', 'method'],
  },
  {
    key: 'remove', title: 'remove()', group: 'mutates', form: 'nums.remove(x)',
    does: 'Deletes the first item equal to x.',
    params: [['x', 'The value to delete (a value, not a position).']],
    returns: 'None', time: 'O(n)', timeWhy: 'Python searches from the front until it finds x, then shifts every later item one slot left.', space: 'O(1)',
    inputs: [{ name: 'x', value: '1' }], build: (x) => `nums.remove(${x})`,
    mistakes: [
      ['nums.remove(0)', 'Deletes the value 0, not the item at position 0. Use pop(0) or del nums[0] for a position.'],
      ['nums.remove(42)', 'If 42 is not in the list, Python raises ValueError. Check with 42 in nums first.'],
      ['[1, 2, 1].remove(1)', 'Only the first 1 goes; the list becomes [2, 1].'],
    ],
    related: ['pop', 'delitem', 'contains'], terms: ['value', 'error'],
  },
  {
    key: 'pop', title: 'pop()', group: 'mutates', form: 'nums.pop(i=-1)',
    does: 'Takes an item out and gives it back. With no argument, the last item.',
    params: [['i', 'Optional. The position to take from. Leave it out for the last item.']],
    returns: 'The item that was removed', time: 'O(1) at the end, O(n) elsewhere', timeWhy: 'pop() at the end moves nothing. pop(0) shifts every other item one slot left.', space: 'O(1)',
    inputs: [{ name: 'i', value: '', placeholder: 'last' }], build: (i) => `nums.pop(${i})`,
    mistakes: [
      ['nums.pop(5)', 'pop takes a position, not a value. To delete the value 5 use remove(5).'],
      ['[].pop()', 'Popping an empty list raises IndexError: pop from empty list.'],
      ['nums.pop(0)', 'Works, but on a long list it is slow, because everything shifts. collections.deque has a fast popleft().'],
    ],
    related: ['remove', 'append', 'delitem'], terms: ['index', 'return value', 'stack'],
  },
  {
    key: 'sort', title: 'sort()', group: 'mutates', form: 'nums.sort(reverse=False)',
    does: 'Puts the items in order, smallest first, inside the same list.',
    params: [['reverse', 'Optional. reverse=True puts the biggest first.']],
    returns: 'None', time: 'O(n log n)', timeWhy: 'Python uses Timsort. A list that is already in order takes only O(n).', space: 'O(n)',
    inputs: [{ name: 'reverse', value: 'False', choices: ['False', 'True'] }], build: (r) => (r === 'True' ? 'nums.sort(reverse=True)' : 'nums.sort()'),
    mistakes: [
      ['nums = nums.sort()', 'sort returns None, so this throws your list away. Use nums.sort() alone, or nums = sorted(nums).'],
      ["[3, 'a'].sort()", "Python can't order a number and a string, so this raises TypeError."],
      ['print(nums.sort())', 'Prints None. Sort first, then print(nums).'],
    ],
    related: ['sorted', 'reverse'], terms: ['in place', 'sorting', 'return value'],
  },
  {
    key: 'reverse', title: 'reverse()', group: 'mutates', form: 'nums.reverse()',
    does: 'Flips the order of the items, inside the same list.',
    params: [], returns: 'None', time: 'O(n)', timeWhy: 'Two pointers walk in from both ends, swapping as they go: n/2 swaps.', space: 'O(1)',
    inputs: [], build: () => 'nums.reverse()',
    mistakes: [
      ['nums = nums.reverse()', 'reverse returns None. Use nums[::-1] for a reversed copy.'],
      ['nums.reverse()', 'This does not sort. [3, 1, 2] becomes [2, 1, 3].'],
    ],
    related: ['sort', 'slice'], terms: ['in place', 'two pointers'],
  },
  {
    key: 'clear', title: 'clear()', group: 'mutates', form: 'nums.clear()',
    does: 'Removes every item, leaving an empty list.',
    params: [], returns: 'None', time: 'O(n)', timeWhy: 'Each item has to be let go.', space: 'O(1)',
    inputs: [], build: () => 'nums.clear()',
    mistakes: [['nums = []', 'Makes nums point at a new empty list; other names for the old list still see its items. clear() empties the list itself.']],
    related: ['delitem', 'pop'], terms: ['mutable'],
  },
  {
    key: 'setitem', title: 'nums[i] = x', group: 'mutates', form: 'nums[i] = x',
    does: 'Replaces the item at position i.',
    params: [['i', 'An existing position. Negative counts from the end.'], ['x', 'The new item.']],
    returns: 'Nothing (it is a statement)', time: 'O(1)', timeWhy: 'Python goes straight to slot i.', space: 'O(1)',
    inputs: [{ name: 'i', value: '0' }, { name: 'x', value: '7' }], build: (i, x) => `nums[${i}] = ${x}`,
    mistakes: [['nums[len(nums)] = 4', 'You can only replace items that exist. This raises IndexError; use append to add.']],
    related: ['getitem', 'insert'], terms: ['index', 'assignment'],
  },
  {
    key: 'delitem', title: 'del nums[i]', group: 'mutates', form: 'del nums[i]',
    does: 'Deletes the item at position i.',
    params: [['i', 'The position to delete. Negative counts from the end.']],
    returns: 'Nothing (it is a statement)', time: 'O(n)', timeWhy: 'Every later item shifts one slot left.', space: 'O(1)',
    inputs: [{ name: 'i', value: '0' }], build: (i) => `del nums[${i}]`,
    mistakes: [['del nums', 'Deletes the name nums itself, not its items.']],
    related: ['pop', 'remove'], terms: ['index'],
  },
  {
    key: 'len', title: 'len()', group: 'reads', form: 'len(nums)',
    does: 'Gives the number of items.',
    params: [['nums', 'The list (or any collection).']],
    returns: 'An int', time: 'O(1)', timeWhy: 'The length is stored with the list; nothing is counted.', space: 'O(1)',
    inputs: [], build: () => 'len(nums)',
    mistakes: [
      ['nums.len()', 'len is a built-in function, not a method: write len(nums).'],
      ['nums[len(nums)]', 'The last position is len(nums) - 1, so this raises IndexError. Use nums[-1].'],
    ],
    related: ['getitem', 'count'], terms: ['function', 'built-in function'],
  },
  {
    key: 'getitem', title: 'nums[i]', group: 'reads', form: 'nums[i]',
    does: 'Gives the item at position i. Positions start at 0; -1 is the last item.',
    params: [['i', 'The position. 0 is the first item, -1 the last.']],
    returns: 'The item', time: 'O(1)', timeWhy: 'Slots sit side by side, so Python can jump to slot i directly.', space: 'O(1)',
    inputs: [{ name: 'i', value: '0' }], build: (i) => `nums[${i}]`,
    mistakes: [
      ['nums[1]', 'This is the second item. The first is nums[0].'],
      ['nums[len(nums)]', 'One past the end: IndexError: list index out of range.'],
    ],
    related: ['slice', 'setitem', 'index'], terms: ['index', 'zero-based indexing'],
  },
  {
    key: 'count', title: 'count()', group: 'reads', form: 'nums.count(x)',
    does: 'Gives how many items equal x.',
    params: [['x', 'The value to count.']],
    returns: 'An int (0 if x is not there)', time: 'O(n)', timeWhy: 'Every item is compared with x.', space: 'O(1)',
    inputs: [{ name: 'x', value: '1' }], build: (x) => `nums.count(${x})`,
    mistakes: [['[1, True].count(1)', 'Gives 2: True == 1 in Python.']],
    related: ['index', 'contains'], terms: ['method', 'return value'],
  },
  {
    key: 'index', title: 'index()', group: 'reads', form: 'nums.index(x)',
    does: 'Gives the position of the first item equal to x.',
    params: [['x', 'The value to find.'], ['start, stop', 'Optional. Only search positions start up to (not including) stop.']],
    returns: 'An int', time: 'O(n)', timeWhy: 'Python checks from the front until it finds x.', space: 'O(1)',
    inputs: [{ name: 'x', value: '2' }], build: (x) => `nums.index(${x})`,
    mistakes: [
      ['nums.index(42)', 'If 42 is not there, Python raises ValueError instead of returning -1.'],
      ['nums.index(2)', 'Only the first match counts, even if 2 appears again later.'],
    ],
    related: ['contains', 'count', 'getitem'], terms: ['index'],
  },
  {
    key: 'contains', title: 'x in nums', group: 'reads', form: 'x in nums',
    does: 'True if any item equals x, otherwise False.',
    params: [['x', 'The value to look for.']],
    returns: 'True or False', time: 'O(n)', timeWhy: 'Python checks items one at a time until it finds x. A set answers this in O(1).', space: 'O(1)',
    inputs: [{ name: 'x', value: '3' }], build: (x) => `${x} in nums`,
    mistakes: [['3 in nums', 'Checks values, not positions. To check a position use 0 <= i < len(nums).']],
    related: ['index', 'count'], terms: ['boolean', 'operator', 'set'],
  },
  {
    key: 'slice', title: 'nums[a:b]', group: 'new', form: 'nums[start:stop:step]',
    does: 'Gives a new list of the items from start up to, but not including, stop.',
    params: [['start', 'Optional. First position included (default 0).'], ['stop', 'Optional. First position left out (default: the end).'], ['step', 'Optional. 2 takes every other item; -1 walks backwards.']],
    returns: 'A new list', time: 'O(k)', timeWhy: 'k is the number of items copied into the new list.', space: 'O(k)',
    inputs: [{ name: 'start', value: '1', placeholder: '0' }, { name: 'stop', value: '3', placeholder: 'end' }, { name: 'step', value: '', placeholder: '1' }],
    build: (a, b, c) => `nums[${a}:${b}${c ? ':' + c : ''}]`,
    mistakes: [
      ['nums[1:3]', 'Gives 2 items, positions 1 and 2. The stop position is left out.'],
      ['nums[1:3] on its own line', 'Makes a new list and throws it away. nums does not change; store the result.'],
      ['nums[5:10]', 'Slices never raise IndexError. Out-of-range parts just give fewer items.'],
    ],
    related: ['getitem', 'copy', 'reverse'], terms: ['slicing', 'index'],
  },
  {
    key: 'sorted', title: 'sorted()', group: 'new', form: 'sorted(nums, reverse=False)',
    does: 'Gives a new sorted list. The original stays as it was.',
    params: [['nums', 'Any iterable.'], ['reverse', 'Optional. reverse=True for biggest first.']],
    returns: 'A new list', time: 'O(n log n)', timeWhy: 'It copies the items (O(n)) and sorts the copy.', space: 'O(n)',
    inputs: [], build: () => 'sorted(nums)',
    mistakes: [['sorted(nums) on its own line', 'nums stays unsorted. Write nums = sorted(nums), or nums.sort().']],
    related: ['sort', 'copy'], terms: ['built-in function', 'return value'],
  },
  {
    key: 'copy', title: 'copy()', group: 'new', form: 'nums.copy()',
    does: 'Gives a new list with the same items.',
    params: [], returns: 'A new list', time: 'O(n)', timeWhy: 'Every slot is copied.', space: 'O(n)',
    inputs: [], build: () => 'nums.copy()',
    mistakes: [
      ['other = nums', 'Not a copy: both names point at the same list, so changing one changes the other.'],
      ['nums.copy() with lists inside', 'Shallow: the inner lists are shared, not copied.'],
    ],
    related: ['slice', 'sorted'], terms: ['reference', 'mutable'],
  },
  {
    key: 'concat', title: 'nums + other', group: 'new', form: 'nums + other',
    does: 'Gives a new list: the items of nums, then the items of other.',
    params: [['other', 'Another list.']],
    returns: 'A new list', time: 'O(n + k)', timeWhy: 'Both lists are copied into the new one.', space: 'O(n + k)',
    inputs: [{ name: 'other', value: '[4]' }], build: (x) => `nums + ${x}`,
    mistakes: [
      ['nums + 4', 'Only a list can be added to a list: TypeError. Write nums + [4].'],
      ['nums + [4] on its own line', 'Makes a new list; nums is unchanged. To change nums use append, extend or +=.'],
    ],
    related: ['extend', 'append'], terms: ['operator', 'concatenation'],
  },
];

export const opByKey = new Map(OPS.map((op) => [op.key, op]));
export const opHref = (key) => `#/_play/list/${key}`;

// "list.append" or "append()" or "list.append()" -> 'append'
export function findOp(name) {
  const clean = String(name || '').trim().toLowerCase();
  const m = clean.match(/^(?:list)?\.?([a-z_]+)\s*(?:\(\s*\))?$/);
  if (!m) return null;
  const dotted = clean.includes('.') || clean.includes('(');
  if (!dotted) return null;
  return opByKey.get(m[1]) || null;
}
