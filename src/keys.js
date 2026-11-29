/* Scroll keyframes. f = fractional section index (section i spans f in [i, i+1), viewport centre as reference).
   Partial keys carry previous values forward. Pure data + math, shared by scene, HUD and scroll. */

export const DEFAULTS = {
  pos: [0, 3.4, 26.5], look: [0, 5.0, 0], db: 68, wave: 0.55, fog: 0.0055, noise: 1, dawn: 0.35, wall: 0,
};

const RAW = [
  { f: 0.5 },
  { f: 1.1, pos: [0, 2.6, 22], look: [0, 4.6, 0], db: 64, wave: 0.45 },
  { f: 1.5, db: 62 },
  { f: 1.9, pos: [0, 2.4, 17], look: [0, 4.3, 0], wave: 0.38, fog: 0.006, noise: 0.85 },
  { f: 2.1, pos: [0, 2.0, 14.5] },
  { f: 2.6, pos: [8, 2.4, 15], look: [-0.5, 3.2, 0], db: 55, wave: 0.28, noise: 0.7 },
  { f: 2.85, wall: 0 },
  { f: 3.1, pos: [3.2, 2.2, 16.5], look: [2.0, 2.0, 7.5], db: 49, wall: 1, wave: 0.25, noise: 0.6 },
  { f: 3.9, pos: [3.2, 2.2, 16.5], look: [2.0, 2.0, 7.5], wall: 1 },
  { f: 4.25, wall: 0 },
  { f: 4.5, pos: [-6, 1.4, 16], look: [0.5, 3.1, 0], db: 44, wave: 0.18, noise: 0.5, fog: 0.0065 },
  { f: 5.5, pos: [-10, 2.8, 15], look: [0, 3.0, 0], db: 40, wave: 0.12, noise: 0.4 },
  { f: 6.1, pos: [8, 2.0, 18], look: [0, 3.0, 0], db: 31, dawn: 1, wave: 0.08, noise: 0.3, fog: 0.006 },
  { f: 6.9, pos: [0, 1.8, 16], look: [0, 3.2, 0], db: 21, dawn: 0.0, wave: 0.02, noise: 0.15, fog: 0.007 },
  { f: 7.5, pos: [0, 2.0, 1.6], look: [0, 1.9, 20], db: 25, dawn: 0.05, wave: 0, noise: 0.1, fog: 0.008 },
  { f: 8.5, pos: [-1.5, 2.0, 1.4], look: [1, 1.8, 20], noise: 0.08 },
  { f: 9.5, pos: [1.5, 2.0, 1.2], look: [-1, 1.8, 20], noise: 0.06 },
  { f: 10.5, pos: [0, 2.0, 2.4], look: [0, 1.7, 20], noise: 0.04 },
];

export const KEYS = (() => {
  let prev = { ...DEFAULTS };
  return RAW.map((k) => (prev = { ...prev, ...k }));
})();

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpV = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

export function sample(f, out = {}) {
  const ks = KEYS;
  if (f <= ks[0].f) f = ks[0].f;
  let i = ks.length - 2;
  for (let n = 0; n < ks.length - 1; n++) if (f < ks[n + 1].f) { i = n; break; }
  const a = ks[i], b = ks[i + 1];
  const t = f >= b.f ? 1 : smooth((f - a.f) / (b.f - a.f));
  for (const k of Object.keys(DEFAULTS)) {
    out[k] = Array.isArray(a[k]) ? lerpV(a[k], b[k], t) : lerp(a[k], b[k], t);
  }
  return out;
}

/** Exploded wall state for the Methode chapter (section 3). */
export function methodState(f) {
  const l = f - 3;
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const explode = l < 0 || l > 1 ? 0 : ss(0.08, 0.26, l) - ss(0.84, 0.98, l);
  const step = l < 0.2 || l > 1 ? -1 : Math.min(3, Math.floor((l - 0.2) / 0.16));
  return { explode, step };
}

/** Maps scroll position to f using section geometry. */
export function scrollToF(y, vh, tops, heights) {
  const c = y + vh * 0.5;
  for (let i = tops.length - 1; i >= 0; i--) {
    if (c >= tops[i]) return i + Math.min(1, (c - tops[i]) / heights[i]);
  }
  return 0;
}
