// pyterms: the sidebar, the definition page and, when serve.py is running, editing.
// The published site is read-only: it finds no /api and never shows the edit controls.

// Every file under assets/ is loaded with the same ?v= stamp as this one. build.py changes
// the stamp whenever a file there changes, so a browser never mixes old and new files.
const VERSION = new URL(import.meta.url).search;
const [{ termWeights, wordWeights, renderWordChart }, { renderPyEditor }, { renderMindMap }] = await Promise.all([
  import('./wordchart.js' + VERSION),
  import('./pyeditor.js' + VERSION),
  import('./mindmap.js' + VERSION),
]);

const $ = (selector, root = document) => root.querySelector(selector);
const main = $('#main');
const tree = $('#tree');
const filterInput = $('#filter');
const notice = $('#notice');
const CHART = '_wordchart';
const PYTHON = '_python';
const MINDMAP = '_mindmap';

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

const PY_KEYWORDS = new Set(('False None True and as assert async await break case class continue def del elif else except ' +
  'finally for from global if import in is lambda match nonlocal not or pass raise return try while with yield').split(' '));

function highlightPython(code) {
  const token = /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|[rbfuRBFU]{0,2}"(?:\\.|[^"\\\n])*"|[rbfuRBFU]{0,2}'(?:\\.|[^'\\\n])*')|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_]\w*)/g;
  let out = '';
  let last = 0;
  let previous = '';
  let m;
  while ((m = token.exec(code))) {
    out += esc(code.slice(last, m.index));
    const text = m[0];
    if (m[1]) out += `<span class="c">${esc(text)}</span>`;
    else if (m[2]) out += `<span class="s">${esc(text)}</span>`;
    else if (m[3]) out += `<span class="n">${text}</span>`;
    else if (PY_KEYWORDS.has(text)) out += `<span class="k">${text}</span>`;
    else if (previous === 'def' || previous === 'class') out += `<span class="f">${text}</span>`;
    else out += text;
    previous = m[4] ? text : '';
    last = token.lastIndex;
  }
  return out + esc(code.slice(last));
}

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
  return first
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(WEB_LINK, '$1')
    .replace(/[`*]/g, '')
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

function renderTree() {
  const query = state.filter.trim().toLowerCase();
  $('#chart-link').classList.toggle('current', currentSlug() === CHART);
  $('#python-link')?.classList.toggle('current', currentSlug() === PYTHON);
  $('#mindmap-link')?.classList.toggle('current', currentSlug() === MINDMAP);
  paintFoldButton();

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

function renderHome() {
  document.title = 'pyterms';
  const terms = state.data.terms;
  const recent = [...terms]
    .sort((a, b) => (b.added || '').localeCompare(a.added || '') || byName(a, b))
    .slice(0, 15);
  main.innerHTML = `<section class="home">
    <h1>pyterms</h1>
    <p class="lead">A plain dictionary of Python and computer science terms.</p>
    <p class="meta">${terms.length} ${terms.length === 1 ? 'term' : 'terms'}</p>
    ${recent.length ? `<h2>Recently added</h2>
    <ul class="index">${recent.map((t) => `<li>${linkTo(t)}<span>${esc(summary(t))}</span></li>`).join('')}</ul>` : ''}
  </section>`;
}

function renderMissing(slug) {
  document.title = 'pyterms';
  main.innerHTML = `<section>
    <h1>${esc(slug)}</h1>
    <p class="meta">There is no entry for this yet.</p>
    ${state.edit ? `<p class="meta"><button type="button" data-missing="${esc(slug)}">Add it</button></p>` : ''}
  </section>`;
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
  const meta = term.met_in ? `First met in: ${metIn}` : '';
  const body = term.body.trim()
    ? renderMarkdown(term.body)
    : `<p class="muted">${state.edit ? 'No definition yet. Use Edit to write one.' : 'Not written yet.'}</p>`;

  main.innerHTML = `<article class="entry">
    ${term.folder ? `<p class="crumb">${esc(term.folder.split('/').join(' / '))}</p>` : ''}
    <div class="entry-head">
      <h1>${esc(term.term)}</h1>
      ${state.edit ? '<button type="button" data-edit>Edit</button>' : ''}
    </div>
    ${term.aliases.length ? `<p class="aka">Also called ${term.aliases.map(esc).join(', ')}</p>` : ''}
    <div class="body">${body}</div>
    ${rels ? `<dl class="rels">${rels}</dl>` : ''}
    ${meta ? `<p class="meta">${meta}</p>` : ''}
  </article>`;
}

const folderOptions = (selected) =>
  ['', ...state.data.folders]
    .map((f) => `<option value="${esc(f)}"${f === selected ? ' selected' : ''}>${f ? esc(f) : 'No folder'}</option>`)
    .join('');

function renderEditor(term) {
  document.title = `Editing ${term.term} · pyterms`;
  const field = (label, name, value) =>
    `<label>${label}<input name="${name}" value="${esc(value)}" autocomplete="off"></label>`;

  main.innerHTML = `<form class="editor" data-slug="${esc(term.slug)}">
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
    <div class="actions">
      <button type="submit" class="primary">Save</button>
      <button type="button" data-cancel>Cancel</button>
      <button type="button" class="danger right" data-delete>Delete</button>
    </div>
  </form>`;
  $(term.body.trim() ? 'input[name="term"]' : 'textarea', main).focus();
}

function renderChart() {
  document.title = 'Word chart · pyterms';
  const mode = state.chartMode;
  main.innerHTML = `<section class="chart">
    <div class="entry-head">
      <h1>Word chart</h1>
      <div class="seg" role="group" aria-label="What to chart">
        <button type="button" data-chart="terms" aria-pressed="${mode === 'terms'}">Terms</button>
        <button type="button" data-chart="words" aria-pressed="${mode === 'words'}">All words</button>
      </div>
    </div>
    <p class="meta" id="chart-note"></p>
    <div id="chart" class="wc"></div>
  </section>`;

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

function renderMain() {
  const slug = currentSlug();
  if (slug === CHART) return renderChart();
  if (slug === PYTHON) return renderPyEditor(main);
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

  const missing = target.closest('[data-missing]');
  if (missing && state.edit) createMissing(missing.dataset.missing);
});

main.addEventListener('submit', async (event) => {
  const form = event.target.closest('.editor');
  if (!form) return;
  event.preventDefault();
  const fields = new FormData(form);
  const payload = { slug: form.dataset.slug };
  for (const key of ['term', 'folder', 'body', 'builds_on', 'confused_with', 'aliases', 'met_in']) {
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

$('#chart-link').addEventListener('click', closeNav);
$('#python-link')?.addEventListener('click', closeNav);
$('#mindmap-link')?.addEventListener('click', closeNav);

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

  try {
    await loadData();
  } catch (error) {
    main.innerHTML = `<p class="muted">${esc(error.message)}</p>`;
    return;
  }
  render();
}

start();
