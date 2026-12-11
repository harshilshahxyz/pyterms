// pyterms: the sidebar, the definition page and, when serve.py is running, editing.
// The published site is read-only: it finds no /api and never shows the edit controls.

// Every file under assets/ is loaded with the same ?v= stamp as this one. build.py changes
// the stamp whenever a file there changes, so a browser never mixes old and new files.
const VERSION = new URL(import.meta.url).search;
const [
  { termWeights, wordWeights, renderWordChart }, { renderPyEditor }, { renderMindMap },
  { highlightPython }, { OPS, opByKey, opHref }, { buildDeck, splitCards }, store, { renderReview, dueCount },
  { renderPractice, allPracticeStats }, { renderPlayIndex, renderListPage }, { playgroundFor, termExtrasHtml, mountTermExtras, renderOpPage, studyHtml, conceptsFor },
  { page, panel, list, meter, bar }, { todayLists, weakestConcepts, stageCounts, formatWait }, { ROADMAP, conceptOfTerm, conceptOfOp },
] = await Promise.all([
  import('./wordchart.js' + VERSION),
  import('./pyeditor.js' + VERSION),
  import('./mindmap.js' + VERSION),
  import('./pyhighlight.js' + VERSION),
  import('./listops.js' + VERSION),
  import('./cards.js' + VERSION),
  import('./store.js' + VERSION),
  import('./review.js' + VERSION),
  import('./practice.js' + VERSION),
  import('./playground.js' + VERSION),
  import('./termkit.js' + VERSION),
  import('./layout.js' + VERSION),
  import('./review.js' + VERSION),
  import('./cards.js' + VERSION),
]);

const $ = (selector, root = document) => root.querySelector(selector);
const main = $('#main');
const tree = $('#tree');
const filterInput = $('#filter');
const notice = $('#notice');
const CHART = '_wordchart';
const PYTHON = '_python';
const MINDMAP = '_mindmap';
const REVIEW = '_review';
const PRACTICE = '_practice';
const PLAY = '_play';
const FOLDER = '_folder';
const DICT = '_dictionary';

const state = {
  data: { folders: [], terms: [] },
  bySlug: new Map(),
  byAlias: new Map(),
  edit: false,       // true only when serve.py answers
  editing: null,     // slug open in the editor
  dirty: false,      // the editor has unsaved changes
  filter: '',
  collapsed: new Set(),
  adding: null,      // { kind: 'term' | 'folder', folder: 'path' }
  renaming: null,    // folder path being renamed
  focusInline: false,
  chartMode: 'terms',
};

// ---------- small helpers ----------

const esc = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byName = (a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: 'base' });
const hrefFor = (slug) => '#/' + encodeURIComponent(slug);

// Must match slugify() in build.py.
function slugify(name) {
  const trimmed = String(name).trim();
  let slug = trimmed.toLowerCase().replace(/[^a-z0-9_]+/g, '-').replace(/^-+|-+$/g, '');
  if (!slug) {
    slug = 'sym-' + [...trimmed].map((c) => c.codePointAt(0).toString(16).padStart(2, '0')).join('').slice(0, 40);
  }
  return slug;
}

// Find the term a reference points at: by name, by alias, then by simple plural.
function resolve(ref) {
  const slug = slugify(ref);
  const find = (s) => state.bySlug.get(s) || state.byAlias.get(s);
  return find(slug) || (/s$/.test(slug) && find(slug.slice(0, -1))) || (/es$/.test(slug) && find(slug.slice(0, -2))) || null;
}

function currentSlug() {
  const raw = location.hash.replace(/^#\/?/, '');
  try { return decodeURIComponent(raw); } catch { return raw; }
}

let noticeTimer;
function say(message) {
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 4000);
}

// ---------- data ----------

async function loadData() {
  const res = await fetch('data/terms.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load data/terms.json. Run python3 build.py.');
  const data = await res.json();
  state.data = data;
  state.bySlug = new Map(data.terms.map((t) => [t.slug, t]));
  state.byAlias = new Map();
  for (const term of data.terms) {
    for (const alias of term.aliases) {
      const slug = slugify(alias);
      if (!state.bySlug.has(slug) && !state.byAlias.has(slug)) state.byAlias.set(slug, term);
    }
  }
}

async function api(action, payload = {}) {
  let res;
  try {
    res = await fetch('api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload }),
    });
  } catch {
    throw new Error('Could not reach serve.py. Is it still running?');
  }
  let out = {};
  try { out = await res.json(); } catch { /* not JSON */ }
  if (!res.ok || out.error) throw new Error(out.error || 'That did not work.');
  await loadData();
  return out;
}

// Run an edit, then redraw. Shows the server's message if it refuses.
async function act(action, payload) {
  try {
    const out = await api(action, payload);
    afterChange();
    return out;
  } catch (error) {
    say(error.message);
    afterChange();
    return null;
  }
}

// ---------- markdown ----------

function codeBlock(code, lang) {
  const plain = lang && !/^(py|python)$/i.test(lang);
  return `<pre><code>${plain ? esc(code) : highlightPython(code)}</code></pre>`;
}

// A web address: http or https, no spaces. One level of (brackets) inside it is fine,
// which is how Wikipedia writes its addresses.
const URL_SOURCE = String.raw`https?:\/\/(?:[^\s()<>\[\]\0]|\([^\s()<>\[\]\0]*\))+`;
const WEB_LINK = new RegExp(String.raw`\[([^\]\n]+)\]\((${URL_SOURCE})\)`, 'g');  // [words](address)
const BARE_URL = new RegExp(URL_SOURCE, 'g');
const WHOLE_URL = new RegExp(`^${URL_SOURCE}$`);

const webLink = (url, labelHtml) => `<a href="${esc(url)}" rel="noopener">${labelHtml}</a>`;

