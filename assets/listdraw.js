// Draws lists as rows of boxes: the playground, the step player, cards and practice all use it.
// A row is { label, slots, len, hi: { index: 'new' | 'cmp' | 'found' | 'move' | 'stale' | 'done' }, ptr: { name: index } }.

import { repr } from './pyvalue.js?v=52c361b6';

const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Every item object gets a key that stays the same while it moves, so the page can animate it.
const keys = new WeakMap();
let nextKey = 1;
export function keyOf(value) {
  if (!value || typeof value !== 'object') return 'x';
  if (!keys.has(value)) keys.set(value, 'k' + nextKey++);
  return keys.get(value);
}

export function rowFromList(lst, label = 'nums') {
  return { label, slots: lst.v.slice(), len: lst.v.length, hi: {}, ptr: {}, cap: lst.cap };
}

// opts: cap (draw the spare slots too), neg (negative positions under the boxes), label (show the name)
export function rowHtml(row, { cap = false, neg = false, label = true, keyed = false } = {}) {
  const slots = row.slots || [];
  const width = cap ? Math.max(slots.length, row.len) : row.len;
  const pointers = {};
  for (const [name, at] of Object.entries(row.ptr || {})) (pointers[at] = pointers[at] || []).push(name);
  const maxPtr = Math.max(-1, ...Object.keys(pointers).map(Number));
  const columns = Math.max(width, maxPtr + 1);
  const used = new Map();
  const cells = [];
  for (let i = 0; i < columns; i++) {
    const inUse = i < row.len;
    const exists = i < width;
    const v = slots[i];
    const mark = row.hi && row.hi[i];
    const shown = v && (inUse || mark === 'stale');
    let key = v ? keyOf(v) : `empty${i}`;
    if (used.has(key)) {
      used.set(key, used.get(key) + 1);
      key = `${key}-${used.get(key)}`;
    } else used.set(key, 0);
    const text = shown ? repr(v) : '';
    const cls = ['cell', exists ? '' : 'phantom', !inUse && exists ? 'spare' : '', mark ? `is-${mark}` : '', text.length > 6 ? 'wide' : ''].filter(Boolean).join(' ');
    cells.push(`<div class="col">
      <span class="ix">${inUse ? i : exists && cap ? '·' : ''}</span>
      <span class="${cls}"${keyed && shown && mark !== 'stale' ? ` data-key="${key}"` : ''}${text ? ` title="${esc(text)}"` : ''}>${esc(text)}</span>
      ${neg ? `<span class="ix neg">${inUse ? i - row.len : ''}</span>` : ''}
      ${pointers[i] ? `<span class="ptr">${pointers[i].map(esc).join(' ')}</span>` : ''}
    </div>`);
  }
  const empty = columns === 0 ? '<div class="col"><span class="ix"></span><span class="cell empty-list">empty</span></div>' : '';
  return `<div class="lrow">${label ? `<span class="lname">${esc(row.label || '')}</span>` : ''}<div class="cells">${cells.join('') || empty}</div></div>`;
}

export function holdHtml(hold) {
  if (!hold) return '';
  return `<div class="hold"><span class="lname">${esc(hold.label)}</span><span class="cell is-found">${esc(repr(hold.value))}</span></div>`;
}

export function rowsHtml(rows, opts = {}) {
  return rows.map((row, i) => rowHtml(row, { ...opts, neg: opts.neg && i === 0, cap: opts.cap && i === 0 })).join('');
}

// Animate boxes from where they were to where they are now. Boxes that are new drop in;
// boxes that left fade out where they were.
export function captureBoxes(root) {
  const out = new Map();
  if (!root) return out;
  root.querySelectorAll('[data-key]').forEach((el) => {
    const box = el.getBoundingClientRect();
    out.set(el.dataset.key, { box, text: el.textContent, className: el.className });
  });
  return out;
}

export function animateBoxes(root, before) {
  if (!root || !before || !before.size) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const seen = new Set();
  const origin = root.getBoundingClientRect();
  root.querySelectorAll('[data-key]').forEach((el) => {
    const key = el.dataset.key;
    seen.add(key);
    const now = el.getBoundingClientRect();
    const was = before.get(key);
    if (was) {
      const dx = was.box.left - now.left, dy = was.box.top - now.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
      }
    } else {
      el.animate([{ opacity: 0, transform: 'translateY(-18px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'ease-out' });
    }
  });
  for (const [key, was] of before) {
    if (seen.has(key)) continue;
    const ghost = document.createElement('span');
    ghost.className = was.className + ' ghost';
    ghost.textContent = was.text;
    ghost.style.position = 'absolute';
    ghost.style.left = `${was.box.left - origin.left}px`;
    ghost.style.top = `${was.box.top - origin.top}px`;
    ghost.style.width = `${was.box.width}px`;
    ghost.style.height = `${was.box.height}px`;
    root.appendChild(ghost);
    ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(18px) scale(.9)' }], { duration: 380, easing: 'ease-in' })
      .finished.then(() => ghost.remove(), () => ghost.remove());
  }
}
