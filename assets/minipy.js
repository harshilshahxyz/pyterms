// A very small Python for the playground, the cards and practice. It knows lists well and the
// rest of Python only as far as those need: numbers, strings, tuples, range, for loops,
// print, len, sorted, list, min, max and sum. Anything outside that raises Unsupported, so
// the page can say "run this in real Python" instead of giving a wrong answer.

import {
  PyError, Unsupported, pyError, int, float, str, bool, NONE, list, tuple, repr, display, eq, compare,
  truthy, typeName, isNumber, isInt, num, items, fresh, rangeLength,
} from './pyvalue.js?v=52c361b6';
import { callMethod, callOp, startCapacity, LIST_METHODS } from './listops.js?v=52c361b6';

const MAX_STEPS = 10000;

// ---------- tokens ----------

const TOKEN = new RegExp([
  String.raw`(?<space>[ \t]+)`,
  String.raw`(?<comment>#.*)`,
  String.raw`(?<num>(?:\d[\d_]*\.\d*|\.\d+)(?:[eE][+-]?\d+)?|\d[\d_]*[eE][+-]?\d+|\d[\d_]*)`,
  String.raw`(?<str>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')`,
  String.raw`(?<badstr>["'])`,
  String.raw`(?<name>[A-Za-z_]\w*)`,
  String.raw`(?<op>\*\*|//|==|!=|<=|>=|\+=|-=|\*=|[-+*/%<>=()[\]{},:.;])`,
].join('|'), 'y');

const syntax = (message) => pyError('SyntaxError', message);

function unescape(body) {
  return body.replace(/\\(x[0-9a-fA-F]{2}|.)/g, (_, c) => {
    if (c[0] === 'x' && c.length === 3) return String.fromCharCode(parseInt(c.slice(1), 16));
    return { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', 0: '\0' }[c] ?? '\\' + c;
  });
}

function tokenize(text) {
  const out = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(text);
    if (!m) throw syntax(`invalid character '${text[at]}'`);
    const g = m.groups;
    if (g.space || g.comment) continue;
    if (g.badstr) throw syntax('unterminated string literal');
    if (g.num) {
      const raw = g.num.replace(/_/g, '');
      if (/[.eE]/.test(raw)) out.push({ k: 'num', v: float(Number(raw)), at });
      else {
        if (/^0\d/.test(raw) && /[1-9]/.test(raw)) throw syntax('leading zeros in decimal integer literals are not permitted');
        const n = Number(raw);
        if (!Number.isSafeInteger(n)) throw new Unsupported('Numbers this big are not simulated.');
        out.push({ k: 'num', v: int(n), at });
      }
    } else if (g.str) out.push({ k: 'str', v: unescape(g.str.slice(1, -1)), at });
    else if (g.name) out.push({ k: 'name', v: g.name, at });
    else out.push({ k: 'op', v: g.op, at });
  }
  return out;
}

// ---------- parsing ----------

const KEYWORDS = new Set(['and', 'or', 'not', 'in', 'is', 'for', 'while', 'if', 'elif', 'else', 'del', 'pass',
  'def', 'return', 'class', 'import', 'from', 'lambda', 'True', 'False', 'None', 'break', 'continue', 'with', 'try', 'except']);

class Parser {
  constructor(tokens) {
    this.t = tokens;
    this.i = 0;
  }
  peek(offset = 0) { return this.t[this.i + offset]; }
  is(v, offset = 0) { const tok = this.peek(offset); return Boolean(tok && (tok.k === 'op' || tok.k === 'name') && tok.v === v); }
  take(v) {
    if (!this.is(v)) {
      const tok = this.peek();
      throw syntax(tok ? `invalid syntax near '${tok.k === 'str' ? repr(str(tok.v)) : tok.v.t ? repr(tok.v) : tok.v}'` : `expected '${v}'`);
    }
    return this.t[this.i++];
  }
  maybe(v) { if (this.is(v)) { this.i += 1; return true; } return false; }
  done() { return this.i >= this.t.length; }