// Inline marks: `code`, [[term]], [[term|label]], [words](address), an address on its own,
// **bold**, *italic*.
function inline(text) {
  const held = [];
  const hold = (html) => `\u0000${held.push(html) - 1}\u0000`;
  const marks = (plain) => esc(plain)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  let s = text.replace(/`([^`]+)`/g, (_, code) => hold(`<code>${esc(code)}</code>`));
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, ref, label) => hold(refLink(ref.trim(), (label || ref).trim())));
  s = s.replace(WEB_LINK, (_, label, url) => hold(webLink(url, marks(label))));
  // An address typed on its own is linked as it stands. Punctuation after it is not part of it.
  s = s.replace(BARE_URL, (found) => {
    const url = found.replace(/[.,;:!?'"*]+$/, '');
    if (!WHOLE_URL.test(url)) return found;
    return hold(webLink(url, esc(url.replace(/^https?:\/\/(www\.)?/, '')))) + found.slice(url.length);
  });
  const restore = (html) => html.replace(/\u0000(\d+)\u0000/g, (_, i) => restore(held[Number(i)]));
  return restore(marks(s));
}

// An image on its own line: ![caption](images/file.png).
// Only files in images/ and https links are shown.
const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

function figure([whole, caption, src]) {
  if (!/^images\/[\w.-]+$/.test(src) && !/^https:\/\//.test(src)) return `<p>${esc(whole)}</p>`;
  const text = caption.trim();
  return `<figure><img src="${esc(src)}" alt="${esc(text)}" loading="lazy">${text ? `<figcaption>${inline(text)}</figcaption>` : ''}</figure>`;
}

function renderMarkdown(source) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let paragraph = [];
  const flush = () => {
    if (paragraph.length) out.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const listOf = (tag, pattern, start) => {
    const items = [];
    let i = start;
    while (i < lines.length && pattern.test(lines[i])) items.push(lines[i++].replace(pattern, ''));
    out.push(`<${tag}>${items.map((item) => `<li>${inline(item)}</li>`).join('')}</${tag}>`);
    return i;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^```\s*(\w*)\s*$/);
    if (fence) {
      flush();
      const code = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) code.push(lines[i++]);
      i += 1;
      out.push(codeBlock(code.join('\n'), fence[1]));
    } else if (/^\s*$/.test(line)) {
      flush();
      i += 1;
    } else if (/^#{1,3}\s+/.test(line)) {
      flush();
      out.push(`<h3>${inline(line.replace(/^#{1,3}\s+/, ''))}</h3>`);
      i += 1;
    } else if (/^\s*[-*]\s+/.test(line)) {
      flush();
      i = listOf('ul', /^\s*[-*]\s+/, i);
    } else if (/^\s*\d+\.\s+/.test(line)) {
      flush();
      i = listOf('ol', /^\s*\d+\.\s+/, i);
    } else if (IMAGE_LINE.test(line.trim())) {
      flush();
      out.push(figure(line.trim().match(IMAGE_LINE)));
      i += 1;
    } else {
      paragraph.push(line.trim());
      i += 1;
    }
  }
  flush();
  if (out[0] && out[0].startsWith('<p>')) out[0] = '<p class="lead">' + out[0].slice(3);
  return out.join('\n');
}

// The one-line definition as plain text, for tooltips and the home list.
function summary(term) {
  const first = term.body.split(/\n\s*\n/)[0] || '';
  if (first.startsWith('```') || first.startsWith('![')) return '';
  // Code spans keep their text as written, so `*args` stays *args.
  const held = [];
  return first
    .replace(/`([^`]+)`/g, (_, code) => `\u0000${held.push(code) - 1}\u0000`)
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(WEB_LINK, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1$2')
    .replace(/[`]/g, '')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => held[Number(i)])
    .replace(/\s+/g, ' ')
    .trim();
}

function linkTo(term, label = term.term) {
  return `<a class="term-link" href="${hrefFor(term.slug)}" title="${esc(summary(term))}">${esc(label)}</a>`;
}

// A reference to a term by name. Terms that are not written yet show dashed;
// while editing, clicking one creates it.
function refLink(ref, label = ref) {
  const term = resolve(ref);
  if (term) return linkTo(term, label);
  if (state.edit) {
    return `<button type="button" class="unwritten" data-missing="${esc(ref)}" title="Not written yet. Click to add it.">${esc(label)}</button>`;
  }
  return `<span class="unwritten" title="Not written yet">${esc(label)}</span>`;
}

// ---------- sidebar ----------

function loadCollapsed() {
  try { state.collapsed = new Set(JSON.parse(localStorage.getItem('pyterms.collapsed') || '[]')); } catch { /* fine */ }
}

function saveCollapsed() {
  try { localStorage.setItem('pyterms.collapsed', JSON.stringify([...state.collapsed])); } catch { /* fine */ }
}

function buildTree() {
  const root = { name: '', path: '', folders: new Map(), terms: [] };
  const nodeFor = (path) => {
    let node = root;
    if (!path) return node;
    let walked = '';
    for (const part of path.split('/')) {
      walked = walked ? `${walked}/${part}` : part;
      if (!node.folders.has(part)) node.folders.set(part, { name: part, path: walked, folders: new Map(), terms: [] });
      node = node.folders.get(part);
    }
    return node;
  };
  state.data.folders.forEach(nodeFor);
  for (const term of state.data.terms) nodeFor(term.folder).terms.push(term);
  return root;
}

const countTerms = (node) => node.terms.length + [...node.folders.values()].reduce((n, f) => n + countTerms(f), 0);

function termHtml(term, showFolder = false) {
  const current = term.slug === currentSlug();
  return `<li><a class="row term-row${current ? ' current' : ''}" href="${hrefFor(term.slug)}" data-slug="${esc(term.slug)}"` +
    `${state.edit ? ' draggable="true"' : ''}${current ? ' aria-current="page"' : ''}>${esc(term.term)}` +
    `${showFolder && term.folder ? `<span class="where">${esc(term.folder)}</span>` : ''}</a></li>`;
}

function addRowHtml() {
  const label = state.adding.kind === 'term' ? 'New term' : 'New folder';
  return `<li class="add-row"><input class="inline-input" data-new="${state.adding.kind}" placeholder="${label}, then Enter" aria-label="${label}" autocomplete="off" spellcheck="false"></li>`;
}

function folderHtml(folder) {
  const count = countTerms(folder);
  if (!state.edit && count === 0) return '';
  const open = !state.collapsed.has(folder.path);
  const path = esc(folder.path);
  const name = esc(folder.name);
  const renaming = state.renaming === folder.path;
  const label = renaming
    ? `<input class="inline-input" data-rename="${path}" value="${name}" aria-label="Rename folder" autocomplete="off" spellcheck="false">`
    : `<span class="folder-name">${name}</span><span class="count">${count}</span>`;
  const empty = count === 0 && folder.folders.size === 0;
  const tools = state.edit && !renaming
    ? `<span class="tools">
        <button type="button" data-add-here="${path}" title="New term in ${name}" aria-label="New term in ${name}">+</button>
        <button type="button" data-add-folder-here="${path}" title="New folder in ${name}" aria-label="New folder in ${name}"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 4.5v8h13v-6.5h-6.5l-1.5-1.5h-5z"/><path d="M8 7.5v3.5M6.25 9.25h3.5"/></svg></button>
        <button type="button" data-rename-folder="${path}" title="Rename folder" aria-label="Rename ${name}">&#9998;</button>
        ${empty ? `<button type="button" data-delete-folder="${path}" title="Delete empty folder" aria-label="Delete ${name}">&times;</button>` : ''}
      </span>`
    : '';
  const inside = open ? `<ul>${listHtml(folder) || '<li class="tree-note">Empty</li>'}</ul>` : '';
  return `<li class="folder${open ? ' open' : ''}" data-drop="${path}">
    <div class="row folder-row" data-toggle="${path}" role="button" tabindex="0" aria-expanded="${open}">
      <span class="twist" aria-hidden="true"></span>${label}${tools}
    </div>${inside}</li>`;
}

