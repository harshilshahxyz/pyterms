// Page building blocks shared by every page: the path bar at the top, panels with a header
// strip, and the right-hand rail.
//
//   page({ crumbs, actions, main, rail })
//   panel(title, body, { more, flush })
//   list(items)    items: [{ href, text, n, current, muted }]

import { esc } from './pyhighlight.js?v=52c361b6';

const HOME_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M2 7.5 8 2.5l6 5M3.5 6.5V13.5h3.5V10h2v3.5h3.5V6.5"/></svg>';

// crumbs: [[label, href], ...]; the last one is where you are. actions: HTML (links or buttons).
export function bar(crumbs = [], actions = '') {
  const path = crumbs.map(([label, href], i) => {
    const last = i === crumbs.length - 1;
    const text = esc(label);
    return `<span class="sep">/</span>${href && !last ? `<a href="${href}">${text}</a>` : `<span class="here">${text}</span>`}`;
  }).join('');
  return `<div class="bar">
    <nav class="crumbs" aria-label="Where you are"><a class="home" href="#/" title="Home" aria-label="Home">${HOME_ICON}</a>${path}</nav>
    ${actions ? `<div class="bar-actions">${actions}</div>` : ''}
  </div>`;
}

export function panel(title, body, { more = '', flush = false, cls = '' } = {}) {
  return `<section class="panel${cls ? ' ' + cls : ''}">
    <h2 class="panel-h"><span>${title}</span>${more ? `<span class="panel-more">${more}</span>` : ''}</h2>
    <div class="panel-b${flush ? ' flush' : ''}">${body}</div>
  </section>`;
}

export function list(items, { numbered = false, empty = 'Nothing yet.' } = {}) {
  if (!items.length) return `<p class="panel-empty">${empty}</p>`;
  const tag = numbered ? 'ol' : 'ul';
  return `<${tag} class="plist">${items.map((it) => {
    if (it.heading) return `<li class="plist-h">${esc(it.heading)}</li>`;
    const text = it.html || esc(it.text);
    const label = it.href ? `<a href="${it.href}"${it.title ? ` title="${esc(it.title)}"` : ''}>${text}</a>` : `<span>${text}</span>`;
    return `<li class="${[it.current ? 'current' : '', it.muted ? 'muted' : ''].join(' ').trim()}">${label}${it.n !== undefined && it.n !== '' ? `<span class="n">${it.n}</span>` : ''}</li>`;
  }).join('')}</${tag}>`;
}

export function page({ crumbs = [], actions = '', main = '', rail = '', cls = '' }) {
  return `<div class="page${rail ? ' has-rail' : ''}${cls ? ' ' + cls : ''}">
    ${bar(crumbs, actions)}
    <div class="page-grid">
      <div class="page-main">${main}</div>
      ${rail ? `<aside class="rail" aria-label="More on this page">${rail}</aside>` : ''}
    </div>
  </div>`;
}

// A thin progress bar: known well, learned, learning, out of total.
export function meter({ mature = 0, young = 0, learning = 0, total = 0 }, title = '') {
  const pct = (n) => (total ? (100 * n) / total : 0);
  return `<span class="bar-mini" title="${esc(title || `${mature + young} of ${total} learned`)}"><span class="b-mature" style="width:${pct(mature)}%"></span><span class="b-young" style="width:${pct(young)}%"></span><span class="b-learning" style="width:${pct(learning)}%"></span></span>`;
}