  expr() { return this.orTest(); }
  orTest() {
    let a = this.andTest();
    while (this.maybe('or')) a = { k: 'or', a, b: this.andTest() };
    return a;
  }
  andTest() {
    let a = this.notTest();
    while (this.maybe('and')) a = { k: 'and', a, b: this.notTest() };
    return a;
  }
  notTest() {
    if (this.maybe('not')) return { k: 'not', a: this.notTest() };
    return this.comparison();
  }
  comparison() {
    const first = this.arith();
    const ops = [], rest = [];
    for (;;) {
      let op = null;
      if (['==', '!=', '<', '>', '<=', '>='].some((o) => this.is(o))) op = this.t[this.i++].v;
      else if (this.is('in')) { this.i += 1; op = 'in'; }
      else if (this.is('not') && this.is('in', 1)) { this.i += 2; op = 'not in'; }
      else if (this.is('is')) { this.i += 1; op = this.maybe('not') ? 'is not' : 'is'; }
      if (!op) break;
      ops.push(op);
      rest.push(this.arith());
    }
    return ops.length ? { k: 'cmp', first, ops, rest } : first;
  }
  arith() {
    let a = this.term();
    while (this.is('+') || this.is('-')) a = { k: 'bin', op: this.t[this.i++].v, a, b: this.term() };
    return a;
  }
  term() {
    let a = this.factor();
    while (['*', '/', '//', '%'].some((o) => this.is(o))) a = { k: 'bin', op: this.t[this.i++].v, a, b: this.factor() };
    return a;
  }
  factor() {
    if (this.is('-') || this.is('+')) {
      const op = this.t[this.i++].v;
      const a = this.factor();
      if (op === '-' && a.k === 'lit' && (a.v.t === 'int' || a.v.t === 'float')) return { k: 'lit', v: { ...a.v, v: -a.v.v } };
      return { k: 'neg', op, a };
    }
    return this.power();
  }
  power() {
    const a = this.postfix();
    if (this.maybe('**')) return { k: 'bin', op: '**', a, b: this.factor() };
    return a;
  }
  postfix() {
    let a = this.atom();
    for (;;) {
      if (this.maybe('.')) {
        const name = this.peek();
        if (!name || name.k !== 'name') throw syntax('invalid syntax');
        this.i += 1;
        if (this.is('(')) {
          const { args, kw } = this.args();
          a = { k: 'mcall', obj: a, name: name.v, args, kw };
        } else a = { k: 'attr', obj: a, name: name.v };
      } else if (this.is('(')) {
        const { args, kw } = this.args();
        a = { k: 'call', fn: a, args, kw };
      } else if (this.maybe('[')) {
        a = { k: 'sub', obj: a, key: this.subscript() };
        this.take(']');
      } else return a;
    }
  }
  args() {
    this.take('(');
    const args = [], kw = {};
    while (!this.is(')')) {
      const tok = this.peek();
      if (tok && tok.k === 'name' && this.is('=', 1)) {
        this.i += 2;
        kw[tok.v] = this.expr();
      } else {
        if (Object.keys(kw).length) throw syntax('positional argument follows keyword argument');
        args.push(this.expr());
      }
      if (!this.maybe(',')) break;
    }
    this.take(')');
    return { args, kw };
  }
  subscript() {
    const part = () => (this.is(':') || this.is(']') ? null : this.expr());
    const lo = part();
    if (!this.maybe(':')) {
      if (!lo) throw syntax('invalid syntax');
      return { k: 'index', e: lo };
    }
    const hi = part();
    const step = this.maybe(':') ? part() : null;
    return { k: 'slice', lo, hi, step };
  }
  atom() {
    const tok = this.peek();
    if (!tok) throw syntax('invalid syntax: the line ends too soon');
    this.i += 1;
    if (tok.k === 'num') return { k: 'lit', v: tok.v };
    if (tok.k === 'str') {
      let text = tok.v;
      while (this.peek() && this.peek().k === 'str') text += this.t[this.i++].v;
      return { k: 'lit', v: str(text) };
    }
    if (tok.k === 'name') {
      if (tok.v === 'True') return { k: 'lit', v: bool(true) };
      if (tok.v === 'False') return { k: 'lit', v: bool(false) };
      if (tok.v === 'None') return { k: 'lit', v: NONE };
      if (KEYWORDS.has(tok.v)) throw syntax(`invalid syntax near '${tok.v}'`);
      return { k: 'name', id: tok.v };
    }
    if (tok.v === '(') {
      if (this.maybe(')')) return { k: 'tuple', items: [] };
      const first = this.expr();
      if (this.maybe(')')) return first;
      const all = [first];
      while (this.maybe(',')) {
        if (this.is(')')) break;
        all.push(this.expr());
      }
      this.take(')');
      return { k: 'tuple', items: all };
    }
    if (tok.v === '[') {
      const all = [];
      while (!this.is(']')) {
        all.push(this.expr());
        if (this.is('for')) throw new Unsupported('List comprehensions are not simulated yet. Run this in real Python.');
        if (!this.maybe(',')) break;
      }
      this.take(']');
      return { k: 'list', items: all };
    }
    if (tok.v === '{') throw new Unsupported('Dictionaries and sets are not simulated yet.');
    throw syntax(`invalid syntax near '${tok.v}'`);
  }
}

