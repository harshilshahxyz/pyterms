// The Python editor page: a code box on top and a shell underneath, like Thonny.
// The Python itself runs in assets/pyworker.js, inside the visitor's own browser.

const START = '# Write Python here, then press Run (Cmd or Ctrl + Enter).\nprint("Hello from pyterms")\n';
const KEEP = 120000; // characters of shell output kept on screen
const STORE = 'pyterms.code';

const esc = (text) => String(text).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const state = {
  code: null,
  parts: [],        // the shell so far: [{ kind: 'out' | 'err' | 'note' | 'wait' | 'echo', text }]
  size: 0,
  worker: null,
  status: 'off',    // off, loading, idle, running, asking, failed
  queued: false,    // Run was pressed while Python was still loading
  more: false,      // the shell is part-way through a multi-line statement
  ask: '',          // the question input() is waiting on
  history: [],
  at: 0,
  focusShell: false,
  scheduled: false,
  view: null,       // the page's elements while the editor is on screen
};

// ---------- shell text ----------

function append(kind, text) {
  if (!text) return;
  const last = state.parts[state.parts.length - 1];
  if (last && last.kind === kind) last.text += text;
  else state.parts.push({ kind, text });
  state.size += text.length;
  while (state.size > KEEP * 1.25 && state.parts.length) {
    const first = state.parts[0];
    const extra = state.size - KEEP;
    if (first.text.length <= extra) {
      state.size -= first.text.length;
      state.parts.shift();
    } else {
      first.text = first.text.slice(extra);
      state.size -= extra;
    }
  }
  schedule();
}

// A line from the editor itself. It starts a new line first when the last output did not end one.
// 'wait' lines are temporary: they disappear once Python has loaded.
function note(text, kind = 'note') {
  const last = state.parts[state.parts.length - 1];
  append(kind, (last && !last.text.endsWith('\n') ? '\n' : '') + text);
}

function clearWaiting() {
  state.parts = state.parts.filter((part) => part.kind !== 'wait');
  state.size = state.parts.reduce((total, part) => total + part.text.length, 0);
}

function schedule() {
  if (state.scheduled) return;
  state.scheduled = true;
  requestAnimationFrame(paint);
}

function paint() {
  state.scheduled = false;
  const view = state.view;
  if (!view || !view.out.isConnected) return;
  const { status } = state;
  const typing = status === 'idle' || status === 'asking';
  view.out.innerHTML = state.parts.map((part) => `<span class="${part.kind}">${esc(part.text)}</span>`).join('');
  view.line.hidden = !typing;
  view.prompt.textContent = status === 'asking' ? state.ask : state.more ? '... ' : '>>> ';
  view.run.disabled = status === 'running' || status === 'asking' || status === 'failed';
  view.stop.disabled = !(status === 'running' || status === 'asking');
  view.shell.scrollTop = view.shell.scrollHeight;
  if (typing && state.focusShell) {
    state.focusShell = false;
    view.input.focus();
  }
}

// ---------- Python ----------

function boot() {
  state.status = 'loading';
  state.more = false;
  note('Loading Python…\n', 'wait');
  let worker;
  try {
    // Same ?v= stamp as this file, so a new version of the worker is never served from an old cache.
    worker = new Worker(new URL('./pyworker.js' + new URL(import.meta.url).search, import.meta.url), { type: 'module' });
  } catch {
    return failed();
  }
  worker.onmessage = (event) => worker === state.worker && onMessage(event.data);
  worker.onerror = () => worker === state.worker && failed();
  state.worker = worker;
}

function failed() {
  state.status = 'failed';
  clearWaiting();
  append('err', 'Python could not be loaded. Check your connection, then reload the page.\n');
}

function onMessage(data) {
  if (data.type === 'output') data.parts.forEach((part) => append(part.kind, part.text));

  if (data.type === 'ready') {
    clearWaiting();
    note(`Python ${data.python}\n`);
    state.status = 'idle';
    if (state.queued) run();
  }

  if (data.type === 'ask') {
    // Everything up to the last line break is ordinary output; the rest is the question.
    const cut = data.prompt.lastIndexOf('\n') + 1;
    append('out', data.prompt.slice(0, cut));
    state.ask = data.prompt.slice(cut);
    state.status = 'asking';
    state.focusShell = true;
  }

  if (data.type === 'done') {
    state.more = data.more;
    state.status = 'idle';
  }

  if (data.type === 'failed') failed();
  schedule();
}

function run() {
  if (state.status === 'loading') {
    if (!state.queued) note('Your code will run as soon as Python is ready.\n', 'wait');
    state.queued = true;
    return;
  }
  if (state.status !== 'idle') return;
  state.queued = false;
  note('>>> %Run\n');
  state.more = false;
  state.status = 'running';
  state.worker.postMessage({ type: 'run', code: state.code });
  schedule();
}

// Ending the worker is the only sure way to stop an endless loop. A new one starts straight away.
function stop() {
  if (state.status !== 'running' && state.status !== 'asking') return;
  state.worker.terminate();
  state.ask = '';
  state.queued = false;
  note('Stopped.\n');
  boot();
}

function enter(text) {
  if (state.status === 'asking') {
    append('out', state.ask);
    append('echo', text + '\n');
    state.ask = '';
    state.worker.postMessage({ type: 'input', text });
  } else if (state.status === 'idle') {
    append('echo', (state.more ? '... ' : '>>> ') + text + '\n');
    if (text.trim() && state.history[state.history.length - 1] !== text) state.history.push(text);
    state.at = state.history.length;
    state.worker.postMessage({ type: 'line', text });
  } else {
    return;
  }
  state.status = 'running';
  state.focusShell = true;
  schedule();
}

