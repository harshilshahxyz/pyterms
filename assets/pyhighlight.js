// Python syntax colouring for code blocks, the step player and cards.

export const esc = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PY_KEYWORDS = new Set(('False None True and as assert async await break case class continue def del elif else except ' +
  'finally for from global if import in is lambda match nonlocal not or pass raise return try while with yield').split(' '));

export function highlightPython(code) {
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

export const codeHtml = (code) => `<pre><code>${highlightPython(code)}</code></pre>`;