// One line of code (already split into tokens) → a statement.
function parseStatement(tokens, src) {
  const p = new Parser(tokens);
  const first = tokens[0];
  let stmt;
  if (first.k === 'name' && first.v === 'pass') {
    p.i = 1;
    stmt = { k: 'pass' };
  } else if (first.k === 'name' && first.v === 'del') {
    p.i = 1;
    stmt = { k: 'del', target: p.postfix() };
  } else if (first.k === 'name' && first.v === 'for') {
    p.i = 1;
    const name = p.peek();
    if (!name || name.k !== 'name' || KEYWORDS.has(name.v)) throw syntax('invalid syntax after for');
    p.i += 1;
    if (p.is(',')) throw new Unsupported('Unpacking several loop variables is not simulated yet.');
    p.take('in');
    const iter = p.expr();
    p.take(':');
    stmt = { k: 'for', name: name.v, iter, body: [] };
    if (!p.done()) {
      stmt.inline = parseStatement(tokens.slice(p.i), src);
      p.i = tokens.length;
    }
  } else if (first.k === 'name' && ['if', 'while', 'def', 'class', 'import', 'from', 'return', 'try', 'with', 'elif', 'else', 'lambda', 'break', 'continue'].includes(first.v)) {
    throw new Unsupported(`'${first.v}' is not simulated yet. Run this in real Python.`);
  } else {
    let depth = 0;
    const at = tokens.findIndex((t) => {
      if (t.k === 'op' && '([{'.includes(t.v)) depth += 1;
      if (t.k === 'op' && ')]}'.includes(t.v)) depth -= 1;
      return depth === 0 && t.k === 'op' && ['=', '+=', '-=', '*='].includes(t.v);
    });
    if (at > 0) {
      const target = new Parser(tokens.slice(0, at)).expr();
      if (target.k === 'tuple') throw new Unsupported('Unpacking (a, b = ...) is not simulated yet.');
      if (!['name', 'sub'].includes(target.k)) throw syntax("cannot assign to expression here. Maybe you meant '==' instead of '='?");
      p.i = at + 1;
      stmt = { k: 'assign', op: tokens[at].v, target, e: p.expr() };
    } else {
      stmt = { k: 'expr', e: p.expr() };
    }
  }
  if (!p.done()) throw syntax(`invalid syntax near '${p.peek().v.t ? repr(p.peek().v) : p.peek().v}'`);
  stmt.src = src.trim();
  return stmt;
}

// Source code → a list of statements, with for loop bodies nested by indentation.
function lineError(error, line) {
  if (error instanceof PyError && !error.line) error.line = line.line;
  return error;
}

