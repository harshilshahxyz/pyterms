// The mind map page: a scratch space for connecting ideas. Saved in the visitor's own browser.
// Inspired by drichard/mindmaps, written from scratch for pyterms.

const STORE = 'pyterms.mindmap';
const COLORS = ['#2563eb', '#d9480f', '#2f9e44', '#9c36b5', '#c2255c', '#0c8599', '#e67700'];
const GAP_X = 170, GAP_Y = 52;

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fresh = () => ({ root: 'n0', nodes: { n0: { text: 'Python', x: 0, y: 0, parent: null } } });

const state = {
  map: null,
  selected: 'n0',
  editing: null,
  pan: null,      // { x, y } screen offset of world (0, 0); null until first fit
  zoom: 1,
  undo: [],
  redo: [],
  view: null,
  termHref: () => null,
};

// ---------- storage and history ----------

function load() {
  try {
    const map = JSON.parse(localStorage.getItem(STORE));
    if (valid(map)) return map;
  } catch {}
  return fresh();
}
function valid(map) {
  return map && typeof map === 'object' && map.nodes && map.nodes[map.root] &&
    Object.values(map.nodes).every((n) => typeof n.text === 'string' && isFinite(n.x) && isFinite(n.y));
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(state.map)); } catch {}
}
function remember() {
  state.undo.push(JSON.stringify(state.map));
  if (state.undo.length > 100) state.undo.shift();
  state.redo = [];
}
function step(from, to) {
  if (!from.length) return;
  to.push(JSON.stringify(state.map));
  state.map = JSON.parse(from.pop());
  if (!state.map.nodes[state.selected]) state.selected = state.map.root;
  save();
  draw();
}

// ---------- tree helpers ----------

const nodes = () => state.map.nodes;
const children = (id) => Object.keys(nodes()).filter((k) => nodes()[k].parent === id);
function descendants(id) {
  const out = [id];
  for (let i = 0; i < out.length; i++) out.push(...children(out[i]));
  return out;
}
function branch(id) {
  const all = nodes();
  let at = id;
  while (all[at].parent && all[at].parent !== state.map.root) at = all[at].parent;
  return at;
}
function colorOf(id) {
  if (id === state.map.root) return null;
  const top = branch(id);
  return COLORS[children(state.map.root).indexOf(top) % COLORS.length];
}
function newId() {
  let n = 0;
  for (const k of Object.keys(nodes())) n = Math.max(n, parseInt(k.slice(1), 10) || 0);
  return 'n' + (n + 1);
}

// A child goes on its parent's side of the root; the root's children alternate right and left.
function addChild(parentId) {
  const all = nodes(), p = all[parentId], kids = children(parentId);
  let side;
  if (parentId === state.map.root) {
    const right = kids.filter((k) => all[k].x >= p.x).length;
    side = right <= kids.length - right ? 1 : -1;
  } else side = p.x >= all[state.map.root].x ? 1 : -1;
  const same = kids.filter((k) => Math.sign(all[k].x - p.x || 1) === side);
  const y = same.length ? Math.max(...same.map((k) => all[k].y)) + GAP_Y : p.y;
  return add({ text: '', x: p.x + side * GAP_X, y, parent: parentId });
}
function addSibling(id) {
  const all = nodes();
  if (id === state.map.root) return addChild(id);
  const n = all[id];
  const below = children(n.parent).filter((k) => Math.sign(all[k].x - all[n.parent].x) === Math.sign(n.x - all[n.parent].x));
  const y = Math.max(...below.map((k) => all[k].y)) + GAP_Y;
  return add({ text: '', x: n.x, y, parent: n.parent });
}
function add(node) {
  remember();
  const id = newId();
  nodes()[id] = node;
  state.selected = id;
  save();
  draw();
  edit(id, '');
  return id;
}
function remove(id) {
  if (id === state.map.root) return;
  remember();
  const parent = nodes()[id].parent;
  for (const k of descendants(id)) delete nodes()[k];
  state.selected = parent;
  save();
  draw();
}

// ---------- view ----------