// ---------- the code box ----------

function saved() {
  try { return localStorage.getItem(STORE); } catch { return null; }
}

function changed() {
  const { code, gutter } = state.view;
  state.code = code.value;
  try { localStorage.setItem(STORE, state.code); } catch { /* fine */ }
  const lines = state.code.split('\n').length;
  if (gutter.dataset.lines !== String(lines)) {
    gutter.dataset.lines = lines;
    gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
  }
}

// Typing through the browser's own command keeps undo working.
function type(code, text) {
  if (!document.execCommand('insertText', false, text)) code.setRangeText(text, code.selectionStart, code.selectionEnd, 'end');
  changed();
}

function codeKeys(event) {
  const code = event.target;
  const start = code.selectionStart;
  const before = code.value.slice(code.value.lastIndexOf('\n', start - 1) + 1, start);
  const plain = !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey;

  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault();
    run();
  } else if (event.key === 'Tab' && plain) {
    event.preventDefault();
    type(code, '    ');
  } else if (event.key === 'Enter' && plain) {
    // Keep the current indentation, and go one level deeper after a line ending in a colon.
    const indent = before.match(/^[ \t]*/)[0] + (/:\s*(#.*)?$/.test(before) ? '    ' : '');
    if (indent) {
      event.preventDefault();
      type(code, '\n' + indent);
    }
  } else if (event.key === 'Backspace' && plain && start === code.selectionEnd && before && !before.trim() && before.length % 4 === 0) {
    // In the indentation, Backspace steps back a whole level.
    event.preventDefault();
    code.setSelectionRange(start - 4, start);
    if (!document.execCommand('delete')) code.setRangeText('', start - 4, start, 'end');
    changed();
  }
}

function shellKeys(event) {
  const input = event.target;
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault();
    run();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    const text = input.value;
    input.value = '';
    enter(text);
  } else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && state.status === 'idle' && state.history.length) {
    event.preventDefault();
    state.at = Math.max(0, Math.min(state.history.length, state.at + (event.key === 'ArrowUp' ? -1 : 1)));
    input.value = state.history[state.at] || '';
  }
}

// Save the code box as a .py file. Chrome and Edge show a real "Save as" window;
// other browsers download main.py to the usual downloads folder.
async function save() {
  const text = state.code.endsWith('\n') ? state.code : state.code + '\n';
  if (window.showSaveFilePicker) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: 'main.py',
        types: [{ description: 'Python file', accept: { 'text/x-python': ['.py'] } }],
      });
      const file = await handle.createWritable();
      await file.write(text);
      await file.close();
      return note(`Saved ${handle.name}\n`);
    } catch (error) {
      if (error.name === 'AbortError') return; // the window was closed without saving
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/x-python' }));
  link.download = 'main.py';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  note('Downloaded main.py\n');
}

// ---------- the page ----------

export function renderPyEditor(main) {
  document.title = 'Python editor · pyterms';
  if (state.code === null) state.code = saved() ?? START;

  main.innerHTML = `<section class="py">
    <h1>Python editor</h1>
    <div class="py-side">
      <button type="button" class="primary" data-py="run">Run</button>
      <button type="button" data-py="stop" disabled>Stop</button>
      <button type="button" data-py="clear">Clear shell</button>
      <button type="button" data-py="save">Save as .py</button>
      <span class="py-hint">Cmd/Ctrl + Enter runs</span>
    </div>
    <div class="py-pane py-edit">
      <pre class="py-gutter" aria-hidden="true"></pre>
      <textarea class="py-code" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Python code"></textarea>
    </div>
    <div class="py-label">Shell</div>
    <div class="py-pane py-shell">
      <pre class="py-out" aria-live="polite"></pre>
      <div class="py-line" hidden>
        <span class="py-prompt"></span>
        <input class="py-in" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Shell input">
      </div>
    </div>
  </section>`;

  const find = (selector) => main.querySelector(selector);
  const view = (state.view = {
    code: find('.py-code'),
    gutter: find('.py-gutter'),
    shell: find('.py-shell'),
    out: find('.py-out'),
    line: find('.py-line'),
    prompt: find('.py-prompt'),
    input: find('.py-in'),
    run: find('[data-py="run"]'),
    stop: find('[data-py="stop"]'),
  });

  view.code.value = state.code;
  changed();
  view.code.addEventListener('input', changed);
  view.code.addEventListener('keydown', codeKeys);
  view.code.addEventListener('scroll', () => { view.gutter.scrollTop = view.code.scrollTop; });
  view.input.addEventListener('keydown', shellKeys);
  view.run.addEventListener('click', run);
  view.stop.addEventListener('click', stop);
  find('[data-py="save"]').addEventListener('click', save);
  find('[data-py="clear"]').addEventListener('click', () => {
    state.parts = [];
    state.size = 0;
    schedule();
  });
  // Clicking anywhere in the shell puts the cursor on its input line, unless text is being selected.
  view.shell.addEventListener('mouseup', () => {
    if (window.getSelection().isCollapsed && !view.line.hidden) view.input.focus();
  });

  if (state.status === 'off') boot();
  paint();
}