export function parse(source) {
  let lines = String(source).replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  // Code pasted with every line indented the same is fine: take the common indent off.
  const margin = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  if (margin > 0 && Number.isFinite(margin)) lines = lines.map((l) => l.slice(Math.min(margin, l.match(/^ */)[0].length)));
  const logical = [];
  for (let i = 0; i < lines.length; i++) {
    let text = lines[i];
    const indent = text.match(/^ */)[0].length;
    let tokens = tokenize(text);
    // Keep reading while brackets are open, as Python does.
    let depth = tokens.reduce((d, t) => d + (t.k === 'op' && '([{'.includes(t.v) ? 1 : t.k === 'op' && ')]}'.includes(t.v) ? -1 : 0), 0);
    while (depth > 0 && i + 1 < lines.length) {
      i += 1;
      text += '\n' + lines[i];
      const more = tokenize(lines[i]);
      depth += more.reduce((d, t) => d + (t.k === 'op' && '([{'.includes(t.v) ? 1 : t.k === 'op' && ')]}'.includes(t.v) ? -1 : 0), 0);
      tokens = tokens.concat(more);
    }
    if (!tokens.length) continue;
    const semis = [];
    let start = 0;
    tokens.forEach((t, k) => { if (t.k === 'op' && t.v === ';') { semis.push(tokens.slice(start, k)); start = k + 1; } });
    semis.push(tokens.slice(start));
    for (const part of semis) if (part.length) logical.push({ indent, tokens: part, src: text, line: i + 1 });
  }

  const root = [];
  const stack = [{ indent: 0, body: root, opener: null, set: true }];
  for (const line of logical) {
    let top = stack[stack.length - 1];
    if (!top.set) {
      // The first line of a for loop's body sets how far that body is indented.
      if (line.indent <= stack[stack.length - 2].indent) {
        throw lineError(pyError('IndentationError', `expected an indented block after 'for' statement on line ${top.opener.line}`), line);
      }
      top.indent = line.indent;
      top.set = true;
    } else {
      while (line.indent < top.indent) {
        stack.pop();
        top = stack[stack.length - 1];
      }
      if (line.indent > top.indent) throw lineError(pyError('IndentationError', 'unexpected indent'), line);
      if (line.indent < top.indent) throw lineError(pyError('IndentationError', 'unindent does not match any outer indentation level'), line);
    }
    let stmt;
    try {
      stmt = parseStatement(line.tokens, line.src);
    } catch (error) {
      throw lineError(error, line);
    }
    stmt.line = line.line;
    top.body.push(stmt);
    if (stmt.k === 'for' && !stmt.inline) stack.push({ indent: null, body: stmt.body, opener: stmt, set: false });
    else if (stmt.k === 'for') stmt.body.push(stmt.inline);
  }
  if (!stack[stack.length - 1].set) throw pyError('SyntaxError', 'incomplete input');
  return root;
}

// ---------- running ----------

const PY_BUILTINS = new Set(('abs all any bin bool chr dict dir divmod enumerate filter float format frozenset getattr hasattr hash help hex id ' +
  'input int isinstance iter map next object oct open ord pow repr reversed round set slice str sum super tuple type vars zip').split(' '));
const STR_METHODS = new Set(('capitalize casefold center count encode endswith find format index isalnum isalpha isdigit islower isnumeric isspace istitle isupper ' +
  'join ljust lower lstrip partition removeprefix removesuffix replace rfind rindex rjust rpartition rsplit rstrip split splitlines startswith strip swapcase title upper zfill').split(' '));

export class Interp {
  constructor({ env = new Map(), trace = false, repl = false } = {}) {
    this.env = env;
    this.trace = trace;
    this.repl = repl;     // echo expression values like the >>> shell
    this.out = [];
    this.events = [];
    this.steps = 0;
  }

  write(text) { this.out.push(text); }

  // Run code; returns { output, events, error, value }. Errors are caught and reported the way
  // Python's shell shows them.
  run(source) {
    let value = null, error = null;
    try {
      const program = parse(source);
      for (const stmt of program) value = this.exec(stmt);
    } catch (e) {
      error = e;
    }
    return { output: this.out.join(''), events: this.events, error, value, env: this.env };
  }

  exec(stmt) {
    switch (stmt.k) {
      case 'pass': return null;
      case 'expr': {
        const v = this.eval(stmt.e);
        if (this.repl && v.t !== 'none') this.write(repr(v) + '\n');
        return v;
      }
      case 'assign': return this.assign(stmt), null;
      case 'del': return this.del(stmt.target), null;
      case 'for': {
        const it = this.eval(stmt.iter);
        const walk = it.t === 'list'
          ? (fn) => { for (let i = 0; i < it.v.length; i++) fn(it.v[i]); }  // live, like Python
          : (fn) => items(it).forEach(fn);
        walk((item) => {
          if (++this.steps > MAX_STEPS) throw new Unsupported('Stopped after 10,000 loop steps. Is this loop endless?');
          this.env.set(stmt.name, item);
          for (const s of stmt.body) this.exec(s);
        });
        return null;
      }
      default: throw new Unsupported(stmt.k);
    }
  }

