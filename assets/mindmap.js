// The mind map page: a scratch space for connecting ideas. Saved in the visitor's own browser.
// Inspired by drichard/mindmaps, written from scratch for pyterms.

const STORE = 'pyterms.mindmap';
const GAP_X = 170, GAP_Y = 56;
const SHAPES = [
  ['round', 'Rounded box', '▢'], ['rect', 'Rectangle', '□'], ['circle', 'Circle', '◯'],
  ['diamond', 'Diamond', '◇'], ['star', 'Star', '☆'],
];
const POLY = {
  diamond: '50,1 99,50 50,99 1,50',
  star: '50,2 61,37 98,37 68,59 79,96 50,74 21,96 32,59 2,37 39,37',
};

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fresh = () => ({ root: 'n0', nodes: { n0: { text: 'Python', x: 0, y: 0, parent: null } } });

const state = {
  map: null,
  selected: 'n0',     // the idea keys and notes act on
  sel: new Set(['n0']),
  editing: null,
  pan: null,
  zoom: 1,
  undo: [],
  redo: [],
  notesOpen: false,
  space: false,       // Space held: dragging pans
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
    Object.values(map.nodes).every((n) => n && typeof n.text === 'string' && isFinite(n.x) && isFinite(n.y));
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
  for (const id of [...state.sel]) if (!nodes()[id]) state.sel.delete(id);
  if (!nodes()[state.selected]) state.selected = null;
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
function newId() {
  let n = 0;
  for (const k of Object.keys(nodes())) n = Math.max(n, parseInt(k.slice(1), 10) || 0);
  return 'n' + (n + 1);
}
const focusId = () => (state.selected && nodes()[state.selected] ? state.selected : state.map.root);

function addChild(parentId) {
  const all = nodes(), p = all[parentId], kids = children(parentId), root = all[state.map.root];
  let side;
  if (parentId === state.map.root) {
    const right = kids.filter((k) => all[k].x >= p.x).length;
    side = right <= kids.length - right ? 1 : -1;
  } else side = p.x >= root.x ? 1 : -1;
  const same = kids.filter((k) => Math.sign(all[k].x - p.x || 1) === side);
  const y = same.length ? Math.max(...same.map((k) => all[k].y)) + GAP_Y : p.y;
  add({ text: '', x: p.x + side * GAP_X, y, parent: parentId });
}
function addSibling(id) {
  const all = nodes();
  if (id === state.map.root) return addChild(id);
  const n = all[id], p = all[n.parent];
  const same = children(n.parent).filter((k) => Math.sign(all[k].x - p.x) === Math.sign(n.x - p.x));
  add({ text: '', x: n.x, y: Math.max(...same.map((k) => all[k].y)) + GAP_Y, parent: n.parent });
}
function add(node) {
  remember();
  const id = newId();
  nodes()[id] = node;
  setSel([id]);
  save();
  draw();
  edit(id, '');
}
function removeSelected() {
  const ids = [...state.sel].filter((id) => id !== state.map.root && nodes()[id]);
  if (!ids.length) return;
  remember();
  const parent = nodes()[ids[0]].parent;
  for (const id of ids) if (nodes()[id]) for (const k of descendants(id)) delete nodes()[k];
  setSel(nodes()[parent] ? [parent] : []);
  save();
  draw();
}
function setShape(shape) {
  const ids = [...state.sel].filter((id) => nodes()[id]);
  if (!ids.length) return;
  remember();
  for (const id of ids) {
    if (shape === 'round') delete nodes()[id].shape;
    else nodes()[id].shape = shape;
  }
  save();
  draw();
}

// ---------- selection ----------

function setSel(ids) {
  state.sel = new Set(ids);
  state.selected = ids.length ? ids[ids.length - 1] : null;
}
function showSel() {
  for (const el of state.view.world.querySelectorAll('.mm-node')) el.classList.toggle('selected', state.sel.has(el.dataset.id));
  const shape = state.selected && nodes()[state.selected] ? nodes()[state.selected].shape || 'round' : null;
  for (const b of state.view.shapeBtns) b.setAttribute('aria-pressed', String(b.dataset.shape === shape));
  state.view.delBtn.disabled = ![...state.sel].some((id) => id !== state.map.root);
  showNote();
}

// ---------- view ----------

function applyView() {
  const v = state.view;
  v.world.style.transform = `translate(${state.pan.x}px, ${state.pan.y}px) scale(${state.zoom})`;
  v.zoomLabel.textContent = Math.round(state.zoom * 100) + '%';
}
function fit() {
  const rect = state.view.canvas.getBoundingClientRect();
  const all = Object.values(nodes());
  const xs = all.map((n) => n.x), ys = all.map((n) => n.y);
  const w = Math.max(...xs) - Math.min(...xs) + 280, h = Math.max(...ys) - Math.min(...ys) + 160;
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
function toWorld(ev) {
  const r = state.view.canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left - state.pan.x) / state.zoom, y: (ev.clientY - r.top - state.pan.y) / state.zoom };
}