function listHtml(node) {
  const folders = [...node.folders.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  const terms = [...node.terms].sort(byName);
  const adding = state.adding && state.adding.folder === node.path ? addRowHtml() : '';
  return adding + folders.map(folderHtml).join('') + terms.map((t) => termHtml(t)).join('');
}

// The small button beside the filter: closes every folder, or opens them all when none is open.
const FOLD_ICON = {
  collapse: '<path d="M4.5 2.5 8 6l3.5-3.5M4.5 13.5 8 10l3.5 3.5"/>',
  expand: '<path d="M4.5 6 8 2.5 11.5 6M4.5 10 8 13.5 11.5 10"/>',
};
const anyFolderOpen = () => state.data.folders.some((folder) => !state.collapsed.has(folder));

function paintFoldButton() {
  const button = $('#fold-all');
  if (!button) return;
  const open = anyFolderOpen();
  const label = open ? 'Collapse all folders' : 'Expand all folders';
  button.hidden = state.data.folders.length === 0;
  button.title = label;
  button.setAttribute('aria-label', label);
  button.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${open ? FOLD_ICON.collapse : FOLD_ICON.expand}</svg>`;
}

$('#fold-all')?.addEventListener('click', () => {
  state.collapsed = anyFolderOpen() ? new Set(state.data.folders) : new Set();
  saveCollapsed();
  renderTree();
});

const PAGE_LINKS = [['chart-link', CHART], ['python-link', PYTHON], ['mindmap-link', MINDMAP], ['review-link', REVIEW], ['practice-link', PRACTICE], ['play-link', PLAY]];

function renderTree() {
  const query = state.filter.trim().toLowerCase();
  const here = currentSlug();
  for (const [id, page] of PAGE_LINKS) $('#' + id)?.classList.toggle('current', here === page || here.startsWith(page + '/'));
  $('#home-link')?.classList.toggle('current', here === '');
  $('#dict-link')?.classList.toggle('current', here === DICT || (here !== '' && !here.startsWith('_')) || here.startsWith(FOLDER + '/'));
  paintFoldButton();
  paintDue();

  if (query) {
    const names = (t) => [t.term, t.slug, ...t.aliases].map((s) => s.toLowerCase());
    const rank = (t) => (names(t).some((s) => s.startsWith(query)) ? 0 : 1);
    const hits = state.data.terms
      .filter((t) => names(t).some((s) => s.includes(query)))
      .sort((a, b) => rank(a) - rank(b) || byName(a, b));
    tree.innerHTML = hits.length
      ? `<ul class="tree">${hits.map((t) => termHtml(t, true)).join('')}</ul>`
      : '<p class="tree-note">No terms match.</p>';
    return;
  }

  const html = listHtml(buildTree());
  tree.innerHTML = `<ul class="tree" data-drop="">${html || '<li class="tree-note">No terms yet.</li>'}</ul>`;

  if (state.focusInline) {
    state.focusInline = false;
    const input = $('.inline-input', tree);
    if (input) {
      input.focus();
      input.select();
    }
  }
}

function toggleFolder(path) {
  if (state.collapsed.has(path)) state.collapsed.delete(path);
  else state.collapsed.add(path);
  saveCollapsed();
  renderTree();
}

function expandTo(path) {
  let walked = '';
  for (const part of path.split('/').filter(Boolean)) {
    walked = walked ? `${walked}/${part}` : part;
    state.collapsed.delete(walked);
  }
}

function startAdding(kind, folder) {
  state.renaming = null;
  state.adding = { kind, folder };
  state.filter = '';
  filterInput.value = '';
  expandTo(folder);
  state.focusInline = true;
  renderTree();
}

async function finishAdding(name) {
  const { kind, folder } = state.adding;
  state.adding = null;
  if (!name) return renderTree();
  if (kind === 'folder') {
    const out = await act('create_folder', { name, parent: folder });
    if (out) expandTo(out.folder);
    return renderTree();
  }
  const out = await act('create_term', { name, folder });
  if (out) openEditor(out.slug);
}

tree.addEventListener('click', async (event) => {
  const target = event.target;
  const addHere = target.closest('[data-add-here]');
  if (addHere) return startAdding('term', addHere.dataset.addHere);
  const addFolderHere = target.closest('[data-add-folder-here]');
  if (addFolderHere) return startAdding('folder', addFolderHere.dataset.addFolderHere);

  const rename = target.closest('[data-rename-folder]');
  if (rename) {
    state.adding = null;
    state.renaming = rename.dataset.renameFolder;
    state.focusInline = true;
    return renderTree();
  }

  const remove = target.closest('[data-delete-folder]');
  if (remove) return act('delete_folder', { path: remove.dataset.deleteFolder });

  if (target.closest('.inline-input')) return;
  const row = target.closest('[data-toggle]');
  if (row) toggleFolder(row.dataset.toggle);
  if (target.closest('.term-row')) closeNav();
});

tree.addEventListener('keydown', async (event) => {
  const input = event.target.closest('.inline-input');
  if (input) {
    if (event.key === 'Escape') {
      state.adding = null;
      state.renaming = null;
      renderTree();
    }
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const value = input.value.trim();
    if (input.dataset.new) return finishAdding(value);
    const path = state.renaming;
    state.renaming = null;
    if (!value || value === path.split('/').pop()) return renderTree();
    const wasOpen = !state.collapsed.has(path);
    const out = await act('rename_folder', { path, name: value });
    if (out && wasOpen) expandTo(out.folder);
    return renderTree();
  }
  const row = event.target.closest('[data-toggle]');
  if (row && event.target === row && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    toggleFolder(row.dataset.toggle);
  }
});

// Clicking away from a half-typed name cancels it.
tree.addEventListener('focusout', (event) => {
  if (!event.target.classList || !event.target.classList.contains('inline-input')) return;
  setTimeout(() => {
    const active = document.activeElement;
    if ((state.adding || state.renaming) && !(active && active.classList.contains('inline-input'))) {
      state.adding = null;
      state.renaming = null;
      renderTree();
    }
  }, 0);
});

// Drag a term onto a folder (or onto empty space for no folder) to move it.
const DRAG_TYPE = 'text/pyterms-slug';
const clearDrop = () => tree.querySelectorAll('.drop').forEach((el) => el.classList.remove('drop'));

tree.addEventListener('dragstart', (event) => {
  const row = event.target.closest && event.target.closest('.term-row');
  if (!row || !state.edit) return;
  event.dataTransfer.setData(DRAG_TYPE, row.dataset.slug);
  event.dataTransfer.effectAllowed = 'move';
});

tree.addEventListener('dragover', (event) => {
  if (!state.edit || !event.dataTransfer.types.includes(DRAG_TYPE)) return;
  const target = event.target.closest('[data-drop]');
  if (!target) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  if (!target.classList.contains('drop')) {
    clearDrop();
    target.classList.add('drop');
  }
});

tree.addEventListener('dragleave', (event) => {
  if (!tree.contains(event.relatedTarget)) clearDrop();
});
tree.addEventListener('dragend', clearDrop);

tree.addEventListener('drop', async (event) => {
  const target = event.target.closest('[data-drop]');
  const slug = event.dataTransfer.getData(DRAG_TYPE);
  clearDrop();
  if (!target || !slug) return;
  event.preventDefault();
  const folder = target.dataset.drop;
  const term = state.bySlug.get(slug);
  if (!term || term.folder === folder) return;
  expandTo(folder);
  await act('move_term', { slug, folder });
});

$('#add-bar').addEventListener('click', (event) => {
  const button = event.target.closest('[data-add]');
  if (button) startAdding(button.dataset.add, '');
});

filterInput.addEventListener('input', () => {
  state.filter = filterInput.value;
  state.adding = null;
  state.renaming = null;
  renderTree();
});

filterInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    const first = $('.term-row', tree);
    if (first && state.filter.trim()) {
      location.hash = first.getAttribute('href');
      closeNav();
    }
  }
  if (event.key === 'Escape') {
    filterInput.value = '';
    state.filter = '';
    renderTree();
  }
});

// ---------- main panel ----------

// ---------- pages built from panels ----------

const folderHref = (path) => `#/${FOLDER}/${encodeURIComponent(path)}`;

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const shortDate = (iso) => {
  const d = iso ? new Date(iso + 'T12:00:00') : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
};
const termsUnder = (path) => state.data.terms.filter((t) => t.folder === path || t.folder.startsWith(path + '/'));
const conceptsOf = (terms) => terms.map((t) => conceptOfTerm(t.slug));

function crumbsFor(folder) {
  const parts = folder ? folder.split('/') : [];
  return [['Dictionary', '#/' + DICT], ...parts.map((part, i) => [part, folderHref(parts.slice(0, i + 1).join('/'))])];
}

// Terms mentioned (builds on, confused with, [[links]]) that have no entry yet, most mentioned first.
function unwritten() {
  const counts = new Map();
  const note = (ref) => {
    const name = ref.trim();
    if (!name || resolve(name)) return;
    const key = slugify(name);
    const entry = counts.get(key) || { name, n: 0 };
    entry.n += 1;
    counts.set(key, entry);
  };
  for (const t of state.data.terms) {
    t.builds_on.forEach(note);
    t.confused_with.forEach(note);
    for (const m of t.body.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)) note(m[1]);
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

const missingItem = ({ name, n }) => ({
  html: state.edit ? `<button type="button" class="unwritten" data-missing="${esc(name)}" title="Click to write it">${esc(name)}</button>` : `<span class="unwritten">${esc(name)}</span>`,
  n: `${n}×`,
});

function learnTiles(d) {
  const tile = (href, pic, name, sub) => `<a class="tile" href="${href}"><span class="tile-pic">${pic}</span><span class="tile-name">${name}</span><span class="tile-sub">${sub}</span></a>`;
  const today = dueCount(d);
  const stats = allPracticeStats();
  const tried = OPS.filter((op) => stats[op.key]).length;
  const avg = Math.round(OPS.reduce((n, op) => n + (stats[op.key] ? stats[op.key].level : 1), 0) / OPS.length);
  const reviewNum = today.due || today.fresh;
  return `<div class="tiles six">
    ${tile('#/_review', `<span class="pic-num${today.due ? ' hot' : ''}">${reviewNum}</span><span class="pic-unit">${today.due ? 'due' : 'new'}</span>`, 'Review', `${today.due} due · ${today.fresh} new`)}
    ${tile('#/_practice', `<span class="dots">${[1, 2, 3, 4, 5].map((n) => `<span class="${n <= avg ? 'on' : ''}"></span>`).join('')}</span>`, 'Practice', `${tried} of ${OPS.length} operations tried`)}
    ${tile('#/_play/list', '<span class="pic-cells"><span>3</span><span>1</span><span>2</span><span class="new">5</span></span>', 'Lists playground', `${OPS.length} operations, step by step`)}
    ${toolTiles(tile)}
  </div>`;
}

// The three tools everyone sees.
function toolTiles(tile) {
  return `
    ${tile('#/_python', '<span class="pic-code">&gt;&gt;&gt; <b>print(x)</b></span>', 'Python editor', 'Real Python in the browser')}
    ${tile('#/_mindmap', '<svg width="64" height="40" viewBox="0 0 64 40" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M18 20 C28 20 30 9 40 9 M18 20 C28 20 30 31 40 31"/><rect x="2" y="14" width="18" height="12" rx="3" fill="var(--bg)"/><rect x="40" y="3" width="20" height="12" rx="3" fill="var(--bg)"/><rect x="40" y="25" width="20" height="12" rx="3" fill="var(--bg)"/></svg>', 'Mind map', 'Connect ideas')}
    ${tile('#/_wordchart', '<span class="pic-words"><span style="font-size:22px">list</span><span style="font-size:13px">loop</span><span style="font-size:16px">str</span></span>', 'Word chart', `${plural(state.data.terms.length, 'term')} by use`)}`;
}

function roadmapHtml(d) {
  const tops = new Map();
  for (const t of state.data.terms) {
    const top = (t.folder || '').split('/')[0];
    tops.set(top, (tops.get(top) || []).concat(t));
  }
  let markedHere = false;
  const stages = ROADMAP.map((st) => {
    const terms = st.folders.flatMap((f) => tops.get(f) || []);
    const concepts = [...conceptsOf(terms), ...(st.ops ? OPS.map((op) => conceptOfOp(op.key)) : [])];
    const c = stageCounts(d, concepts);
    const firstFolder = st.folders.find((f) => (tops.get(f) || []).length);
    const href = firstFolder ? folderHref(firstFolder) : st.ops ? '#/_play/list' : '';
    const learned = c.young + c.mature;
    const here = !markedHere && c.total > 0 && learned / c.total < 0.8;
    if (here) markedHere = true;
    const sub = st.later && !c.total
      ? esc(st.later)
      : `${terms.length || !st.ops ? plural(terms.length, 'term') : ''}${st.ops ? `${terms.length ? ' + ' : ''}${OPS.length} list ops` : ''}<br>${learned}/${c.total} learned`;
    return `<div class="stage${st.later && !c.total ? ' later' : ''}${here ? ' here' : ''}"${here ? ' title="You are here"' : ''}>
      ${href ? `<a class="stage-name" href="${href}">${esc(st.name)}</a>` : `<span class="stage-name">${esc(st.name)}</span>`}
      ${meter(c)}
      <span class="stage-sub">${sub}</span>
    </div>`;
  });
  return `<div class="road">${stages.join('')}</div>`;
}

function folderTiles(d) {
  const top = state.data.folders.filter((f) => !f.includes('/'));
  const loose = state.data.terms.filter((t) => !t.folder);
  const tile = (path, name, terms) => {
    const sorted = [...terms].sort(byName);
    const shown = sorted.slice(0, 5);
    return `<div class="ftile${terms.length ? '' : ' muted'}">
      <div class="ftile-head">${path !== null ? `<a href="${folderHref(path)}">${esc(name)}</a>` : `<span>${esc(name)}</span>`}<span class="n">${plural(terms.length, 'term')}</span></div>
      ${d ? meter(stageCounts(d, conceptsOf(terms))) : ''}
      <div class="ftile-terms">${terms.length
        ? shown.map((t) => linkTo(t)).join(', ') + (sorted.length > shown.length ? `, <a href="${folderHref(path)}">${sorted.length - shown.length} more</a>` : '')
        : 'Empty'}</div>
    </div>`;
  };
  return `<div class="ftiles">${top.map((f) => tile(f, f, termsUnder(f))).join('')}${loose.length ? tile(null, 'No folder', loose) : ''}</div>`;
}

function renderHome() {
  document.title = 'pyterms';
  const terms = state.data.terms;
  const d = deck();
  const today = dueCount(d);
  const lists = todayLists(d);
  const weak = weakestConcepts(d, 5);
  const recent = [...terms].sort((a, b) => (b.added || '').localeCompare(a.added || '') || byName(a, b)).slice(0, 8);
  const missing = unwritten().slice(0, 8);
  const random = terms.length ? terms[Math.floor(Math.random() * terms.length)] : null;

  const dueItems = [
    ...lists.due.slice(0, 8).map((g) => ({ href: g.href, text: g.title, n: g.n })),
    ...(lists.fresh.length ? [{ heading: 'New today' }, ...lists.fresh.slice(0, 6).map((g) => ({ href: g.href, text: g.title, n: g.n }))] : []),
  ];
  const soon = Number.isFinite(lists.nextDue) ? ` Next card in ${formatWait(Math.max(0, lists.nextDue - Date.now()))}.` : '';

  main.innerHTML = page({
    crumbs: [['Home']],
    actions: `${random ? `<a href="${hrefFor(random.slug)}" title="Open a term at random">Random term</a>` : ''}<a class="${today.due + today.fresh ? 'strong' : ''}" href="#/_review">Review${today.due + today.fresh ? ` ${today.due + today.fresh}` : ''}</a>`,
    main: `
      <h1 class="page-title">pyterms</h1>
      <p class="summary-line">A plain dictionary of Python and computer science terms, and a place to practise them. <strong>${plural(terms.length, 'term')}</strong> · <strong>${plural(d.length, 'card')}</strong> · <strong>${OPS.length}</strong> list operations</p>
      ${panel('Learn', learnTiles(d), { flush: true })}
      ${panel('Roadmap', roadmapHtml(d), { flush: true, more: 'syntax to LeetCode' })}
      ${panel('Folders', folderTiles(d), { flush: true, more: `<a href="#/${DICT}">All terms A–Z</a>` })}`,
    rail: [
      panel('Due today', list(dueItems, { empty: `Nothing due.${soon}` }), { more: today.due + today.fresh ? '<a href="#/_review">Start</a>' : '' }),
      panel('Weakest concepts', list(weak.map((w) => ({ href: w.href, text: w.title, n: `${w.again + w.wrong + w.lapses}×` })), { numbered: true, empty: 'Concepts you miss will show up here, most missed first.' })),
      panel('Recently added', list(recent.map((t) => ({ href: hrefFor(t.slug), text: t.term, title: summary(t), n: shortDate(t.added) })))),
      missing.length ? panel('Not written yet', list(missing.map(missingItem)), { more: state.edit ? 'click to write' : 'mentioned' }) : '',
    ].join(''),
  });
}

// Every term A to Z, with its one-line definition and folder.
function renderDictionary() {
  document.title = 'Dictionary · pyterms';
  const terms = [...state.data.terms].sort(byName);
  const letterOf = (t) => (/^[a-z]/i.test(t.term) ? t.term[0].toUpperCase() : '#');
  const groups = new Map();
  for (const t of terms) groups.set(letterOf(t), (groups.get(letterOf(t)) || []).concat(t));
  const letters = [...groups.keys()];
  const tops = state.data.folders.filter((f) => !f.includes('/'));
  const recent = [...state.data.terms].sort((a, b) => (b.added || '').localeCompare(a.added || '') || byName(a, b)).slice(0, 8);
  const missing = unwritten().slice(0, 8);
  const random = terms.length ? terms[Math.floor(Math.random() * terms.length)] : null;
  main.innerHTML = page({
    crumbs: [['Dictionary']],
    actions: random ? `<a href="${hrefFor(random.slug)}" title="Open a term at random">Random term</a>` : '',
    main: `
      <h1 class="page-title">Dictionary</h1>
      <p class="summary-line"><strong>${plural(terms.length, 'term')}</strong> in <strong>${plural(tops.length, 'folder')}</strong>, A to Z.</p>
      <nav class="letters" aria-label="Jump to a letter">${letters.map((l) => `<button type="button" data-jump="${esc(l)}">${esc(l)}</button>`).join('')}</nav>
      ${terms.length ? panel('All terms', letters.map((l) => `
        <h3 class="letter" id="letter-${esc(l)}">${esc(l)}</h3>
        <ul class="index">${groups.get(l).map((t) => `<li>${linkTo(t)}<span>${esc(summary(t)) || '<em>Not written yet</em>'}${t.folder ? ` <a class="where" href="${folderHref(t.folder)}">${esc(t.folder)}</a>` : ''}</span></li>`).join('')}</ul>`).join(''), { flush: true, cls: 'az' }) : '<p class="muted">No terms yet.</p>'}`,
    rail: [
      panel('Folders', list(tops.map((f) => ({ href: folderHref(f), text: f, n: termsUnder(f).length, muted: !termsUnder(f).length })))),
      panel('Recently added', list(recent.map((t) => ({ href: hrefFor(t.slug), text: t.term, title: summary(t), n: shortDate(t.added) })))),
      missing.length ? panel('Not written yet', list(missing.map(missingItem)), { more: state.edit ? 'click to write' : 'mentioned' }) : '',
    ].join(''),
  });
}

function renderFolder(path) {
  const terms = termsUnder(path).sort(byName);
  const name = path.split('/').pop();
  document.title = `${name} · pyterms`;
  const d = deck();
  const concepts = conceptsOf(terms);
  const c = stageCounts(d, concepts);
  const subfolders = state.data.folders.filter((f) => f.startsWith(path + '/') && !f.slice(path.length + 1).includes('/'));
  const others = state.data.folders.filter((f) => !f.includes('/'));
  const due = c.due + c.new;
  main.innerHTML = page({
    crumbs: crumbsFor(path),
    actions: terms.length ? `<a class="${due ? 'strong' : ''}" href="#/_review/${encodeURIComponent(concepts.join(','))}">Review this folder${due ? ` ${c.due + Math.min(c.new, 99)}` : ''}</a>` : '',
    main: `
      <h1 class="page-title">${esc(name)}</h1>
      <p class="summary-line"><strong>${plural(terms.length, 'term')}</strong>${subfolders.length ? ` in ${plural(subfolders.length + 1, 'folder')}` : ''} · ${c.young + c.mature} of ${plural(c.total, 'card')} learned</p>
      ${panel('Terms', terms.length
        ? `<ul class="index flush-index">${terms.map((t) => `<li>${linkTo(t)}<span>${esc(summary(t)) || '<em>Not written yet</em>'}${t.folder !== path ? ` <span class="where">${esc(t.folder.slice(path.length + 1))}</span>` : ''}</span></li>`).join('')}</ul>`
        : `<p class="panel-empty">No terms here yet.${state.edit ? ' Hover the folder in the sidebar and press + to add one.' : ''}</p>`, { flush: Boolean(terms.length) })}`,
    rail: [
      panel('Progress', `${meter(c)}<p class="small muted" style="margin-top:6px">${c.mature} known well · ${c.young} learned · ${c.learning} learning · ${c.new} not started</p>`),
      subfolders.length ? panel('Folders inside', list(subfolders.map((f) => ({ href: folderHref(f), text: f.slice(path.length + 1), n: termsUnder(f).length })))) : '',
      panel('All folders', list(others.map((f) => ({ href: folderHref(f), text: f, n: termsUnder(f).length, current: f === path.split('/')[0], muted: !termsUnder(f).length })))),
    ].filter(Boolean).join(''),
  });
}

function renderMissing(slug) {
  document.title = 'pyterms';
  main.innerHTML = page({
    crumbs: [['Dictionary', '#/' + DICT], [slug]],
    main: `<h1 class="page-title">${esc(slug)}</h1>
      <p class="meta">There is no entry for this yet.</p>
      ${state.edit ? `<p class="meta"><button type="button" data-missing="${esc(slug)}">Add it</button></p>` : ''}`,
  });
}

function renderTerm(term) {
  document.title = `${term.term} · pyterms`;
  const leadsTo = state.data.terms.filter((other) => other !== term && other.builds_on.some((ref) => resolve(ref) === term)).sort(byName);
  const row = (label, items) => (items.length ? `<dt>${label}</dt><dd>${items.join(', ')}</dd>` : '');
  const rels =
    row('Builds on', term.builds_on.map((ref) => refLink(ref))) +
    row('Leads to', leadsTo.map((other) => linkTo(other))) +
    row('Often confused with', term.confused_with.map((ref) => refLink(ref)));
  const metIn = /^https?:\/\/\S+$/.test(term.met_in)
    ? `<a href="${esc(term.met_in)}" rel="noopener">${esc(term.met_in.replace(/^https?:\/\/(www\.)?/, ''))}</a>`
    : esc(term.met_in);
  const { cards: own, rest } = splitCards(term.body);
  const body = rest.trim()
    ? renderMarkdown(rest)
    : `<p class="muted">${state.edit ? 'No definition yet. Use Edit to write one.' : 'Not written yet.'}</p>`;
  const play = playgroundFor(term);
  const d = deck();
  const extras = termExtrasHtml(term, play, { deck: d, refLink });
  const ownCards = own.length
    ? `<details class="own-cards"><summary>Your cards (${own.length})</summary><dl>${own.map((c) => `<dt>${inline(c.q)}</dt><dd>${inline(c.a)}</dd>`).join('')}</dl></details>`
    : '';
  const concepts = conceptsFor(term, play);
  const counts = stageCounts(d, concepts);
  const waiting = counts.due + counts.new;
  const op = play && play.kind === 'op' ? play.op : null;
  const siblings = state.data.terms.filter((t) => t.folder === term.folder).sort(byName);

  main.innerHTML = page({
    cls: 'read',
    crumbs: [...crumbsFor(term.folder), [term.term]],
    actions: [
      state.edit ? '<button type="button" data-edit>Edit</button>' : '',
      counts.total ? `<a class="${counts.due ? 'strong' : ''}" href="#/_review/${encodeURIComponent(concepts.join(','))}">Review${waiting ? ` ${waiting}` : ''}</a>` : '',
      op ? `<a href="#/_practice/${op.key}">Practice</a>` : play ? '<a href="#/_practice">Practice</a>' : '',
    ].join(''),
    main: `<article class="entry">
      <div class="entry-head"><h1>${esc(term.term)}</h1></div>
      ${term.aliases.length ? `<p class="aka">Also called ${term.aliases.map(esc).join(', ')}</p>` : ''}
      <div class="body">${body}</div>
      <div class="extras">${extras}${ownCards}</div>
    </article>`,
    rail: [
      panel('Related', rels ? `<dl class="rail-rels rels-list">${rels}</dl>` : `<p class="panel-empty">No links yet.${state.edit ? ' Fill in Builds on in the editor.' : ''}</p>`),
      panel('Study', studyHtml(d, concepts, { op })),
      term.folder ? panel(`More in ${esc(term.folder.split('/').pop())}`, list(siblings.map((t) => ({ href: hrefFor(t.slug), text: t.term, current: t === term }))), { more: `<a href="${folderHref(term.folder)}">All</a>` }) : '',
      term.met_in || term.added ? panel('About', `${term.added ? `<p class="small">Added ${esc(shortDate(term.added) || term.added)}</p>` : ''}${term.met_in ? `<p class="small">First met in: ${metIn}</p>` : ''}`) : '',
    ].join(''),
  });
  mountTermExtras(main, play);
}

// ---------- learning ----------

const deck = () => buildDeck(state.data.terms);

function paintDue() {
  const badge = $('#due-count');
  if (!badge) return;
  const { due, fresh } = dueCount(deck());
  badge.textContent = due ? String(due) : fresh ? `+${fresh}` : '';
  badge.title = `${due} due, ${fresh} new`;
  badge.classList.toggle('has-due', due > 0);
}

// The page for a list operation can point at your own term about it.
function notesFor(op) {
  const mine = state.data.terms.find((t) => {
    const play = playgroundFor(t);
    return play && play.kind === 'op' && play.op.key === op.key;
  });
  return mine ? linkTo(mine) : '';
}

const folderOptions = (selected) =>
  ['', ...state.data.folders]
    .map((f) => `<option value="${esc(f)}"${f === selected ? ' selected' : ''}>${f ? esc(f) : 'No folder'}</option>`)
    .join('');

function renderEditor(term) {
  document.title = `Editing ${term.term} · pyterms`;
  const field = (label, name, value) =>
    `<label>${label}<input name="${name}" value="${esc(value)}" autocomplete="off"></label>`;

  main.innerHTML = page({ cls: 'read', crumbs: [...crumbsFor(term.folder), [term.term, hrefFor(term.slug)], ['Editing']], main: `<form class="editor" data-slug="${esc(term.slug)}">
    <div class="two">
      ${field('Term', 'term', term.term)}
      <label>Folder<select name="folder">${folderOptions(term.folder)}</select></label>
    </div>
    <label>Definition
      <textarea name="body" rows="16">${esc(term.body)}</textarea>
    </label>
    <p class="hint image-row">
      <button type="button" data-image>Add image</button>
      <button type="button" data-link title="Cmd/Ctrl+K">Add link</button>
      <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden>
      <span>To link words to a site, select them and paste its address.</span>
    </p>
    ${field('Builds on', 'builds_on', term.builds_on.join(', '))}
    ${field('Often confused with', 'confused_with', term.confused_with.join(', '))}
    ${field('Also called', 'aliases', term.aliases.join(', '))}
    ${field('First met in', 'met_in', term.met_in)}
    <label>Playground
      <input name="playground" value="${esc(term.playground || '')}" placeholder="list, or one operation such as list.append (optional)" autocomplete="off">
    </label>
    <p class="hint">Flashcards: your first paragraph becomes one. For more, add a <code>## Cards</code> section with <code>Q:</code> and <code>A:</code> lines.</p>
    <div class="actions">
      <button type="submit" class="primary">Save</button>
      <button type="button" data-cancel>Cancel</button>
      <button type="button" class="danger right" data-delete>Delete</button>
    </div>
  </form>` });
  $(term.body.trim() ? 'input[name="term"]' : 'textarea', main).focus();
}

function renderChart() {
  document.title = 'Word chart · pyterms';
  const mode = state.chartMode;
  main.innerHTML = `<div class="page chart-page">${bar([['Word chart']])}<section class="chart">
    <div class="entry-head">
      <h1>Word chart</h1>
      <div class="seg" role="group" aria-label="What to chart">
        <button type="button" data-chart="terms" aria-pressed="${mode === 'terms'}">Terms</button>
        <button type="button" data-chart="words" aria-pressed="${mode === 'words'}">All words</button>
      </div>
    </div>
    <p class="meta" id="chart-note"></p>
    <div id="chart" class="wc"></div>
  </section></div>`;

  const terms = state.data.terms;
  let words;
  if (mode === 'terms') {
    words = termWeights(terms, resolve, slugify).map((w) => ({
      text: w.text,
      weight: w.weight,
      href: w.slug ? hrefFor(w.slug) : null,
      muted: !w.slug,
      missing: w.slug ? null : w.text,
      title: w.slug ? `${w.text}: used ${w.weight - 1} ${w.weight === 2 ? 'time' : 'times'} in other entries` : `${w.text}: not written yet`,
    }));
    $('#chart-note').textContent = 'Every term in the dictionary. Bigger means other entries use it more. Grey terms are mentioned but not written yet.';
  } else {
    words = wordWeights(terms).map((w) => {
      const term = resolve(w.text);
      return { ...w, href: term ? hrefFor(term.slug) : null, title: `${w.text}: ${w.weight}` };
    });
    $('#chart-note').textContent = 'The most used words across all the definitions.';
  }
  // Words are placed by measuring them, so draw again once the site font has arrived.
  const draw = () => $('#chart') && state.chartMode === mode && renderWordChart($('#chart'), words);
  draw();
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(draw);
}

const under = (slug, page) => slug === page || slug.startsWith(page + '/');
const after = (slug, page) => slug.slice(page.length + 1);

function renderMain() {
  const slug = currentSlug();
  if (slug === CHART) return renderChart();
  if (slug === DICT) return renderDictionary();
  if (slug === PYTHON) return renderPyEditor(main);
  if (under(slug, REVIEW)) {
    return renderReview(main, {
      deck: deck(), filter: after(slug, REVIEW) || null, md: renderMarkdown, inline,
      termFolder: (s) => (state.bySlug.get(s) || {}).folder || '',
    });
  }
  if (under(slug, PRACTICE)) {
    const key = after(slug, PRACTICE);
    return renderPractice(main, { op: opByKey.has(key) ? key : null });
  }
  if (slug.startsWith(FOLDER + '/')) {
    const path = after(slug, FOLDER);
    if (state.data.folders.includes(path)) return renderFolder(path);
  }
  if (slug === PLAY) return renderPlayIndex(main);
  if (slug === PLAY + '/list') return renderListPage(main, { termLink: (t) => refLink(t) });
  if (slug.startsWith(PLAY + '/list/') && opByKey.has(after(slug, PLAY + '/list'))) {
    return renderOpPage(main, opByKey.get(after(slug, PLAY + '/list')), { refLink, deck: deck(), notesFor });
  }
  if (slug === MINDMAP) return renderMindMap(main, { termHref: (text) => { const t = resolve(text); return t ? hrefFor(t.slug) : null; } });
  if (!slug) return renderHome();
  const term = state.bySlug.get(slug) || state.byAlias.get(slug);
  if (!term) return renderMissing(slug);
  if (state.edit && state.editing === term.slug) return renderEditor(term);
  return renderTerm(term);
}

function render() {
  renderTree();
  renderMain();
}

// After an edit made from the sidebar: redraw, but never wipe an open editor.
function afterChange() {
  renderTree();
  const form = $('.editor', main);
  if (form && state.editing) {
    const select = $('select[name="folder"]', form);
    const term = state.bySlug.get(state.editing);
    select.innerHTML = folderOptions(state.data.folders.includes(select.value) ? select.value : term ? term.folder : '');
  } else {
    renderMain();
  }
}

function go(slug) {
  if (currentSlug() === slug) render();
  else location.hash = hrefFor(slug);
}

function openEditor(slug) {
  if (state.editing && state.dirty && state.editing !== slug) {
    say('Added. Save or cancel your current edits to open it.');
    return afterChange();
  }
  state.editing = slug;
  state.dirty = false;
  go(slug);
}

async function createMissing(name) {
  const here = state.bySlug.get(currentSlug());
  const out = await act('create_term', { name, folder: here ? here.folder : '' });
  if (out) openEditor(out.slug);
}

const readBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

// Save an image through serve.py, then drop ![](images/...) into the definition
// on its own line, with the cursor inside the brackets ready for a caption.
async function addImage(file) {
  const area = $('.editor textarea', main);
  if (!area || !file) return;
  if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) return say('Only PNG, JPG, GIF and WebP images can be added.');
  const start = area.selectionStart;
  const end = area.selectionEnd;
  try {
    const data = await readBase64(file);
    const out = await api('upload_image', { term: $('.editor input[name="term"]', main).value, data });
    if (!area.isConnected) return;
    const before = area.value.slice(0, start);
    const after = area.value.slice(end);
    const lead = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
    const trail = after.startsWith('\n\n') ? '' : after.startsWith('\n') || !after ? '\n' : '\n\n';
    area.setRangeText(`${lead}![](${out.path})${trail}`, start, end, 'end');
    area.focus();
    area.setSelectionRange(start + lead.length + 2, start + lead.length + 2);
    state.dirty = true;
  } catch (error) {
    say(error.message || 'That image could not be read.');
  }
}

const droppedImage = (files) => [...files].find((file) => file.type.startsWith('image/'));

// ---------- links in the editor ----------

// Put text where the selection is, in a way Cmd/Ctrl+Z can undo.
function typeInto(area, text) {
  area.focus();
  if (!document.execCommand('insertText', false, text)) {
    area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end');
    state.dirty = true;
  }
}

// Text as a web address the page will link, or '' when it is anything else.
function asAddress(text) {
  let url = text.trim();
  if (/^www\.[^\s.]+\.\S+$/.test(url)) url = 'https://' + url;
  if (!/^https?:\/\/\S+$/.test(url)) return '';
  // Brackets that would cut the address short are written the long way (%28 and so on).
  return WHOLE_URL.test(url) ? url : url.replace(/[()<>[\]]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

// [leading spaces, the words, trailing spaces], so spaces picked up by a double-click stay outside the link.
const spacesApart = (chosen) => chosen.match(/^(\s*)([\s\S]*?)(\s*)$/).slice(1);
const insideCodeBlock = (text, at) => (text.slice(0, at).match(/^```/gm) || []).length % 2 === 1;

// Pasting an address over selected words attaches it to them: [words](address).
// Returns what to put in place of the selection, or null when the paste should happen as usual.
function linkOver(text, start, end, pasted) {
  const url = asAddress(pasted);
  const [lead, words, trail] = spacesApart(text.slice(start, end));
  if (!url || !words || /[\n[\]]/.test(words) || asAddress(words)) return null;
  if (text.slice(0, start).endsWith('](') || insideCodeBlock(text, start)) return null;
  return `${lead}[${words}](${url})${trail}`;
}

// The Add link button and Cmd/Ctrl+K. Returns what to put in place of the selection and
// where the cursor goes inside it:
//   words selected       [words]()     cursor in the ( ), ready for the address
//   an address selected  [](address)   cursor in the [ ], ready for the words
//   nothing selected     []()          cursor in the [ ]
function linkAround(chosen) {
  const [lead, words, trail] = spacesApart(chosen);
  const url = asAddress(words);
  const link = url ? `[](${url})` : `[${words}]()`;
  return { text: lead + link + trail, caret: lead.length + (url || !words ? 1 : link.length - 1) };
}

function addLink() {
  const area = $('.editor textarea', main);
  if (!area) return;
  const start = area.selectionStart;
  const { text, caret } = linkAround(area.value.slice(start, area.selectionEnd));
  typeInto(area, text);
  area.setSelectionRange(start + caret, start + caret);
}

main.addEventListener('change', (event) => {
  if (!event.target.matches('.editor input[type="file"]')) return;
  addImage(event.target.files[0]);
  event.target.value = '';
});

main.addEventListener('paste', (event) => {
  const area = event.target;
  if (!area.matches('.editor textarea')) return;
  const file = droppedImage(event.clipboardData.files);
  if (file) {
    event.preventDefault();
    return addImage(file);
  }
  const link = linkOver(area.value, area.selectionStart, area.selectionEnd, event.clipboardData.getData('text/plain'));
  if (!link) return;
  event.preventDefault();
  typeInto(area, link);
});

main.addEventListener('dragover', (event) => {
  if (event.target.matches('.editor textarea') && event.dataTransfer.types.includes('Files')) event.preventDefault();
});

main.addEventListener('drop', (event) => {
  const file = event.target.matches('.editor textarea') && droppedImage(event.dataTransfer.files);
  if (!file) return;
  event.preventDefault();
  addImage(file);
});

main.addEventListener('click', async (event) => {
  const target = event.target;

  if (target.closest('[data-image]')) return $('.editor input[type="file"]', main).click();
  if (target.closest('[data-link]')) return addLink();

  if (target.closest('[data-edit]')) {
    state.editing = currentSlug();
    state.dirty = false;
    return renderMain();
  }

  if (target.closest('[data-cancel]')) {
    state.editing = null;
    state.dirty = false;
    return renderMain();
  }

  const remove = target.closest('[data-delete]');
  if (remove) {
    if (!remove.dataset.armed) {
      remove.dataset.armed = '1';
      remove.textContent = 'Click again to delete';
      setTimeout(() => {
        if (remove.isConnected) {
          delete remove.dataset.armed;
          remove.textContent = 'Delete';
        }
      }, 4000);
      return;
    }
    const slug = $('.editor', main).dataset.slug;
    state.editing = null;
    state.dirty = false;
    try {
      await api('delete_term', { slug });
      say('Deleted. The file was moved to .trash/.');
      go('');
    } catch (error) {
      say(error.message);
    }
    return;
  }

  const chart = target.closest('[data-chart]');
  if (chart) {
    state.chartMode = chart.dataset.chart;
    return renderMain();
  }

  const jump = target.closest('[data-jump]');
  if (jump) {
    const heading = document.getElementById(`letter-${jump.dataset.jump}`);
    if (heading) heading.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return;
  }

  const missing = target.closest('[data-missing]');
  if (missing && state.edit) createMissing(missing.dataset.missing);
});

main.addEventListener('submit', async (event) => {
  const form = event.target.closest('.editor');
  if (!form) return;
  event.preventDefault();
  const fields = new FormData(form);
  const payload = { slug: form.dataset.slug };
  for (const key of ['term', 'folder', 'body', 'builds_on', 'confused_with', 'aliases', 'met_in', 'playground']) {
    payload[key] = fields.get(key) || '';
  }
  try {
    const out = await api('save_term', payload);
    state.editing = null;
    state.dirty = false;
    say('Saved.');
    go(out.slug);
  } catch (error) {
    say(error.message);
  }
});

main.addEventListener('input', (event) => {
  if (event.target.closest('.editor')) state.dirty = true;
});

document.addEventListener('keydown', (event) => {
  const typing = event.target.matches && event.target.matches('input, textarea, select');

  // Tab indents inside the definition box, since it holds Python.
  if (event.key === 'Tab' && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey &&
      event.target.matches && event.target.matches('.editor textarea')) {
    event.preventDefault();
    event.target.setRangeText('    ', event.target.selectionStart, event.target.selectionEnd, 'end');
    state.dirty = true;
  }

  // Cmd/Ctrl+K starts a link in the definition box.
  if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k' &&
      event.target.matches && event.target.matches('.editor textarea')) {
    event.preventDefault();
    addLink();
  }

  // Cmd/Ctrl+S or Cmd/Ctrl+Enter saves.
  if ((event.metaKey || event.ctrlKey) && (event.key === 's' || event.key === 'Enter')) {
    const form = $('.editor', main);
    if (form) {
      event.preventDefault();
      form.requestSubmit();
    }
  }

  // "/" jumps to the filter.
  if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    openNav();
    filterInput.focus();
  }
});

window.addEventListener('beforeunload', (event) => {
  if (state.dirty) {
    event.preventDefault();
    event.returnValue = '';
  }
});

// ---------- navigation ----------

function openNav() {
  document.body.classList.add('nav-open');
  $('#nav-toggle').setAttribute('aria-expanded', 'true');
}

function closeNav() {
  document.body.classList.remove('nav-open');
  $('#nav-toggle').setAttribute('aria-expanded', 'false');
}

$('#nav-toggle').addEventListener('click', () => {
  if (document.body.classList.contains('nav-open')) closeNav();
  else openNav();
});

for (const [id] of [...PAGE_LINKS, ['home-link'], ['dict-link']]) $('#' + id)?.addEventListener('click', closeNav);

window.addEventListener('hashchange', () => {
  const slug = currentSlug();
  if (state.editing && slug !== state.editing) {
    if (state.dirty) {
      history.replaceState(null, '', hrefFor(state.editing));
      say('Save or cancel your edits first.');
      return;
    }
    state.editing = null;
  }
  render();
  main.scrollTop = 0;
});

store.onChange(() => paintDue());
setInterval(paintDue, 60 * 1000);

async function start() {
  loadCollapsed();
  try {
    const res = await fetch('api/status', { cache: 'no-store' });
    state.edit = res.ok && (await res.json()).edit === true;
  } catch {
    state.edit = false;
  }
  document.body.classList.toggle('editing', state.edit);
  $('#add-bar').hidden = !state.edit;
  $('#mode').hidden = !state.edit;
  $('#mode-tag').hidden = !state.edit;

  try {
    await loadData();
  } catch (error) {
    main.innerHTML = `<p class="muted">${esc(error.message)}</p>`;
    return;
  }
  render();
}

start();