  assign({ op, target, e }) {
    if (op !== '=') {
      const current = this.eval(target);
      const right = this.eval(e);
      if (op === '+=' && current.t === 'list') {
        // nums += other changes the list in place: it is extend().
        this.listCall(current, target, 'extend', [right], {}, `${exprText(target)} += ${repr(right)}`);
        return;
      }
      this.store(target, this.binary(op[0], current, right, target, e));
      return;
    }
    if (target.k === 'sub') {
      const obj = this.eval(target.obj);
      if (target.key.k === 'slice') throw new Unsupported('Assigning to a slice is not simulated yet.');
      const key = this.eval(target.key.e);
      const v = fresh(this.eval(e));
      if (obj.t === 'list') return this.listOp(obj, target.obj, 'setitem', { key, value: v });
      throw pyError('TypeError', `'${typeName(obj)}' object does not support item assignment`);
    }
    this.store(target, this.eval(e));
  }

  store(target, v) {
    if (target.k !== 'name') throw new Unsupported('assignment');
    this.env.set(target.id, v);
  }

  del(target) {
    if (target.k === 'name') {
      if (!this.env.has(target.id)) throw pyError('NameError', `name '${target.id}' is not defined`);
      this.env.delete(target.id);
      return;
    }
    if (target.k !== 'sub') throw syntax('cannot delete this');
    const obj = this.eval(target.obj);
    if (target.key.k === 'slice') throw new Unsupported('Deleting a slice is not simulated yet.');
    const key = this.eval(target.key.e);
    if (obj.t === 'list') return this.listOp(obj, target.obj, 'delitem', { key });
    throw pyError('TypeError', `'${typeName(obj)}' object doesn't support item deletion`);
  }

  // A list method call, recorded for the playground.
  listCall(lst, node, name, args, kw, text) {
    const before = snapshot(lst);
    const r = callMethod(lst, name, args, kw, { trace: this.trace, label: node && node.k === 'name' ? node.id : 'list' });
    this.record(name, lst, node, before, r, text);
    if (r.error) throw r.error;
    return r.value;
  }

  listOp(lst, node, op, operands, text) {
    const before = snapshot(lst);
    const r = callOp(lst, op, operands, { trace: this.trace, label: node && node.k === 'name' ? node.id : 'list' });
    this.record(op, lst, node, before, r, text);
    if (r.error) throw r.error;
    return r.value;
  }

  record(key, lst, node, before, r, text) {
    this.events.push({
      key, list: lst, name: node && node.k === 'name' ? node.id : null, before, after: snapshot(lst),
      value: r.value, error: r.error, frames: r.frames, code: r.code, text,
    });
  }

  name(id) {
    if (this.env.has(id)) return this.env.get(id);
    if (PY_BUILTINS.has(id) || ['print', 'len', 'sorted', 'list', 'range', 'min', 'max', 'sum'].includes(id)) return { t: 'builtin', id };
    throw pyError('NameError', `name '${id}' is not defined`);
  }

  eval(node) {
    switch (node.k) {
      case 'lit': return fresh(node.v);
      case 'name': {
        const v = this.name(node.id);
        if (v.t === 'builtin') return v;
        return v;
      }
      case 'list': {
        const vals = node.items.map((e) => fresh(this.eval(e)));
        const constant = node.items.every((e) => e.k === 'lit');
        return list(vals, startCapacity(vals.length, constant ? 'literal' : 'exact'));
      }
      case 'tuple': return tuple(node.items.map((e) => this.eval(e)));
      case 'neg': {
        const a = this.eval(node.a);
        if (!isNumber(a)) throw pyError('TypeError', `bad operand type for unary ${node.op}: '${typeName(a)}'`);
        const v = node.op === '-' ? -num(a) : num(a);
        return a.t === 'float' ? float(v) : int(v);
      }
      case 'not': return bool(!truthy(this.eval(node.a)));
      case 'and': { const a = this.eval(node.a); return truthy(a) ? this.eval(node.b) : a; }
      case 'or': { const a = this.eval(node.a); return truthy(a) ? a : this.eval(node.b); }
      case 'bin': return this.binary(node.op, this.eval(node.a), this.eval(node.b), node.a, node.b);
      case 'cmp': return this.cmp(node);
      case 'sub': return this.subscript(node);
      case 'mcall': return this.methodCall(node);
      case 'call': return this.call(node);
      case 'attr': {
        const obj = this.eval(node.obj);
        if (obj.t === 'list' && LIST_METHODS.includes(node.name)) return { t: 'builtin', id: `<built-in method ${node.name} of list object>` };
        throw pyError('AttributeError', `'${typeName(obj)}' object has no attribute '${node.name}'`);
      }
      default: throw new Unsupported(node.k);
    }
  }

