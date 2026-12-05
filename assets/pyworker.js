// Runs Python for the editor page. It uses Pyodide (Python compiled for the browser)
// and lives in a worker, off the page's own thread, so an endless loop never freezes
// the site: Stop simply ends this worker and the page starts a fresh one.

import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs';

// Output is collected and sent in small batches, so a program that prints
// thousands of lines does not flood the page with messages.
let pending = [];
let lastSend = 0;

function flush() {
  if (pending.length) self.postMessage({ type: 'output', parts: pending });
  pending = [];
  lastSend = Date.now();
}

function writer(kind) {
  const decoder = new TextDecoder();
  return (bytes) => {
    const text = decoder.decode(bytes, { stream: true });
    const last = pending[pending.length - 1];
    if (last && last.kind === kind) last.text += text;
    else pending.push({ kind, text });
    if (Date.now() - lastSend > 40) flush();
    return bytes.length;
  };
}

function send(type, data = {}) {
  flush();
  self.postMessage({ type, ...data });
}

// Python's input() calls this: ask the page for a line and wait for the answer.
let answer = null;
self.readLine = (prompt) =>
  new Promise((resolve) => {
    answer = resolve;
    send('ask', { prompt });
  });

const SETUP = `
import builtins, code, linecache, os, sys, traceback
os.environ["NO_COLOR"] = "1"
import js
from pyodide.ffi import can_run_sync, run_sync

sys.stdout.reconfigure(line_buffering=True)

def input(prompt=""):
    sys.stdout.flush()
    if not can_run_sync():
        raise RuntimeError("input() does not work in this browser yet. Try Chrome or Edge, or put the value in a variable.")
    return run_sync(js.readLine(str(prompt)))

builtins.input = input

_console = code.InteractiveConsole({"__name__": "__main__"})

def _run_file(source):
    """Run the editor's code in a fresh namespace, then leave it open for the shell."""
    global _console
    names = {"__name__": "__main__"}
    _console = code.InteractiveConsole(names)
    linecache.cache["<editor>"] = (len(source), None, source.splitlines(True), "<editor>")
    try:
        exec(compile(source, "<editor>", "exec"), names)
    except SystemExit:
        pass
    except BaseException as error:
        tb = error.__traceback__
        traceback.print_exception(type(error), error, tb.tb_next if tb else None)
    finally:
        sys.stdout.flush()
        sys.stderr.flush()

def _push_line(line):
    """Give the shell one line. True means the statement needs more lines."""
    try:
        return _console.push(line)
    except SystemExit:
        _console.resetbuffer()
        return False
    finally:
        sys.stdout.flush()
        sys.stderr.flush()
`;

let runFile;
let pushLine;

const ready = (async () => {
  const pyodide = await loadPyodide();
  pyodide.setStdout({ write: writer('out') });
  pyodide.setStderr({ write: writer('err') });
  pyodide.runPython(SETUP);
  runFile = pyodide.globals.get('_run_file');
  pushLine = pyodide.globals.get('_push_line');
  send('ready', { python: pyodide.runPython('sys.version.split()[0]') });
})();

ready.catch((error) => send('failed', { text: String((error && error.message) || error) }));

// Where the browser supports it, Python is entered in a way that lets input()
// pause the program while the page collects a line.
const canPause = typeof WebAssembly.Suspending === 'function';
const call = async (fn, arg) => (canPause && typeof fn.callPromising === 'function' ? fn.callPromising(arg) : fn(arg));

self.onmessage = async ({ data }) => {
  if (data.type === 'input') {
    const resolve = answer;
    answer = null;
    if (resolve) resolve(data.text);
    return;
  }
  let more = false;
  try {
    await ready;
    if (data.type === 'run') await call(runFile, data.code);
    if (data.type === 'line') more = Boolean(await call(pushLine, data.text));
  } catch (error) {
    pending.push({ kind: 'err', text: String((error && error.message) || error) + '\n' });
  }
  send('done', { more });
};
