// The step player: the reusable part of every visualization.
//
// A trace is { code: { lines: [...] }, frames: [...] } where each frame is
//   { line, note, vars: [[name, text]], rows, hold }
// line is the active line of code (1-based), note says in plain English what happens,
// vars are the variables at that moment and rows/hold are the picture. Anything that can
// produce frames (a list method, a search, a sort, a recursion) gets play, pause, step
// forwards and backwards, restart and speed for free. Pass draw(frame) to draw other pictures.

import { highlightPython, esc } from './pyhighlight.js?v=52c361b6';
import { rowsHtml, holdHtml } from './listdraw.js?v=52c361b6';

const SPEEDS = [0.5, 1, 2, 4];
const BASE_DELAY = 1100;
const SPEED_KEY = 'pyterms.speed';

function savedSpeed() {
  try { return Number(localStorage.getItem(SPEED_KEY)) || 1; } catch { return 1; }
}

export function defaultDraw(frame) {
  return `<div class="pic-rows">${rowsHtml(frame.rows || [], { neg: false })}</div>${holdHtml(frame.hold)}`;
}

export function mountPlayer(el, trace, { draw = defaultDraw, title = '', autoplay = false } = {}) {
  const frames = trace.frames || [];
  const lines = (trace.code && trace.code.lines) || [];
  let at = 0;
  let timer = null;
  let speed = savedSpeed();

  el.innerHTML = `<div class="player" tabindex="0" aria-label="Step-by-step player">
    ${title ? `<p class="pl-title">${esc(title)}</p>` : ''}
    <div class="pl-bar">
      <button type="button" data-pl="restart" title="Back to the start (Home)">Restart</button>
      <button type="button" data-pl="prev" title="Previous step (←)">← Back</button>
      <button type="button" data-pl="play" class="primary pl-play" title="Play or pause (Space)">Play</button>
      <button type="button" data-pl="next" title="Next step (→)">Next →</button>
      <input class="pl-scrub" type="range" min="0" max="${Math.max(0, frames.length - 1)}" value="0" aria-label="Step">
      <span class="pl-count" aria-live="polite"></span>
      <label class="pl-speed">Speed <select aria-label="Speed">${SPEEDS.map((s) => `<option value="${s}"${s === speed ? ' selected' : ''}>${s}×</option>`).join('')}</select></label>
    </div>
    <pre class="pl-code" aria-label="How Python does it">${lines.map((line, i) => `<span class="pl-line" data-line="${i + 1}"><span class="ln">${i + 1}</span>${highlightPython(line) || ' '}</span>`).join('')}</pre>
    <p class="pl-vars" aria-label="Variables"></p>
    <div class="pl-pic"></div>
    <p class="pl-note"></p>
  </div>`;

  const root = el.querySelector('.player');
  const find = (s) => root.querySelector(s);
  const playBtn = find('[data-pl="play"]');

  function show() {
    const frame = frames[at];
    if (!frame) {
      find('.pl-note').textContent = 'Nothing to step through.';
      return;
    }
    root.querySelectorAll('.pl-line.on').forEach((n) => n.classList.remove('on'));
    const line = root.querySelector(`.pl-line[data-line="${frame.line}"]`);
    if (line) {
      line.classList.add('on');
      const code = find('.pl-code');
      if (line.offsetTop < code.scrollTop || line.offsetTop > code.scrollTop + code.clientHeight - 24) code.scrollTop = line.offsetTop - 30;
    }
    find('.pl-vars').innerHTML = frame.vars && frame.vars.length
      ? `<span class="pl-label">Variables</span>${frame.vars.map(([k, v]) => `<code class="pl-var"><span>${esc(k)}</span> = ${esc(v)}</code>`).join('')}`
      : '<span class="pl-label">No variables yet</span>';
    find('.pl-pic').innerHTML = draw(frame);
    find('.pl-note').textContent = frame.note;
    find('.pl-count').textContent = `Step ${at + 1} of ${frames.length}`;
    find('.pl-scrub').value = String(at);
    find('[data-pl="prev"]').disabled = at === 0;
    find('[data-pl="next"]').disabled = at >= frames.length - 1;
    playBtn.textContent = timer ? 'Pause' : at >= frames.length - 1 ? 'Replay' : 'Play';
  }

  function stop() {
    clearTimeout(timer);
    timer = null;
  }

  function tick() {
    if (!root.isConnected) return stop();
    if (at >= frames.length - 1) {
      stop();
      return show();
    }
    at += 1;
    show();
    timer = setTimeout(tick, BASE_DELAY / speed);
  }

  function play() {
    if (timer) return pause();
    if (at >= frames.length - 1) at = 0;
    timer = setTimeout(tick, BASE_DELAY / speed / 2);
    show();
  }

  function pause() {
    stop();
    show();
  }

  function go(i) {
    stop();
    at = Math.max(0, Math.min(frames.length - 1, i));
    show();
  }

  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-pl]');
    if (!button) return;
    const act = button.dataset.pl;
    if (act === 'play') play();
    if (act === 'prev') go(at - 1);
    if (act === 'next') go(at + 1);
    if (act === 'restart') go(0);
  });
  find('.pl-scrub').addEventListener('input', (event) => go(Number(event.target.value)));
  find('.pl-speed select').addEventListener('change', (event) => {
    speed = Number(event.target.value) || 1;
    try { localStorage.setItem(SPEED_KEY, String(speed)); } catch { /* fine */ }
  });
  root.addEventListener('keydown', (event) => {
    if (event.target.matches('input, select, textarea') && event.target.type !== 'range') return;
    if (event.key === 'ArrowRight') { event.preventDefault(); go(at + 1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); go(at - 1); }
    else if (event.key === ' ' && !event.target.matches('button')) { event.preventDefault(); play(); }
    else if (event.key === 'Home') { event.preventDefault(); go(0); }
    else if (event.key === 'End') { event.preventDefault(); go(frames.length - 1); }
  });

  show();
  if (autoplay) play();
  return {
    go,
    destroy() { stop(); },
    get stopped() { return !timer; },
  };
}
