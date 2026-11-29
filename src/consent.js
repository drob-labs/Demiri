/* DSGVO consent: nothing third-party loads before consent. Choice kept in localStorage. */
const KEY = 'consent-v1';

export const consent = {
  get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ } },
  external() { return !!this.get()?.external; },
};

export function initConsent() {
  const box = document.getElementById('consent');
  if (!box) return;
  const show = () => { box.hidden = false; };
  if (!consent.get()) setTimeout(show, 900);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-consent]');
    if (!b) return;
    consent.set({ external: b.dataset.consent === 'all', at: Date.now() });
    box.hidden = true;
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('#cookie-settings')) { show(); box.querySelector('button')?.focus(); }
  });

  // click-to-load map (needs consent + click)
  const mapBtn = document.getElementById('map-load');
  mapBtn?.addEventListener('click', () => {
    if (!consent.external()) { show(); mapBtn.insertAdjacentText('afterend', ''); alert(mapBtn.dataset.need); return; }
    const f = document.createElement('iframe');
    f.src = mapBtn.dataset.src; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer'; f.title = 'Karte';
    document.getElementById('map-slot').replaceChildren(f);
    mapBtn.hidden = true;
  });
}
