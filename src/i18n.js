import { content } from '../content.js';
import { renderBody } from './render.js';

export function getLang() {
  let l = 'de';
  try { l = localStorage.getItem('lang') || 'de'; } catch { /* ignore */ }
  const q = new URLSearchParams(location.search).get('lang');
  if (q && content[q]) l = q;
  return content[l] ? l : 'de';
}

/** German is pre-rendered at build time. For other languages, re-render the shell before anything binds to it. */
export function initI18n() {
  const lang = getLang();
  const t = content[lang];
  document.documentElement.lang = lang;
  if (lang !== 'de') {
    document.getElementById('app').innerHTML = renderBody(t);
    document.title = t.meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.meta.description);
  }
  document.documentElement.classList.remove('booting');
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    try { localStorage.setItem('lang', b.dataset.lang); } catch { /* ignore */ }
    location.href = location.pathname + location.hash.replace(/^#anfrage$/, '');
  });
  return t;
}