// ---------- drawing ----------

function draw() {
  const v = state.view;
  if (!v) return;
  const all = nodes(), root = state.map.root;
  let paths = '', boxes = '';
  for (const [id, n] of Object.entries(all)) {
    if (n.parent && all[n.parent]) {
      const p = all[n.parent], mx = (p.x + n.x) / 2;
      paths += `<path d="M${p.x} ${p.y} C${mx} ${p.y} ${mx} ${n.y} ${n.x} ${n.y}"/>`;
    }
    const shape = n.shape || 'round';
    const href = n.text.trim() && state.termHref(n.text.trim());
    boxes += `<div class="mm-node shape-${shape}${id === root ? ' root' : ''}" data-id="${id}" style="left:${n.x}px;top:${n.y}px">${
      POLY[shape] ? `<svg class="mm-shape" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="${POLY[shape]}"/></svg>` : ''
    }<span class="mm-text">${esc(n.text) || '&nbsp;'}</span>${
      n.note && n.note.trim() ? '<span class="mm-has-note" title="Has a note" aria-label="Has a note">✎</span>' : ''}${
      href ? `<a class="mm-term" href="${esc(href)}" title="Open the term" aria-label="Open the term ${esc(n.text)}">↗</a>` : ''
    }<span class="mm-dot${n.x < all[root].x ? ' left' : ''}" data-dot="${id}" title="Click to add an idea, or drag to place it. Drop on another idea to link it here."></span></div>`;
  }
  v.world.innerHTML = `<svg class="mm-lines" aria-hidden="true">${paths}</svg>${boxes}`;
  v.undoBtn.disabled = !state.undo.length;
  v.redoBtn.disabled = !state.redo.length;
  showSel();
}

// ---------- notes ----------

function showNote() {
  const v = state.view;
  v.body.classList.toggle('notes-open', state.notesOpen);
  v.notesBtn.setAttribute('aria-pressed', String(state.notesOpen));
  if (!state.notesOpen) return;
  const one = state.sel.size === 1 && nodes()[state.selected] ? nodes()[state.selected] : null;
  v.noteFor.textContent = one ? (one.text || 'Untitled idea') : state.sel.size > 1 ? 'Several ideas selected' : 'Nothing selected';
  v.note.disabled = !one;
  v.note.placeholder = one ? 'Write a note for this idea…' : 'Select one idea to write its note.';
  if (document.activeElement !== v.note || v.note.dataset.id !== state.selected) {
    v.note.value = one ? one.note || '' : '';
    v.note.dataset.id = one ? state.selected : '';
    v.note.dataset.touched = '';
  }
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
  getSelection().removeAllRanges();
  getSelection().addRange(range);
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

function move(dir) {
  const all = nodes(), from = focusId(), at = all[from];
  let best = null, score = Infinity;
  for (const [id, n] of Object.entries(all)) {
    if (id === from) continue;
    const dx = n.x - at.x, dy = n.y - at.y;
    const along = { ArrowRight: dx, ArrowLeft: -dx, ArrowDown: dy, ArrowUp: -dy }[dir];
    const across = dir === 'ArrowRight' || dir === 'ArrowLeft' ? Math.abs(dy) : Math.abs(dx);
    if (along <= 0) continue;
    if (along + across * 2 < score) { score = along + across * 2; best = id; }
  }
  if (best) { setSel([best]); showSel(); }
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
  if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); setSel(Object.keys(nodes())); showSel(); return; }
  if (e.key === ' ') { e.preventDefault(); state.space = true; state.view.canvas.classList.add('panning'); return; }
  if (mod || e.altKey) return;
  if (e.key === 'Escape') { setSel([]); showSel(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSelected(); return; }
  if (e.key.startsWith('Arrow')) { e.preventDefault(); move(e.key); return; }
  const id = focusId();
  if (e.key === 'Tab') { e.preventDefault(); addChild(id); }
  else if (e.key === 'Enter') { e.preventDefault(); addSibling(id); }
  else if (e.key === 'F2') { e.preventDefault(); setSel([id]); showSel(); edit(id); }
  else if (e.key.length === 1 && state.selected) { e.preventDefault(); setSel([id]); showSel(); edit(id, e.key); }
}
function onKeyUp(e) {
  if (e.key === ' ') { state.space = false; state.view.canvas.classList.remove('panning'); }
}

