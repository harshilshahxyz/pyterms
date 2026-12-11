// Real Python for checking: the same Pyodide worker the Python editor uses, started only the
// first time something asks for it. Simulations never depend on it; it is how you check them,
// and how written code (practice level 5) is graded.

const TIMEOUT = 8000;
const MARK = '\u0001PT';

let worker = null;
let ready = null;
let busy = Promise.resolve();
let status = 'off';           // off, loading, ready, failed
const listeners = new Set();

export const pythonStatus = () => status;
export function onPythonStatus(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function setStatus(next) {
  status = next;
  listeners.forEach((fn) => fn(next));
}

function start() {
  if (ready) return ready;
  setStatus('loading');
  ready = new Promise((resolve, reject) => {
    try {
      worker = new Worker(new URL('./pyworker.js' + new URL(import.meta.url).search, import.meta.url), { type: 'module' });
    } catch (error) {
      reject(error);
      return;
    }
    worker.onmessage = ({ data }) => {
      if (data.type === 'ready') resolve(data.python);
      if (data.type === 'failed') reject(new Error(data.text || 'Python could not be loaded.'));
    };
    worker.onerror = () => reject(new Error('Python could not be loaded. Check your connection.'));
  }).then((version) => {
    setStatus('ready');
    return version;
  }, (error) => {
    setStatus('failed');
    worker && worker.terminate();
    worker = null;
    ready = null;
    throw error;
  });
  return ready;
}

export const loadPython = () => start();

// Run code in a fresh namespace. Returns { out, err, error, value, timedOut }:
//   out    everything printed
//   error  'ValueError: ...' if the code raised, else ''
//   values { name: repr } for each name in `inspect`, read after the code ran
export async function runPython(code, { inspect = [], timeout = TIMEOUT } = {}) {
  const job = busy.then(() => runOne(code, inspect, timeout));
  busy = job.catch(() => {});
  return job;
}

async function runOne(code, inspect, timeout) {
  await start();
  const harness = [
    'import sys as __sys',
    `__src = ${JSON.stringify(code)}`,
    'try:',
    "    exec(compile(__src, '<your code>', 'exec'))",
    'except BaseException as __e:',
    `    print(${JSON.stringify(MARK + 'ERR')}, type(__e).__name__ + (': ' + str(__e) if str(__e) else ''))`,
    ...inspect.map((name) => `print(${JSON.stringify(MARK + 'VAL ' + name)}, repr(${name}) if ${JSON.stringify(name)} in dir() else ${JSON.stringify(MARK + 'MISSING')})`),
  ].join('\n');

  return new Promise((resolve) => {
    const parts = [];
    let done = false;
    const finish = (extra) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      worker && (worker.onmessage = null);
      resolve({ ...parse(parts.join('')), ...extra });
    };
    const timer = setTimeout(() => {
      // An endless loop: end this worker; the next run starts a fresh one.
      worker && worker.terminate();
      worker = null;
      ready = null;
      setStatus('off');
      finish({ timedOut: true, error: `Stopped after ${Math.round(timeout / 1000)} seconds. Is there an endless loop?` });
    }, timeout);
    worker.onmessage = ({ data }) => {
      if (data.type === 'output') data.parts.forEach((p) => parts.push(p.text));
      if (data.type === 'ask') worker.postMessage({ type: 'input', text: '' });
      if (data.type === 'done') finish({});
    };
    worker.postMessage({ type: 'run', code: harness });
  });
}

function parse(text) {
  const out = [];
  let error = '';
  const values = {};
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  for (const line of lines) {
    if (line.startsWith(MARK + 'ERR ')) error = line.slice(MARK.length + 4);
    else if (line.startsWith(MARK + 'VAL ')) {
      const rest = line.slice(MARK.length + 4);
      const space = rest.indexOf(' ');
      const value = rest.slice(space + 1);
      values[rest.slice(0, space)] = value === MARK + 'MISSING' ? null : value;
    } else out.push(line);
  }
  return { out: out.length ? out.join('\n') + '\n' : '', error, values };
}