function applyView() {
  const v = state.view;
  v.world.style.transform = `translate(${state.pan.x}px, ${state.pan.y}px) scale(${state.zoom})`;
  v.zoomLabel.textContent = Math.round(state.zoom * 100) + '%';
}
function fit() {
  const v = state.view, rect = v.canvas.getBoundingClientRect();
  const all = Object.values(nodes());
  const xs = all.map((n) => n.x), ys = all.map((n) => n.y);
  const w = Math.max(...xs) - Math.min(...xs) + 260, h = Math.max(...ys) - Math.min(...ys) + 140;
  state.zoom = Math.min(1, rect.width / w, rect.height / h);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  state.pan = { x: rect.width / 2 - cx * state.zoom, y: rect.height / 2 - cy * state.zoom };
  applyView();
}
function zoomAt(factor, sx, sy) {
  const z = Math.min(2.5, Math.max(0.2, state.zoom * factor));
  state.pan.x = sx - (sx - state.pan.x) * (z / state.zoom);
  state.pan.y = sy - (sy - state.pan.y) * (z / state.zoom);
  state.zoom = z;
  applyView();
}

// ---------- drawing ----------

function draw() {
  const v = state.view;
  if (!v) return;
  const all = nodes(), root = state.map.root;
  let paths = '', boxes = '';
  for (const [id, n] of Object.entries(all)) {
    const color = colorOf(id);
    if (n.parent && all[n.parent]) {
      const p = all[n.parent], mx = (p.x + n.x) / 2;
      paths += `<path d="M${p.x} ${p.y} C${mx} ${p.y} ${mx} ${n.y} ${n.x} ${n.y}" stroke="${color}"/>`;
    }
    const href = n.text.trim() && state.termHref(n.text.trim());
    boxes += `<div class="mm-node${id === root ? ' root' : ''}${id === state.selected ? ' selected' : ''}" data-id="${id}"
      style="left:${n.x}px;top:${n.y}px;${color ? `--branch:${color}` : ''}"><span class="mm-text">${esc(n.text) || '&nbsp;'}</span>${
      href ? `<a class="mm-term" href="${esc(href)}" title="Open the term" aria-label="Open the term ${esc(n.text)}">↗</a>` : ''}<span class="mm-dot${
      n.x < all[root].x ? ' left' : ''}" data-dot="${id}" title="Click to add an idea, or drag to place it. Drop on another idea to link it here."></span></div>`;
  }
  v.world.innerHTML = `<svg class="mm-lines" aria-hidden="true">${paths}</svg>${boxes}`;
  v.undoBtn.disabled = !state.undo.length;
  v.redoBtn.disabled = !state.redo.length;
}

// Selecting only moves the highlight, so the clicked element survives for a double-click.
function select(id) {
  state.selected = id;
  for (const el of state.view.world.querySelectorAll('.mm-node')) el.classList.toggle('selected', el.dataset.id === id);
}

// ---------- editing text ----------

function edit(id, startText) {
  const box = state.view.world.querySelector(`[data-id="${id}"] .mm-text`);
  if (!box) return;
  state.editing = id;
  box.contentEditable = 'plaintext-only';
  if (box.contentEditable !== 'plaintext-only') box.contentEditable = 'true';
  box.textContent = startText ?? nodes()[id].text;
  box.focus();
  const range = document.createRange();
  range.selectNodeContents(box);
  if (startText !== undefined) range.collapse(false);
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}
function commit() {
  const id = state.editing;
  if (!id) return;
  state.editing = null;
  const box = state.view.world.querySelector(`[data-id="${id}"] .mm-text`);
  const text = box ? box.textContent.replace(/\s+/g, ' ').trim() : '';
  const node = nodes()[id];
  if (node && text !== node.text) {
    remember();
    node.text = text;
    save();
  }
  draw();
  state.view.canvas.focus({ preventScroll: true });
}

// Arrow keys: the nearest node in that direction.
function move(dir) {
  const all = nodes(), at = all[state.selected];
  let best = null, score = Infinity;
  for (const [id, n] of Object.entries(all)) {
    if (id === state.selected) continue;
    const dx = n.x - at.x, dy = n.y - at.y;
    const along = { ArrowRight: dx, ArrowLeft: -dx, ArrowDown: dy, ArrowUp: -dy }[dir];
    const across = dir === 'ArrowRight' || dir === 'ArrowLeft' ? Math.abs(dy) : Math.abs(dx);
    if (along <= 0) continue;
    const s = along + across * 2;
    if (s < score) { score = s; best = id; }
  }
  if (best) select(best);
}

