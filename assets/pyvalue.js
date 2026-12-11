// Python values for the simulations: how they print, compare and sort, matching CPython.
// A value is a small object tagged with its type:
//   { t: 'int', v: 5 }   { t: 'float', v: 2.5 }   { t: 'str', v: 'hi' }   { t: 'bool', v: true }
//   { t: 'none' }        { t: 'list', v: [values], cap }   { t: 'tuple', v: [values] }
//   { t: 'range', start, stop, step }
// Each list item is its own object, so the playground can follow an item as it moves.

export class PyError extends Error {
  constructor(type, message) {
    super(message);
    this.type = type;         // 'IndexError', 'ValueError', ...
  }
  toString() { return this.message ? `${this.type}: ${this.message}` : this.type; }
}

// Something the simulation does not cover. Real Python would run it; we say so instead of guessing.
export class Unsupported extends Error {}

export const pyError = (type, message) => new PyError(type, message);

export const int = (v) => ({ t: 'int', v });
export const float = (v) => ({ t: 'float', v });
export const str = (v) => ({ t: 'str', v });
export const bool = (v) => ({ t: 'bool', v: Boolean(v) });
export const NONE = Object.freeze({ t: 'none' });
export const none = () => NONE;
export const list = (items, cap = items.length) => ({ t: 'list', v: items, cap });
export const tuple = (items) => ({ t: 'tuple', v: items });

const NAMES = { int: 'int', float: 'float', str: 'str', bool: 'bool', none: 'NoneType', list: 'list', tuple: 'tuple', range: 'range' };
export const typeName = (x) => NAMES[x.t] || x.t;

export const isNumber = (x) => x.t === 'int' || x.t === 'float' || x.t === 'bool';
export const isInt = (x) => x.t === 'int' || x.t === 'bool';
export const num = (x) => (x.t === 'bool' ? (x.v ? 1 : 0) : x.v);
export const isSeq = (x) => x.t === 'list' || x.t === 'tuple' || x.t === 'str' || x.t === 'range';

// A fresh copy of an immutable value, so the same number added twice is two separate boxes on screen.
// Lists are shared, as in Python.
export const fresh = (x) => (x.t === 'list' || x.t === 'none' ? x : { ...x });

// ---------- printing ----------

// float repr: the shortest digits that read back as the same number, written the way Python writes them
// (fixed point between 1e-4 and 1e16, otherwise 1e+16 style).
export function floatRepr(v) {
  if (Number.isNaN(v)) return 'nan';
  if (!Number.isFinite(v)) return v > 0 ? 'inf' : '-inf';
  if (v === 0) return Object.is(v, -0) ? '-0.0' : '0.0';
  const [mant, expPart] = v.toExponential().split('e');
  const exp = Number(expPart);
  const sign = mant.startsWith('-') ? '-' : '';
  const digits = mant.replace('-', '').replace('.', '');
  if (exp >= -4 && exp < 16) {
    let out;
    if (exp < 0) out = '0.' + '0'.repeat(-exp - 1) + digits;
    else if (digits.length <= exp + 1) out = digits + '0'.repeat(exp + 1 - digits.length) + '.0';
    else out = digits.slice(0, exp + 1) + '.' + digits.slice(exp + 1);
    return sign + out;
  }
  const m = digits.length > 1 ? digits[0] + '.' + digits.slice(1) : digits;
  return `${sign}${m}e${exp < 0 ? '-' : '+'}${String(Math.abs(exp)).padStart(2, '0')}`;
}

export function strRepr(s) {
  const quote = s.includes("'") && !s.includes('"') ? '"' : "'";
  let out = quote;
  for (const ch of s) {
    const code = ch.codePointAt(0);
    if (ch === '\\') out += '\\\\';
    else if (ch === quote) out += '\\' + ch;
    else if (ch === '\n') out += '\\n';
    else if (ch === '\t') out += '\\t';
    else if (ch === '\r') out += '\\r';
    else if (code < 0x20 || code === 0x7f) out += '\\x' + code.toString(16).padStart(2, '0');
    else out += ch;
  }
  return out + quote;
}

export function repr(x, seen = new Set()) {
  switch (x.t) {
    case 'int': return String(x.v);
    case 'float': return floatRepr(x.v);
    case 'str': return strRepr(x.v);
    case 'bool': return x.v ? 'True' : 'False';
    case 'none': return 'None';
    case 'range': return x.step === 1 ? `range(${x.start}, ${x.stop})` : `range(${x.start}, ${x.stop}, ${x.step})`;
    case 'list':
    case 'tuple': {
      if (seen.has(x)) return x.t === 'list' ? '[...]' : '(...)';
      seen.add(x);
      const inner = x.v.map((item) => repr(item, seen)).join(', ');
      seen.delete(x);
      if (x.t === 'list') return `[${inner}]`;
      return x.v.length === 1 ? `(${inner},)` : `(${inner})`;
    }
    case 'builtin': return `<built-in function ${x.id}>`;
    default: return String(x.v);
  }
}