function onPointerDown(e) {
  if (e.target.closest('.mm-term')) return;
  const v = state.view, nodeEl = e.target.closest('.mm-node');
  if (state.editing && nodeEl && nodeEl.dataset.id === state.editing) return;
  if (e.button === 0 && e.target.dataset.dot) return dotDrag(e, e.target.dataset.dot);
  if (state.editing) commit();
  v.canvas.focus({ preventScroll: true });
  const start = { x: e.clientX, y: e.clientY }, all = nodes();
  const id = nodeEl && e.button === 0 && !state.space ? nodeEl.dataset.id : null;
  const panning = e.button === 1 || e.button === 2 || state.space;
  if (!id && !panning && e.button !== 0) return;
  e.preventDefault();

  // Pressing an idea: shift toggles it; otherwise it becomes the selection unless it's already in it.
  if (id) {
    if (e.shiftKey) {
      const ids = [...state.sel];
      setSel(state.sel.has(id) ? ids.filter((k) => k !== id) : [...ids, id]);
      showSel();
    } else if (!state.sel.has(id)) { setSel([id]); showSel(); }
    else { state.selected = id; showSel(); }
  }
  const moving = id && state.sel.has(id)
    ? [...new Set([...state.sel].flatMap((k) => descendants(k)))].map((k) => [k, all[k].x, all[k].y]) : null;
  const pan0 = { ...state.pan };
  let moved = false, snapshot = null, box = null;
  const onMove = (ev) => {
    const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    if (!moved && moving) snapshot = JSON.stringify(state.map);
    moved = true;
    if (moving) {
      for (const [k, x, y] of moving) { all[k].x = x + dx / state.zoom; all[k].y = y + dy / state.zoom; }
      draw();
    } else if (panning) {
      state.pan = { x: pan0.x + dx, y: pan0.y + dy };
      applyView();
    } else {
      const r = v.canvas.getBoundingClientRect();
      if (!box) { box = document.createElement('div'); box.className = 'mm-box'; v.canvas.appendChild(box); }
      const x1 = Math.min(start.x, ev.clientX) - r.left, y1 = Math.min(start.y, ev.clientY) - r.top;
      Object.assign(box.style, { left: x1 + 'px', top: y1 + 'px', width: Math.abs(dx) + 'px', height: Math.abs(dy) + 'px' });
      const a = toWorld({ clientX: Math.min(start.x, ev.clientX), clientY: Math.min(start.y, ev.clientY) });
      const b = toWorld({ clientX: Math.max(start.x, ev.clientX), clientY: Math.max(start.y, ev.clientY) });
      const inside = Object.keys(all).filter((k) => all[k].x >= a.x && all[k].x <= b.x && all[k].y >= a.y && all[k].y <= b.y);
      setSel(e.shiftKey ? [...new Set([...e._before, ...inside])] : inside);
      showSel();
    }
  };
  e._before = [...state.sel];
  const onUp = () => {
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    v.canvas.classList.remove('grabbing');
    box?.remove();
    if (snapshot) { state.undo.push(snapshot); state.redo = []; save(); v.undoBtn.disabled = false; }
    if (!moved && !id && !panning && !e.shiftKey) { setSel([]); showSel(); }
  };
  if (panning) v.canvas.classList.add('grabbing');
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
}