// ---------- events ----------

function onKey(e) {
  if (state.editing) {
    if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); commit(); }
    else if (e.key === 'Tab') { e.preventDefault(); const id = state.editing; commit(); addChild(id); }
    return;
  }
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? step(state.redo, state.undo) : step(state.undo, state.redo); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); step(state.redo, state.undo); return; }
  if (mod || e.altKey) return;
  const id = state.selected;
  if (e.key === 'Tab') { e.preventDefault(); addChild(id); }
  else if (e.key === 'Enter') { e.preventDefault(); addSibling(id); }
  else if (e.key === 'F2') { e.preventDefault(); edit(id); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(id); }
  else if (e.key.startsWith('Arrow')) { e.preventDefault(); move(e.key); }
  else if (e.key.length === 1 && e.key !== ' ') { e.preventDefault(); edit(id, e.key); }
}

function onPointerDown(e) {
  if (e.button !== 0 || e.target.closest('.mm-term')) return;
  if (e.target.dataset.dot) return dotDrag(e, e.target.dataset.dot);
  const v = state.view, nodeEl = e.target.closest('.mm-node');
  if (state.editing && nodeEl && nodeEl.dataset.id === state.editing) return;
  if (state.editing) commit();
  v.canvas.focus({ preventScroll: true });
  const start = { x: e.clientX, y: e.clientY }, all = nodes();
  let moved = false, snapshot = null;
  const id = nodeEl && nodeEl.dataset.id;
  const group = id ? descendants(id).map((k) => [k, all[k].x, all[k].y]) : null;
  const pan0 = { ...state.pan };
  const onMove = (ev) => {
    const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    if (!moved && group) snapshot = JSON.stringify(state.map);
    moved = true;
    if (group) {
      for (const [k, x, y] of group) { all[k].x = x + dx / state.zoom; all[k].y = y + dy / state.zoom; }
      draw();
    } else {
      state.pan = { x: pan0.x + dx, y: pan0.y + dy };
      applyView();
    }
  };
  const onUp = () => {
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    v.canvas.classList.remove('grabbing');
    if (snapshot) {
      state.undo.push(snapshot);
      state.redo = [];
      save();
    }
    if (!moved && id) select(id);
  };
  if (!id) v.canvas.classList.add('grabbing');
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
}

// Dragging a node's dot: a line follows the pointer. Drop on empty space for a new idea there,
// drop on another idea to move it under this one, or just click for a new child.
function dotDrag(e, id) {
  e.preventDefault();
  e.stopPropagation();
  if (state.editing) commit();
  const v = state.view, all = nodes(), from = all[id];
  const start = { x: e.clientX, y: e.clientY };
  const world = (ev) => {
    const r = v.canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left - state.pan.x) / state.zoom, y: (ev.clientY - r.top - state.pan.y) / state.zoom };
  };
  const target = (ev) => {
    const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.mm-node');
    const to = el && el.dataset.id;
    return to && to !== id && to !== state.map.root && !descendants(to).includes(id) ? to : null;
  };
  let moved = false, line = null, hover = null;
  const onMove = (ev) => {
    if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 4) return;
    moved = true;
    if (!line) {
      line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('class', 'mm-preview');
      line.setAttribute('stroke', colorOf(id) || 'var(--ink)');
      v.world.querySelector('.mm-lines').appendChild(line);
    }
    const p = world(ev), mx = (from.x + p.x) / 2;
    line.setAttribute('d', `M${from.x} ${from.y} C${mx} ${from.y} ${mx} ${p.y} ${p.x} ${p.y}`);
    const t = target(ev);
    if (t !== hover) {
      v.world.querySelector('.mm-node.drop')?.classList.remove('drop');
      if (t) v.world.querySelector(`[data-id="${t}"]`).classList.add('drop');
      hover = t;
    }
  };
  const onUp = (ev) => {
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    line?.remove();
    if (!moved) return addChild(id);
    const t = target(ev);
    if (t) {
      remember();
      all[t].parent = id;
      state.selected = t;
      save();
      draw();
    } else {
      const p = world(ev);
      add({ text: '', x: p.x, y: p.y, parent: id });
    }
  };
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
}