// What print() shows: strings without their quotes, everything else as repr.
export const display = (x) => (x.t === 'str' ? x.v : repr(x));

// ---------- comparing ----------

export function eq(a, b) {
  if (a === b) return true;
  if (isNumber(a) && isNumber(b)) return num(a) === num(b);
  if (a.t !== b.t) return false;
  switch (a.t) {
    case 'str': return a.v === b.v;
    case 'none': return true;
    case 'list':
    case 'tuple': return a.v.length === b.v.length && a.v.every((item, i) => eq(item, b.v[i]));
    case 'range': {
      const la = rangeLength(a), lb = rangeLength(b);
      return la === lb && (la === 0 || (a.start === b.start && (la === 1 || a.step === b.step)));
    }
    default: return false;
  }
}

// a < b (and >, <=, >=) the way Python works it out, including the TypeError it raises when two
// values can't be ordered. Lists and tuples compare item by item: the first pair that differs decides.
export function compare(op, a, b) {
  const test = (x, y) => (op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y);
  if (isNumber(a) && isNumber(b)) return test(num(a), num(b));
  if (a.t === 'str' && b.t === 'str') return test(a.v, b.v);
  if ((a.t === 'list' && b.t === 'list') || (a.t === 'tuple' && b.t === 'tuple')) {
    const n = Math.min(a.v.length, b.v.length);
    for (let i = 0; i < n; i++) if (!eq(a.v[i], b.v[i])) return compare(op, a.v[i], b.v[i]);
    return test(a.v.length, b.v.length);
  }
  throw pyError('TypeError', `'${op}' not supported between instances of '${typeName(a)}' and '${typeName(b)}'`);
}

export const lt = (a, b) => compare('<', a, b);

export function truthy(x) {
  switch (x.t) {
    case 'none': return false;
    case 'bool': return x.v;
    case 'int':
    case 'float': return x.v !== 0;
    case 'str': return x.v.length > 0;
    case 'list':
    case 'tuple': return x.v.length > 0;
    case 'range': return rangeLength(x) > 0;
    default: return true;
  }
}

export function rangeLength(r) {
  if (r.step > 0) return Math.max(0, Math.ceil((r.stop - r.start) / r.step));
  return Math.max(0, Math.ceil((r.start - r.stop) / -r.step));
}

// The items of anything a for loop or extend() can walk through, as a plain array.
export function items(x, what = 'object') {
  if (x.t === 'list' || x.t === 'tuple') return x.v.slice();
  if (x.t === 'str') return [...x.v].map((ch) => str(ch));
  if (x.t === 'range') {
    const out = [];
    const n = rangeLength(x);
    for (let i = 0; i < n; i++) out.push(int(x.start + i * x.step));
    return out;
  }
  throw pyError('TypeError', `'${typeName(x)}' ${what === 'object' ? 'object is not iterable' : what}`);
}

// Two outputs are the same answer if they print the same once spacing and quote style are
// ignored: [1,2] and [1, 2], 'a' and "a". Case and everything else still count.
export function canonical(text) {
  let out = '';
  const src = String(text).trim();
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === "'" || ch === '"') {
      let j = i + 1, body = '';
      while (j < src.length && src[j] !== ch) {
        if (src[j] === '\\' && j + 1 < src.length) { body += src[j] + src[j + 1]; j += 2; continue; }
        body += src[j++];
      }
      if (j >= src.length) return src.replace(/\s+/g, ' ');
      const unescaped = body.replace(/\\(.)/g, (_, c) => ({ n: '\n', t: '\t', '\\': '\\', "'": "'", '"': '"' }[c] ?? '\\' + c));
      out += strRepr(unescaped);
      i = j;
    } else if (/\s/.test(ch)) {
      if (!out.endsWith(' ')) out += ' ';
    } else out += ch;
  }
  return out.replace(/ ?([\[\](),:{}]) ?/g, '$1').trim();
}

export function sameAnswer(given, expected) {
  const a = String(given).trim().split('\n').map(canonical).filter(Boolean);
  const b = String(expected).trim().split('\n').map(canonical).filter(Boolean);
  return a.length === b.length && a.every((line, i) => line === b[i]);
}
