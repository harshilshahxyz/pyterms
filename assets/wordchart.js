// Word chart: works out how much each word is used, then packs the words
// around the centre, biggest first. Nothing here runs until the chart is opened.

const STOP = new Set((
  'a about above after again all also am an and any are as at be because been before being below between both but by ' +
  'can could did do does doing down during each either else few for from further get gets had has have having he her here ' +
  'hers him his how i if in into is it its itself just like may me might more most much must my no nor not now of off on ' +
  'once one only or other our out over own same she should so some such than that the their them then there these they ' +
  'this those through to too under until up use used uses using very was way we were what when whatever where which while ' +
  "who why will with without would you your yours it's that's don't doesn't isn't can't won't e.g i.e etc"
).split(' '));

const WORD_CHAR = 'A-Za-z0-9_';
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const WIKI_LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
const CODE_BLOCK = /```[\s\S]*?(```|$)/g;

// The prose of a definition: code blocks dropped, markdown marks removed.
function prose(body, keepLinks = true) {
  return body
    .replace(CODE_BLOCK, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(WIKI_LINK, (_, ref, label) => (keepLinks ? label || ref : ' '))
    .replace(/\[([^\]]+)\]\((?:[^()\s]|\([^()\s]*\))*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[`*#]/g, ' ');
}

// Every term, sized by how often other entries use it. A term counts once for
// existing, once for each entry that lists or links it, and once for each time
// its name shows up in another definition. Terms that are only mentioned
// (not written yet) come back with slug null.
export function termWeights(terms, resolve, slugify) {
  const items = new Map();
  for (const term of terms) items.set(term.slug, { text: term.term, weight: 1, slug: term.slug });

  const bump = (ref, from) => {
    const target = resolve(ref);
    if (target) {
      if (target.slug !== from.slug) items.get(target.slug).weight += 1;
      return;
    }
    const key = '?' + slugify(ref);
    if (!items.has(key)) items.set(key, { text: ref.trim(), weight: 0, slug: null });
    items.get(key).weight += 1;
  };

  for (const term of terms) {
    for (const ref of [...term.builds_on, ...term.confused_with]) bump(ref, term);
    for (const match of term.body.replace(CODE_BLOCK, ' ').matchAll(WIKI_LINK)) bump(match[1], term);
  }

  for (const target of terms) {
    const names = [target.term, ...target.aliases].filter(Boolean).map(escapeRe).join('|');
    const pattern = new RegExp(`(^|[^${WORD_CHAR}])(?:${names})(?:e?s)?(?![${WORD_CHAR}])`, 'gi');
    for (const other of terms) {
      if (other === target) continue;
      const found = prose(other.body, false).match(pattern);
      if (found) items.get(target.slug).weight += found.length;
    }
  }
  return [...items.values()];
}

// The most used words across every definition, like a classic word cloud.
export function wordWeights(terms, limit = 120) {
  const counts = new Map();
  for (const term of terms) {
    for (const raw of prose(term.body).toLowerCase().match(/[a-z_][a-z0-9_']*/g) || []) {
      const word = raw.replace(/^'+|'+$/g, '');
      if (word.length < 3 || STOP.has(word)) continue;
      counts.set(word, (counts.get(word) || 0) + 1);
    }
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([text, weight]) => ({ text, weight }));
}

// A small seeded random so the same words always land in the same places.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// Draw the chart into `el`.
// words: [{ text, weight, href?, muted?, missing?, title? }]
export function renderWordChart(el, words) {
  if (!words.length) {
    el.innerHTML = '<p class="meta">Nothing to chart yet.</p>';
    return;
  }

  const sorted = [...words].sort((a, b) => b.weight - a.weight || a.text.localeCompare(b.text));
  const most = sorted[0].weight;
  const least = sorted[sorted.length - 1].weight;
  const BIG = 64;
  const SMALL = 15;
  const sizeOf = (weight) => (most === least ? 30 : Math.round(SMALL + (BIG - SMALL) * Math.sqrt((weight - least) / (most - least))));

  const family = getComputedStyle(el).fontFamily;
  const pen = document.createElement('canvas').getContext('2d');
  const random = seeded(7);
  const GAP = 3;
  const WIDEN = 1.9; // the cloud is wider than it is tall
  const placed = [];

  for (const [index, word] of sorted.entries()) {
    const size = sizeOf(word.weight);
    pen.font = `600 ${size}px ${family}`;
    const measured = pen.measureText(word.text);
    const width = Math.ceil(measured.width);
    const up = Math.ceil(measured.actualBoundingBoxAscent || size * 0.8);
    const down = Math.ceil(measured.actualBoundingBoxDescent || size * 0.2);
    const upright = index > 0 && random() < 0.2;
    const w = (upright ? up + down : width) + GAP * 2;
    const h = (upright ? width : up + down) + GAP * 2;

    // Walk outwards along a spiral until the word fits.
    let angle = random() * Math.PI * 2;
    let radius = 0;
    let box;
    for (let step = 0; step < 6000; step += 1) {
      box = { x: Math.cos(angle) * radius * WIDEN - w / 2, y: Math.sin(angle) * radius - h / 2, w, h };
      if (!placed.some((other) => overlaps(other, box))) break;
      angle += 0.35;
      radius += 0.5;
    }
    placed.push({ ...box, word, size, width, up, down, upright });
  }

  const left = Math.min(...placed.map((p) => p.x));
  const top = Math.min(...placed.map((p) => p.y));
  const right = Math.max(...placed.map((p) => p.x + p.w));
  const bottom = Math.max(...placed.map((p) => p.y + p.h));
  const fix = (n) => Number(n.toFixed(1));

  const marks = placed.map((p) => {
    const cx = fix(p.x + p.w / 2);
    const cy = fix(p.y + p.h / 2);
    const turn = p.upright ? ' rotate(-90)' : '';
    const cls = p.word.muted ? ' class="muted"' : '';
    const missing = p.word.missing ? ` data-missing="${escapeHtml(p.word.missing)}"` : '';
    const title = p.word.title ? `<title>${escapeHtml(p.word.title)}</title>` : '';
    const text = `<text transform="translate(${cx} ${cy})${turn}" x="${fix(-p.width / 2)}" y="${fix((p.up - p.down) / 2)}" font-size="${p.size}"${cls}${missing}>${title}${escapeHtml(p.word.text)}</text>`;
    return p.word.href ? `<a href="${escapeHtml(p.word.href)}">${text}</a>` : text;
  });

  const width = Math.ceil(right - left);
  const height = Math.ceil(bottom - top);
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fix(left)} ${fix(top)} ${width} ${height}" width="100%" style="max-width:${width}px" aria-label="Word chart">${marks.join('')}</svg>`;
}