// Dragging a node's dot: drop on empty space for a new idea there, drop on another idea to
// move it under this one, or just click for a new child.
function dotDrag(e, id) {
  e.preventDefault();
  e.stopPropagation();
  if (state.editing) commit();
  const v = state.view, all = nodes(), from = all[id], start = { x: e.clientX, y: e.clientY };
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
      v.world.querySelector('.mm-lines').appendChild(line);
    }
    const p = toWorld(ev), mx = (from.x + p.x) / 2;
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
      setSel([t]);
      save();
      draw();
    } else {
      const p = toWorld(ev);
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
    setSel([map.root]);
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
  for (const id of [...state.sel]) if (!nodes()[id]) state.sel.delete(id);
  state.editing = null;

  main.innerHTML = `<section class="mm">
    <div class="mm-head">
      <h1>Mind map</h1>
      <div class="mm-tools">
        <button type="button" data-mm="child" title="Add a child (Tab)">+ Child</button>
        <button type="button" data-mm="sibling" title="Add a sibling (Enter)">+ Sibling</button>
        <button type="button" data-mm="delete" title="Delete the selected ideas (Delete)">Delete</button>
        <span class="mm-sep"></span>
        <span class="mm-shapes" role="group" aria-label="Shape">${SHAPES.map(([key, label, icon]) =>
          `<button type="button" class="mm-shape-btn" data-shape="${key}" title="${label}" aria-label="${label}" aria-pressed="false">${icon}</button>`).join('')}</span>
        <span class="mm-sep"></span>
        <button type="button" data-mm="notes" aria-pressed="false">Notes</button>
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
    <div class="mm-body">
      <div class="mm-canvas" tabindex="0" aria-label="Mind map. Tab adds a child, Enter a sibling, arrow keys move between ideas.">
        <div class="mm-world"></div>
      </div>
      <aside class="mm-notes" aria-label="Notes">
        <p class="mm-notes-for"></p>
        <textarea class="mm-note" spellcheck="true"></textarea>
      </aside>
    </div>
    <p class="mm-hint">Drag across empty space to select · Shift-click adds to the selection · Tab child · Enter sibling · type or double-click to edit · Delete removes · hold Space and drag, or scroll, to pan · pinch or Ctrl + scroll to zoom. Saved in this browser.</p>
  </section>`;

  const find = (s) => main.querySelector(s);
  const v = (state.view = {
    body: find('.mm-body'), canvas: find('.mm-canvas'), world: find('.mm-world'), zoomLabel: find('.mm-zoom'),
    undoBtn: find('[data-mm="undo"]'), redoBtn: find('[data-mm="redo"]'), delBtn: find('[data-mm="delete"]'),
    notesBtn: find('[data-mm="notes"]'), shapeBtns: [...main.querySelectorAll('.mm-shape-btn')],
    note: find('.mm-note'), noteFor: find('.mm-notes-for'), file: find('input[type="file"]'),
  });

  v.canvas.addEventListener('keydown', onKey);
  v.canvas.addEventListener('keyup', onKeyUp);
  v.canvas.addEventListener('blur', () => { state.space = false; v.canvas.classList.remove('panning'); });
  v.canvas.addEventListener('pointerdown', onPointerDown);
  v.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  v.canvas.addEventListener('wheel', onWheel, { passive: false });
  v.canvas.addEventListener('dblclick', (e) => {
    const el = e.target.closest('.mm-node');
    if (el && !e.target.dataset.dot) { setSel([el.dataset.id]); showSel(); edit(el.dataset.id); }
  });
  v.world.addEventListener('focusout', (e) => { if (state.editing && e.target.classList.contains('mm-text')) commit(); });
  v.note.addEventListener('input', () => {
    const node = nodes()[v.note.dataset.id];
    if (!node) return;
    if (!v.note.dataset.touched) { remember(); v.note.dataset.touched = '1'; v.undoBtn.disabled = false; }
    node.note = v.note.value;
    if (!node.note) delete node.note;
    save();
  });
  v.note.addEventListener('blur', () => { v.note.dataset.touched = ''; draw(); });
  v.file.addEventListener('change', () => { if (v.file.files[0]) upload(v.file.files[0]); v.file.value = ''; });
  find('.mm-tools').addEventListener('click', (e) => {
    const shapeBtn = e.target.closest('[data-shape]');
    if (shapeBtn) return setShape(shapeBtn.dataset.shape);
    const b = e.target.closest('[data-mm]');
    if (!b) return;
    const r = v.canvas.getBoundingClientRect();
    ({
      child: () => addChild(focusId()),
      sibling: () => addSibling(focusId()),
      delete: removeSelected,
      notes: () => { state.notesOpen = !state.notesOpen; showNote(); if (state.notesOpen && !v.note.disabled) v.note.focus(); },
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
        setSel(['n0']);
        save(); draw(); fit();
      },
    })[b.dataset.mm]();
  });

  draw();
  if (state.pan) applyView(); else fit();
  v.canvas.focus({ preventScroll: true });
}