  binary(op, a, b, nodeA) {
    if (op === '+' && a.t === 'list') {
      if (b.t !== 'list') throw pyError('TypeError', `can only concatenate list (not "${typeName(b)}") to list`);
      return this.listOp(a, nodeA, 'concat', { other: b });
    }
    if (isNumber(a) && isNumber(b)) return arithmetic(op, a, b);
    if (op === '+' && a.t === 'str') {
      if (b.t !== 'str') throw pyError('TypeError', `can only concatenate str (not "${typeName(b)}") to str`);
      return str(a.v + b.v);
    }
    if (op === '+' && a.t === 'tuple' && b.t === 'tuple') return tuple([...a.v, ...b.v]);
    if (op === '*' && (isInt(a) || isInt(b)) && [a, b].some((x) => x.t === 'list' || x.t === 'str' || x.t === 'tuple')) {
      const [seq, times] = isInt(a) ? [b, num(a)] : [a, num(b)];
      if (seq.t === 'str') return str(seq.v.repeat(Math.max(0, times)));
      const out = [];
      for (let k = 0; k < times; k++) out.push(...seq.v);
      return seq.t === 'list' ? list(out, startCapacity(out.length, 'exact')) : tuple(out);
    }
    if (op === '*' && [a, b].some((x) => x.t === 'list' || x.t === 'str' || x.t === 'tuple')) {
      const other = [a, b].find((x) => !(x.t === 'list' || x.t === 'str' || x.t === 'tuple')) || b;
      throw pyError('TypeError', `can't multiply sequence by non-int of type '${typeName(other)}'`);
    }
    throw pyError('TypeError', `unsupported operand type(s) for ${op}: '${typeName(a)}' and '${typeName(b)}'`);
  }

  cmp(node) {
    let left = this.eval(node.first);
    for (let k = 0; k < node.ops.length; k++) {
      const op = node.ops[k];
      const rightNode = node.rest[k];
      const right = this.eval(rightNode);
      let ok;
      if (op === '==') ok = eq(left, right);
      else if (op === '!=') ok = !eq(left, right);
      else if (op === 'is') ok = left === right || (left.t === 'none' && right.t === 'none') || (left.t === 'bool' && right.t === 'bool' && left.v === right.v);
      else if (op === 'is not') ok = !(left === right || (left.t === 'none' && right.t === 'none') || (left.t === 'bool' && right.t === 'bool' && left.v === right.v));
      else if (op === 'in' || op === 'not in') {
        ok = truthy(this.contains(right, left, rightNode));
        if (op === 'not in') ok = !ok;
      } else ok = compare(op, left, right);
      if (!ok) return bool(false);
      left = right;
    }
    return bool(true);
  }

  contains(container, x, node) {
    if (container.t === 'list') return this.listOp(container, node, 'contains', { value: x });
    if (container.t === 'str') {
      if (x.t !== 'str') throw pyError('TypeError', `'in <string>' requires string as left operand, not ${typeName(x)}`);
      return bool(container.v.includes(x.v));
    }
    if (container.t === 'tuple' || container.t === 'range') return bool(items(container).some((y) => eq(y, x)));
    throw pyError('TypeError', `argument of type '${typeName(container)}' is not iterable`);
  }

