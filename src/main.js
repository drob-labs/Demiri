import './style.css';
import gsap from 'gsap';
import { initI18n } from './i18n.js';
import { initScroll } from './scroll.js';
import { initHud } from './hud.js';
import { initDrawer } from './drawer.js';
import { initConsent } from './consent.js';
import { Ambience } from './audio.js';
import { Scene3D, webglAvailable } from './scene.js';

const t = initI18n();
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const audio = new Ambience();
const hud = initHud(t, audio);

let scene = null;
const canvas = document.getElementById('webgl-canvas');
if (webglAvailable()) {
  try { scene = new Scene3D(canvas, { reduced }); } catch (e) { console.warn('WebGL init failed', e); scene = null; }
}
if (!scene) { document.documentElement.classList.add('no-webgl'); canvas.remove(); }

let f = 0.5;
const { lenis } = initScroll({
  reduced,
  scene,
  onProgress: (v) => {
    f = v;
    hud.update(v);
    scene?.setF(v);
    if (reduced && scene) scene.renderOnce();
  },
});
initDrawer(t, lenis);
initConsent();

if (scene && !reduced) {
  let last = performance.now();
  gsap.ticker.add((time) => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    scene.render(dt, time);
  });
  document.addEventListener('visibilitychange', () => {
    scene.setRunning(!document.hidden);
    last = performance.now();
  });
} else if (scene) {
  scene.renderOnce();
}

if (import.meta.env.DEV) window.__scene = scene; // dev only: used to capture the OG image
