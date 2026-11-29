import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { scrollToF } from './keys.js';

gsap.registerPlugin(ScrollTrigger);

/** Splits headings into words for line-reveal (yPercent 100 → 0). Each word clipped in its own mask. */
function splitWords(el) {
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const inner = [];
  text.split(/(\s+)/).forEach((tok) => {
    if (!tok.trim()) { el.append(' '); return; }
    const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
    const wi = document.createElement('span'); wi.className = 'wi'; wi.textContent = tok;
    w.append(wi); el.append(w); inner.push(wi);
  });
  return inner;
}

export function initScroll({ reduced, onProgress, scene }) {
  document.documentElement.classList.add('js');
  const sections = [...document.querySelectorAll('[data-chapter]')];
  let tops = [], heights = [];
  const measure = () => {
    const y = scrollY;
    tops = sections.map((s) => s.getBoundingClientRect().top + y);
    heights = sections.map((s) => s.offsetHeight);
  };
  measure();

  let lenis = null;
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Smoothed progress: ScrollTrigger scrub 1.2 drives proxy.p (0..1); f derived from section geometry.
  const proxy = { p: 0 };
  const max = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  if (!reduced) {
    gsap.to(proxy, { p: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 1.2, invalidateOnRefresh: true } });
  }
  const getF = () => scrollToF(reduced ? scrollY : proxy.p * max(), innerHeight, tops, heights);

  gsap.ticker.add(() => onProgress(reduced ? scrollToF(scrollY, innerHeight, tops, heights) : getF()));
  ScrollTrigger.addEventListener('refresh', measure);
  addEventListener('resize', () => { measure(); });
  addEventListener('load', () => { measure(); ScrollTrigger.refresh(); });

  /* anchor links through Lenis */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.hasAttribute('data-open-drawer')) return;
    const id = a.getAttribute('href').slice(1);
    const target = id === 'top' ? 0 : document.getElementById(id);
    if (target === null || target === undefined) return;
    e.preventDefault();
    lenis ? lenis.scrollTo(target, { duration: 1.6 }) : (target === 0 ? scrollTo(0, 0) : target.scrollIntoView());
    history.replaceState(null, '', id === 'top' ? location.pathname : `#${id}`);
  });

  if (reduced) return { lenis };

  /* heading line-reveals */
  document.querySelectorAll('.split').forEach((h) => {
    const words = splitWords(h);
    gsap.set(words, { yPercent: 105 });
    ScrollTrigger.create({
      trigger: h, start: 'top 88%', once: true,
      onEnter: () => gsap.to(words, { yPercent: 0, duration: 1.1, ease: 'power3.out', stagger: 0.05 }),
    });
  });

  /* generic reveals */
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 90%', once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.08 }),
  });
  // hero reveals immediately
  gsap.to('.hero [data-reveal]', { opacity: 1, y: 0, duration: 1.2, ease: 'power3.out', stagger: 0.12, delay: 0.5 });

  return { lenis };
}