  subscript(node) {
    const obj = this.eval(node.obj);
    if (node.key.k === 'slice') {
      const part = (e) => (e ? this.eval(e) : null);
      const lo = part(node.key.lo), hi = part(node.key.hi), step = part(node.key.step);
      if (obj.t === 'list') return this.listOp(obj, node.obj, 'slice', { lo, hi, step });
      if (obj.t === 'str' || obj.t === 'tuple') {
        const seq = items(obj);
        const tmp = list(seq);
        const r = callOp(tmp, 'slice', { lo, hi, step });
        if (r.error) throw r.error;
        return obj.t === 'str' ? str(r.value.v.map((c) => c.v).join('')) : tuple(r.value.v);
      }
      throw pyError('TypeError', `'${typeName(obj)}' object is not subscriptable`);
    }
    const key = this.eval(node.key.e);
    if (obj.t === 'list') return this.listOp(obj, node.obj, 'getitem', { key });
    if (obj.t === 'str' || obj.t === 'tuple') {
      const what = obj.t === 'str' ? 'string' : 'tuple';
      if (!isInt(key)) throw pyError('TypeError', `${what} indices must be integers${obj.t === 'tuple' ? ' or slices' : ''}, not ${typeName(key)}`);
      const seq = items(obj);
      let i = num(key);
      if (i < 0) i += seq.length;
      if (i < 0 || i >= seq.length) throw pyError('IndexError', `${what} index out of range`);
      return seq[i];
    }
    if (obj.t === 'range') throw new Unsupported('Indexing a range is not simulated yet.');
    if (obj.t === 'builtin') throw pyError('TypeError', `'builtin_function_or_method' object is not subscriptable`);
    throw pyError('TypeError', `'${typeName(obj)}' object is not subscriptable`);
  }

  methodCall(node) {
    const obj = this.eval(node.obj);
    const args = node.args.map((e) => fresh(this.eval(e)));
    const kw = Object.fromEntries(Object.entries(node.kw).map(([k, e]) => [k, this.eval(e)]));
    if (obj.t === 'list') {
      if (!LIST_METHODS.includes(node.name)) throw pyError('AttributeError', `'list' object has no attribute '${node.name}'`);
      return this.listCall(obj, node.obj, node.name, args, kw, null);
    }
    if (obj.t === 'str' && STR_METHODS.has(node.name)) throw new Unsupported(`str.${node.name}() is not simulated yet. Run it in real Python.`);
    if (obj.t === 'tuple' && (node.name === 'count' || node.name === 'index')) throw new Unsupported(`tuple.${node.name}() is not simulated yet.`);
    if (obj.t === 'builtin') throw pyError('AttributeError', `'builtin_function_or_method' object has no attribute '${node.name}'`);
    throw pyError('AttributeError', `'${typeName(obj)}' object has no attribute '${node.name}'`);
  }

  call(node) {
    const fn = node.fn.k === 'name' ? this.name(node.fn.id) : this.eval(node.fn);
    if (fn.t !== 'builtin') throw pyError('TypeError', `'${typeName(fn)}' object is not callable`);
    const args = node.args.map((e) => this.eval(e));
    const kw = Object.fromEntries(Object.entries(node.kw).map(([k, e]) => [k, this.eval(e)]));
    const id = fn.id;
    const one = (name) => {
      if (args.length !== 1) throw pyError('TypeError', `${name}() takes exactly one argument (${args.length} given)`);
      return args[0];
    };
    switch (id) {
      case 'print': {
        const sep = kw.sep ? display(kw.sep) : ' ';
        const end = kw.end ? display(kw.end) : '\n';
        this.write(args.map(display).join(sep) + end);
        return NONE;
      }
      case 'len': {
        const x = one('len');
        if (x.t === 'list') return this.listOp(x, node.args[0], 'len', { args });
        if (x.t === 'str') return int([...x.v].length);
        if (x.t === 'tuple') return int(x.v.length);
        if (x.t === 'range') return int(rangeLength(x));
        throw pyError('TypeError', `object of type '${typeName(x)}' has no len()`);
      }
      case 'sorted': {
        if (args.length !== 1) throw pyError('TypeError', `sorted expected 1 argument, got ${args.length}`);
        const x = args[0];
        if (x.t === 'list') return this.listOp(x, node.args[0], 'sorted', { kw });
        const copy = list(items(x), startCapacity(items(x).length, 'grown'));
        const r = callMethod(copy, 'sort', [], kw);
        if (r.error) throw r.error;
        return copy;
      }
      case 'list': {
        if (args.length > 1) throw pyError('TypeError', `list expected at most 1 argument, got ${args.length}`);
        if (!args.length) return list([], 0);
        const vals = items(args[0]);
        return list(vals, startCapacity(vals.length, 'grown'));
      }
      case 'range': {
        if (!args.length || args.length > 3) throw pyError('TypeError', `range expected at least 1 argument, got ${args.length}`);
        args.forEach((a) => { if (!isInt(a)) throw pyError('TypeError', `'${typeName(a)}' object cannot be interpreted as an integer`); });
        const [start, stop, step] = args.length === 1 ? [0, num(args[0]), 1] : [num(args[0]), num(args[1]), args[2] ? num(args[2]) : 1];
        if (step === 0) throw pyError('ValueError', 'range() arg 3 must not be zero');
        return { t: 'range', start, stop, step };
      }
      case 'min':
      case 'max': {
        const vals = args.length === 1 ? items(args[0]) : args;
        if (!vals.length) throw pyError('ValueError', `${id}() iterable argument is empty`);
        let best = vals[0];
        for (const v of vals.slice(1)) if (id === 'min' ? compare('<', v, best) : compare('>', v, best)) best = v;
        return best;
      }
      case 'sum': {
        if (!args.length || args.length > 2) throw pyError('TypeError', `sum() takes at least 1 positional argument (${args.length} given)`);
        // CPython's sum: exact ints first, then floats with compensated (Neumaier) addition,
        // then plain + for anything else. That is why sum([0.1] * 10) prints 1.0.
        const vals = items(args[0]);
        let total = args[1] || int(0);
        let i = 0;
        if (total.t === 'int') {
          let acc = total.v;
          while (i < vals.length && vals[i].t === 'int') acc += vals[i++].v;
          total = int(acc);
          if (i < vals.length) total = this.binary('+', total, vals[i++]);
        }
        if (total.t === 'float') {
          let hi = total.v, lo = 0;
          while (i < vals.length && (vals[i].t === 'float' || isInt(vals[i]))) {
            const x = num(vals[i++]);   // Python 3.14 compensates ints here too; 3.13 added them plainly
            const t = hi + x;
            lo += Math.abs(hi) >= Math.abs(x) ? (hi - t) + x : (x - t) + hi;
            hi = t;
          }
          total = float(lo && Number.isFinite(lo) ? hi + lo : hi);
        }
        while (i < vals.length) total = this.binary('+', total, vals[i++]);
        return total;
      }
      default:
        throw new Unsupported(`${id}() is not simulated yet. Run this in real Python.`);
    }
  }
}

