import { sample, methodState } from './keys.js';

/** Live telemetry HUD, chapter index, acoustic scale and method step highlighting. */
export function initHud(t, audio) {
  const dbEl = document.getElementById('db-value');
  const arrived = document.getElementById('db-arrived');
  const idxNum = document.getElementById('idx-num');
  const idxName = document.getElementById('idx-name');
  const idxDb = document.getElementById('idx-db');
  const state = {};
  let lastCh = -1;
  let lastDb = -1;

  /* sound toggle (opt-in) */
  const btn = document.getElementById('sound-toggle');
  btn?.addEventListener('click', async () => {
    if (!audio.on) {
      if (await audio.start()) { btn.setAttribute('aria-pressed', 'true'); btn.textContent = btn.dataset.on; }
    } else { audio.stop(); btn.setAttribute('aria-pressed', 'false'); btn.textContent = btn.dataset.off; }
  });

  /* acoustic scale */
  const tabs = [...document.querySelectorAll('.scale-step')];
  const sDb = document.getElementById('scale-db'), sLabel = document.getElementById('scale-label'), sText = document.getElementById('scale-text'), meter = document.getElementById('scale-meter');
  const select = (i) => {
    const s = t.gemessen.steps[i];
    tabs.forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
    sDb.textContent = s.db; sLabel.textContent = s.label; sText.textContent = s.text;
    meter.style.transform = `scaleX(${(s.db - 20) / 50})`;
  };
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => select(i));
    b.addEventListener('mouseenter', () => matchMedia('(hover: hover)').matches && select(i));
    b.addEventListener('focus', () => select(i));
    b.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!k) return;
      e.preventDefault();
      const n = (i + k + tabs.length) % tabs.length;
      tabs[n].focus();
    });
  });
  if (tabs.length) select(0);

  /* method steps */
  const layers = [...document.querySelectorAll('#layers li')];

  return {
    update(f) {
      const s = sample(f, state);
      const db = Math.round(s.db);
      const done = f >= 9.9 || (f > 9.5 && db <= 25);
      if (db !== lastDb) {
        lastDb = db;
        dbEl.textContent = db;
        audio.setDb(s.db);
      }
      arrived.hidden = !(f >= 9.6);
      const ch = Math.min(10, Math.max(0, Math.floor(f)));
      if (ch !== lastCh) {
        lastCh = ch;
        idxNum.textContent = `${String(ch).padStart(2, '0')} / 10`;
        idxName.textContent = ch === 0 ? t.hud.intro : t.chapters[ch - 1];
      }
      idxDb.textContent = ch === 0 ? '68' : t.chapterDb[ch - 1];
      if (layers.length) {
        const m = methodState(f);
        layers.forEach((li, i) => li.classList.toggle('on', m.step === i));
      }
    },
  };
}