function onWheel(e) {
  e.preventDefault();
  const rect = state.view.canvas.getBoundingClientRect();
  if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - rect.left, e.clientY - rect.top);
  else { state.pan.x -= e.deltaX; state.pan.y -= e.deltaY; applyView(); }
}

function download() {
  const blob = new Blob([JSON.stringify(state.map, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (nodes()[state.map.root].text || 'mindmap').replace(/[^\w-]+/g, '-').toLowerCase() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function upload(file) {
  try {
    const map = JSON.parse(await file.text());
    if (!valid(map)) throw new Error();
    remember();
    state.map = map;
    state.selected = map.root;
    save();
    draw();
    fit();
  } catch { alert('That file isn’t a pyterms mind map.'); }
}

// ---------- page ----------

export function renderMindMap(main, { termHref } = {}) {
  document.title = 'Mind map · pyterms';
  if (termHref) state.termHref = termHref;
  if (!state.map) state.map = load();
  if (!nodes()[state.selected]) state.selected = state.map.root;
  state.editing = null;

  main.innerHTML = `<section class="mm">
    <div class="mm-head">
      <h1>Mind map</h1>
      <div class="mm-tools">
        <button type="button" data-mm="child" title="Add a child (Tab)">+ Child</button>
        <button type="button" data-mm="sibling" title="Add a sibling (Enter)">+ Sibling</button>
        <button type="button" data-mm="undo" title="Undo (Cmd/Ctrl + Z)">Undo</button>
        <button type="button" data-mm="redo" title="Redo (Cmd/Ctrl + Shift + Z)">Redo</button>
        <span class="mm-sep"></span>
        <button type="button" data-mm="out" aria-label="Zoom out">−</button>
        <button type="button" data-mm="fit" class="mm-zoom" title="Fit the map on screen">100%</button>
        <button type="button" data-mm="in" aria-label="Zoom in">+</button>
        <span class="mm-sep"></span>
        <button type="button" data-mm="export">Export</button>
        <button type="button" data-mm="import">Import</button>
        <button type="button" data-mm="new">New map</button>
        <input type="file" accept=".json,application/json" hidden>
      </div>
    </div>
    <div class="mm-canvas" tabindex="0" aria-label="Mind map. Tab adds a child, Enter a sibling, arrow keys move between ideas.">
      <div class="mm-world"></div>
    </div>
    <p class="mm-hint">Tab child · Enter sibling · type or double-click to edit · Delete removes · drag to move · scroll to pan, pinch or Ctrl + scroll to zoom. Saved in this browser.</p>
  </section>`;

  const find = (s) => main.querySelector(s);
  const v = (state.view = {
    canvas: find('.mm-canvas'), world: find('.mm-world'), zoomLabel: find('.mm-zoom'),
    undoBtn: find('[data-mm="undo"]'), redoBtn: find('[data-mm="redo"]'), file: find('input[type="file"]'),
  });

  v.canvas.addEventListener('keydown', onKey);
  v.canvas.addEventListener('pointerdown', onPointerDown);
  v.canvas.addEventListener('wheel', onWheel, { passive: false });
  v.canvas.addEventListener('dblclick', (e) => {
    const el = e.target.closest('.mm-node');
    if (el) { state.selected = el.dataset.id; edit(el.dataset.id); }
  });
  v.world.addEventListener('focusout', (e) => { if (state.editing && e.target.classList.contains('mm-text')) commit(); });
  v.file.addEventListener('change', () => { if (v.file.files[0]) upload(v.file.files[0]); v.file.value = ''; });
  find('.mm-tools').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mm]');
    if (!b) return;
    const r = v.canvas.getBoundingClientRect();
    ({
      child: () => addChild(state.selected),
      sibling: () => addSibling(state.selected),
      undo: () => step(state.undo, state.redo),
      redo: () => step(state.redo, state.undo),
      in: () => zoomAt(1.2, r.width / 2, r.height / 2),
      out: () => zoomAt(1 / 1.2, r.width / 2, r.height / 2),
      fit,
      export: download,
      import: () => v.file.click(),
      new: () => {
        if (!confirm('Start a new map? Export first if you want to keep this one.')) return;
        remember();
        state.map = fresh();
        state.selected = 'n0';
        save(); draw(); fit();
      },
    })[b.dataset.mm]();
  });

  draw();
  if (state.pan) applyView(); else fit();
  v.canvas.focus({ preventScroll: true });
}
