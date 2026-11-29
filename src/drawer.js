import gsap from 'gsap';
import { config } from '../config.js';

/** 3-step inquiry drawer built on native <dialog> (focus trap, Esc, focus restore). */
export function initDrawer(t, lenis) {
  const d = t.drawer;
  const dlg = document.getElementById('anfrage');
  const form = document.getElementById('inquiry-form');
  if (!dlg || !form) return { open() {} };
  const steps = [...form.querySelectorAll('.step')];
  const dots = [...form.querySelectorAll('.dots li')];
  const back = form.querySelector('#btn-back');
  const next = form.querySelector('#btn-next');
  const submit = form.querySelector('#btn-submit');
  const live = form.querySelector('#drawer-live');
  const label = form.querySelector('#step-label');
  const range = form.querySelector('#in-target');
  const out = form.querySelector('#target-out');
  let cur = 0;
  let opener = null;
  let busy = false;

  const err = (key, show) => {
    const el = form.querySelector(`[data-err="${key}"]`);
    if (el) el.hidden = !show;
    return el;
  };
  const invalid = (input, bad) => input && (bad ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid'));

  const targetWord = (v) => (d.targetWords.find(([max]) => v <= max) || d.targetWords.at(-1))[1];
  const updateTarget = () => { out.textContent = d.targetLabel.replace('{db}', range.value).replace('{word}', targetWord(+range.value)); };
  range.addEventListener('input', updateTarget);
  updateTarget();

  function show(n, focus = true) {
    cur = n;
    steps.forEach((s, i) => (s.hidden = i !== n));
    dots.forEach((x, i) => x.classList.toggle('on', i <= n));
    back.hidden = n === 0;
    next.hidden = n === 2;
    submit.hidden = n !== 2;
    const txt = `${d.stepOf.replace('{n}', n + 1)} · ${d.steps[n]}`;
    label.textContent = txt;
    live.textContent = txt;
    if (focus) steps[n].querySelector('input,select,textarea,button')?.focus();
  }

  function validate(n) {
    let ok = true, first = null;
    const fail = (key, input) => { err(key, true); invalid(input, true); ok = false; first ||= input || form.querySelector(`[data-err="${key}"]`); };
    const clear = (key, input) => { err(key, false); invalid(input, false); };
    if (n === 0) {
      const anySvc = form.querySelector('input[name=service]:checked');
      anySvc ? clear('services') : fail('services', form.querySelector('input[name=service]'));
      const anyObj = form.querySelector('input[name=object]:checked');
      anyObj ? clear('object') : fail('object', form.querySelector('input[name=object]'));
      const place = form.querySelector('#in-place');
      place.value.trim().length >= 2 ? clear('place', place) : fail('place', place);
    }
    if (n === 1) {
      const files = [...form.querySelector('#in-photo').files];
      const bad = files.length > 3 || files.some((f) => !f.type.startsWith('image/') || f.size > 5 * 1024 * 1024);
      bad ? fail('photo', form.querySelector('#in-photo')) : clear('photo', form.querySelector('#in-photo'));
    }
    if (n === 2) {
      const name = form.querySelector('#in-name');
      name.value.trim().length >= 2 ? clear('name', name) : fail('name', name);
      const mail = form.querySelector('#in-email');
      /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.value.trim()) ? clear('email', mail) : fail('email', mail);
      const ph = form.querySelector('#in-phone');
      !ph.value.trim() || /^[+\d][\d\s()/.-]{5,}$/.test(ph.value.trim()) ? clear('phone', ph) : fail('phone', ph);
      const c = form.querySelector('#in-consent');
      c.checked ? clear('consent', c) : fail('consent', c);
    }
    if (!ok) { live.textContent = [...form.querySelectorAll('.err:not([hidden])')].map((e) => e.textContent).join(' '); first?.focus?.(); }
    return ok;
  }

  next.addEventListener('click', () => { if (validate(cur)) show(cur + 1); });
  back.addEventListener('click', () => show(cur - 1));
  form.addEventListener('input', (e) => {
    if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); }
    form.querySelectorAll('.err').forEach((x) => { if (!x.contains(e.target) && x.dataset.err !== 'send' && x.dataset.err !== 'config') { /* keep until next validation */ } });
  });
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') {
      e.preventDefault();
      cur < 2 ? next.click() : form.requestSubmit();
    }
  });

  function collect() {
    const fd = new FormData();
    const g = (n) => form.querySelector(`[name=${n}]`);
    fd.append('Leistungen', [...form.querySelectorAll('input[name=service]:checked')].map((i) => t.leistungen.items.find((s) => s.id === i.value)?.title || i.value).join(', '));
    fd.append('Objektart', form.querySelector('input[name=object]:checked')?.value || '');
    fd.append('Ort/PLZ', g('place').value.trim());
    fd.append('Ziel-dB', range.value + ' dB');
    fd.append('Fläche m²', g('area').value);
    fd.append('Start', g('start').value);
    fd.append('Name', g('name').value.trim());
    fd.append('Telefon', g('phone').value.trim());
    fd.append('email', g('email').value.trim());
    fd.append('Nachricht', g('message').value.trim());
    fd.append('Einwilligung', 'ja');
    fd.append('Sprache', t.lang);
    [...g('photo').files].forEach((f) => fd.append('Foto', f));
    return fd;
  }

  const succeed = (mail) => {
    form.classList.add('done');
    const s = form.querySelector('#success');
    s.hidden = false;
    if (mail) form.querySelector('#success-text').textContent = d.successMail;
    live.textContent = d.successTitle;
    s.focus();
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    if (![0, 1, 2].every((n) => validate(n) || (show(n), false))) return;
    err('send', false); err('config', false);
    if (!config.formEndpoint && !config.email) { err('config', true); return; }
    const fd = collect();
    busy = true;
    submit.disabled = true;
    submit.textContent = d.sending;
    try {
      if (config.formEndpoint) {
        const res = await fetch(config.formEndpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(String(res.status));
        succeed(false);
      } else {
        const lines = [...fd.entries()].filter(([k, v]) => typeof v === 'string' && v).map(([k, v]) => `${k}: ${v}`);
        location.href = `mailto:${config.email}?subject=${encodeURIComponent('Anfrage über die Website')}&body=${encodeURIComponent(lines.join('\n'))}`;
        succeed(true);
      }
    } catch {
      err('send', true); // input is kept
    } finally {
      busy = false;
      submit.disabled = false;
      submit.innerHTML = `${d.submit}`;
    }
  });

  function open(service) {
    opener = document.activeElement;
    if (form.classList.contains('done')) { form.reset(); updateTarget(); form.classList.remove('done'); form.querySelector('#success').hidden = true; }
    if (service) { const c = form.querySelector(`input[name=service][value="${service}"]`); if (c) c.checked = true; }
    if (!dlg.open) dlg.showModal();
    lenis?.stop();
    show(0, !service);
    if (service) form.querySelector('#in-place').focus();
    if (history.state?.drawer !== true) history.replaceState({ drawer: true }, '', '#anfrage');
  }

  function close() {
    if (!dlg.open) return;
    gsap.to(dlg, {
      x: '100%', duration: 0.45, ease: 'power3.in',
      onComplete: () => { dlg.close(); gsap.set(dlg, { clearProps: 'transform' }); lenis?.start(); opener?.focus?.(); },
    });
    if (location.hash === '#anfrage') history.replaceState(null, '', location.pathname + location.search);
  }

  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); // Esc
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) close(); });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-open-drawer]');
    if (!a) return;
    e.preventDefault();
    open(a.dataset.service);
  });
  if (location.hash === '#anfrage') queueMicrotask(() => open());
  return { open, close };
}