function arithmetic(op, a, b) {
  const x = num(a), y = num(b);
  const isFloat = a.t === 'float' || b.t === 'float';
  const make = (v) => (isFloat ? float(v) : int(v));
  switch (op) {
    case '+': return make(x + y);
    case '-': return make(x - y);
    case '*': return make(x * y);
    case '/':
      if (y === 0) throw pyError('ZeroDivisionError', 'division by zero');
      return float(x / y);
    case '//':
      if (y === 0) throw pyError('ZeroDivisionError', isFloat ? 'float floor division by zero' : 'integer division or modulo by zero');
      return make(Math.floor(x / y));
    case '%':
      if (y === 0) throw pyError('ZeroDivisionError', isFloat ? 'float modulo by zero' : 'integer modulo by zero');
      return make(((x % y) + y) % y);
    case '**':
      if (!isFloat && y < 0) return float(x ** y);
      return make(x ** y);
    default: throw new Unsupported(op);
  }
}

const exprText = (node) => (node.k === 'name' ? node.id : '…');

// What a list looks like at one moment: its items (the same objects, so the page can tell
// which box is which) and its capacity.
export function snapshot(lst) {
  return { items: lst.v.slice(), cap: lst.cap, text: repr(lst) };
}

// A Python literal typed into a box: 5, 'a', [1, 2], None. Returns null when it isn't one.
export function parseLiteral(text) {
  const source = String(text).trim();
  if (!source) return null;
  try {
    const tokens = tokenize(source);
    if (tokens.some((t) => t.k === 'name' && !['True', 'False', 'None'].includes(t.v))) return null;
    const p = new Parser(tokens);
    const node = p.expr();
    if (!p.done()) return null;
    return new Interp().eval(node);
  } catch {
    return null;
  }
}

// Run code from scratch and return what happened. Used by cards and practice.
export function simulate(source, { env, repl = false } = {}) {
  const interp = new Interp({ env: env || new Map(), repl });
  const r = interp.run(source);
  return {
    output: r.output,
    error: r.error,
    env: r.env,
    events: r.events,
    unsupported: r.error instanceof Unsupported,
  };
}

export const errorText = (error) => (error instanceof PyError ? error.toString() : error ? String(error.message || error) : '');
export { PyError, Unsupported };
