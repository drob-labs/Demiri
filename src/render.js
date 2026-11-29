/* Pure template functions (no DOM) – used at build time (German static HTML) and at runtime (other languages). */
import { config } from '../config.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad = (n) => String(n).padStart(2, '0');

const chHead = (n, t, db, title, extra = '') => `
  <div class="ch-meta mono" aria-hidden="true"><span>${pad(n)} / 10</span><span>${esc(db)} dB</span></div>
  <h2 class="split" id="h-${n}"${extra}>${esc(title)}</h2>`;

const monogram = `<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" stroke-width="0.8"/><path d="M14.5 11.5h6.2c5 0 8.3 3.4 8.3 8.5s-3.3 8.5-8.3 8.5h-6.2z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

export function renderBody(t) {
  const d = t.drawer;
  const telHref = config.phone ? `tel:${esc(config.phone)}` : '#anfrage';
  const waHref = config.whatsapp ? `https://wa.me/${esc(config.whatsapp)}?text=${encodeURIComponent(config.whatsappText)}` : '#anfrage';
  const openAttr = (id) => `data-open-drawer${id ? ` data-service="${id}"` : ''}`;

  /* ---------- HUD ---------- */
  const hud = `
<header class="hud" id="hud">
  <a class="hud-logo" href="#top" aria-label="${esc(t.hud.home)}"><img src="/assets/logo.png" alt="" width="96" height="55"></a>
  <span class="hud-loc mono">${esc(t.hud.location)}</span>
  <div class="hud-db mono" aria-hidden="true"><span class="hud-db-label">${esc(t.hud.now)}:</span> <span id="db-value">68</span> dB<span id="db-arrived" class="hud-arrived" hidden> · ${esc(t.hud.arrived)}</span></div>
  <div class="hud-right">
    <button type="button" class="hud-btn mono" id="sound-toggle" aria-pressed="false" aria-label="${esc(t.hud.soundLabel)}" data-off="${esc(t.hud.soundOff)}" data-on="${esc(t.hud.soundOn)}">${esc(t.hud.soundOff)}</button>
    <div class="hud-lang mono" role="group" aria-label="${esc(t.hud.langLabel)}">
      <button type="button" data-lang="de" aria-pressed="${t.lang === 'de'}">DE</button><span aria-hidden="true">/</span><button type="button" data-lang="en" aria-pressed="${t.lang === 'en'}">EN</button>
    </div>
    <a class="btn btn-accent btn-sm hud-cta" href="#anfrage" ${openAttr()}>${esc(t.hud.cta)} <span aria-hidden="true">→</span></a>
  </div>
</header>
<div class="hud-index mono" id="hud-index" role="status" aria-live="polite" aria-atomic="true"><span id="idx-num">00 / 10</span> · <span id="idx-name">${esc(t.hud.intro)}</span> — <span id="idx-db">68</span> dB</div>
<div class="sticky-bar" id="sticky-bar">
  <a class="btn btn-ghost" href="${telHref}" ${config.phone ? '' : openAttr()}>${esc(t.hud.call)}</a>
  <a class="btn btn-accent" href="${waHref}" ${config.whatsapp ? 'target="_blank" rel="noopener"' : openAttr()}>${esc(t.hud.whatsapp)}</a>
</div>`;

  /* ---------- Hero ---------- */
  const hero = `
<section class="hero" id="top" data-chapter="0" aria-labelledby="h-hero">
  <div class="wrap hero-inner">
    <p class="mono kicker">${esc(t.hero.kicker)}</p>
    <h1 id="h-hero" class="split display">${esc(t.hero.title)}</h1>
    <p class="hero-sub" data-reveal>${esc(t.hero.sub)}</p>
    <div class="cta-row" data-reveal>
      <a class="btn btn-accent" href="#anfrage" ${openAttr()}>${esc(t.hero.cta1)} <span aria-hidden="true">→</span></a>
      <a class="btn btn-ghost" href="#leistungen">${esc(t.hero.cta2)}</a>
    </div>
    <p class="scroll-hint mono" aria-hidden="true">${esc(t.hero.scroll)}</p>
  </div>
</section>`;

  /* ---------- 01 Haltung ---------- */
  const h = t.haltung;
  const haltung = `
<section class="chapter" id="haltung" data-chapter="1" aria-labelledby="h-1">
  <div class="wrap">
    ${chHead(1, t, t.chapterDb[0], h.title)}
    <p class="statement" data-reveal>${esc(h.statement)}</p>
    <ul class="principles">
      ${h.principles.map(([a, b], i) => `<li data-reveal><span class="mono idx">${pad(i + 1)}</span><h3>${esc(a)}</h3><p>${esc(b)}</p></li>`).join('')}
    </ul>
  </div>
</section>`;

  /* ---------- 02 Gemessen ---------- */
  const g = t.gemessen;
  const gemessen = `
<section class="chapter" id="gemessen" data-chapter="2" aria-labelledby="h-2">
  <div class="wrap two-col">
    <div>
      ${chHead(2, t, t.chapterDb[1], g.title)}
      <p class="lead" data-reveal>${esc(g.intro)}</p>
      <div class="scale-panel" id="scale-panel" role="tabpanel" aria-live="polite" data-reveal>
        <p class="mono panel-db"><span id="scale-db">${g.steps[0].db}</span> ${esc(g.unit)} · <span id="scale-label">${esc(g.steps[0].label)}</span></p>
        <p id="scale-text">${esc(g.steps[0].text)}</p>
        <div class="meter" aria-hidden="true"><i id="scale-meter"></i></div>
      </div>
      <p class="footnote mono">${esc(g.note)}</p>
    </div>
    <ul class="scale" role="tablist" aria-label="${esc(g.listLabel)}" data-reveal>
      ${g.steps
        .map(
          (s, i) =>
            `<li role="presentation"><button type="button" role="tab" class="scale-step" aria-selected="${i === 0}" data-i="${i}" data-db="${s.db}"><span class="mono num">${s.db}</span><span class="lbl">${esc(s.label)}</span></button></li>`
        )
        .join('')}
    </ul>
  </div>
</section>`;

  /* ---------- 03 Methode ---------- */
  const m = t.methode;
  const methode = `
<section class="chapter method" id="methode" data-chapter="3" aria-labelledby="h-3">
  <div class="method-sticky">
    <div class="wrap">
      <div class="method-col">
        ${chHead(3, t, t.chapterDb[2], m.title)}
        <p class="lead">${esc(m.intro)}</p>
        <ol class="layers" id="layers">
          ${m.steps.map(([a, b], i) => `<li data-step="${i}"><span class="mono idx">${pad(i + 1)}</span><div><h3>${esc(a)}</h3><p>${esc(b)}</p></div></li>`).join('')}
        </ol>
      </div>
    </div>
  </div>
</section>`;

  /* ---------- 04 Leistungen ---------- */
  const l = t.leistungen;
  const leistungen = `
<section class="chapter" id="leistungen" data-chapter="4" aria-labelledby="h-4">
  <div class="wrap">
    ${chHead(4, t, t.chapterDb[3], l.title)}
    <p class="lead" data-reveal>${esc(l.intro)}</p>
    <ul class="spec-grid">
      ${l.items
        .map(
          (s) => `<li data-reveal><a class="spec" href="#anfrage" ${openAttr(s.id)}>
        <span class="mono tag">${esc(s.file)}</span>
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.text)}</p>
        <span class="mono more">${esc(l.more)} <span aria-hidden="true">→</span></span>
      </a></li>`
        )
        .join('')}
    </ul>
  </div>
</section>`;

  /* ---------- 05 Projekte ---------- */
  const p = t.projekte;
  const projects = Array.from({ length: p.count }, (_, i) => {
    const n = pad(i + 1);
    return `<li class="project" data-reveal>
      <div class="frame" data-plane="/assets/projects/projekt-${n}.jpg">
        <img src="/assets/projects/projekt-${n}.jpg" alt="${esc(p.alts?.[i] ?? `${p.altPrefix} ${n} – ${p.placeholder}`)}" width="800" height="1000" loading="lazy" decoding="async">
        <span class="ph mono" aria-hidden="true">${esc(p.placeholder)}</span>
        <dl class="reveal-meta mono">
          <div><dt>${esc(p.meta.place)}</dt><dd>${esc(p.values.place)}</dd></div>
          <div><dt>${esc(p.meta.service)}</dt><dd>${esc(p.values.service)}</dd></div>
          <div><dt>${esc(p.meta.area)}</dt><dd>${esc(p.values.area)}</dd></div>
        </dl>
      </div>
      <p class="mono cap">PROJEKT_${n}.JPG</p>
    </li>`;
  }).join('');
  const projekte = `
<section class="chapter" id="projekte" data-chapter="5" aria-labelledby="h-5">
  <div class="wrap">
    ${chHead(5, t, t.chapterDb[4], p.title)}
    <p class="lead" data-reveal>${esc(p.intro)}</p>
    <ul class="project-grid">${projects}</ul>
    <p class="mono more-link" data-reveal><a href="${esc(config.instagram)}" target="_blank" rel="noopener">@demiri.trockenbau.ug · ${esc(p.instagram)} →</a></p>
  </div>
</section>`;

  /* ---------- 06 Tag ---------- */
  const tg = t.tag;
  const tag = `
<section class="chapter day" id="tag" data-chapter="6" aria-labelledby="h-6">
  <div class="wrap">
    ${chHead(6, t, t.chapterDb[5], tg.title)}
    <p class="lead" data-reveal>${esc(tg.intro)}</p>
    <ol class="timeline">
      ${tg.items.map(([time, a, b]) => `<li data-reveal><span class="mono time">${esc(time)}</span><div><h3>${esc(a)}</h3><p>${esc(b)}</p></div></li>`).join('')}
    </ol>
  </div>
</section>`;

  /* ---------- 07 Ablauf ---------- */
  const a = t.ablauf;
  const ablauf = `
<section class="chapter" id="ablauf" data-chapter="7" aria-labelledby="h-7">
  <div class="wrap">
    ${chHead(7, t, t.chapterDb[6], a.title)}
    <p class="lead" data-reveal>${esc(a.intro)}</p>
    <ol class="steps4">
      ${a.steps.map(([x, y], i) => `<li data-reveal><span class="mono idx">${pad(i + 1)}</span><h3>${esc(x)}</h3><p>${esc(y)}</p></li>`).join('')}
    </ol>
  </div>
</section>`;

  /* ---------- 08 Stimmen ---------- */
  const s = t.stimmen;
  const stimmen = `
<section class="chapter" id="stimmen" data-chapter="8" aria-labelledby="h-8">
  <div class="wrap">
    ${chHead(8, t, t.chapterDb[7], s.title)}
    <p class="lead" data-reveal>${esc(s.intro)}</p>
    <ul class="voices">
      ${Array.from({ length: s.count }, () => `<li data-reveal><figure class="card"><span class="badge mono">${esc(s.placeholder)}</span><blockquote><p>${esc(s.quote)}</p></blockquote><figcaption class="mono">${esc(s.author)}</figcaption></figure></li>`).join('')}
    </ul>
  </div>
</section>`;

  /* ---------- 09 Betrieb ---------- */
  const b = t.betrieb;
  const betrieb = `
<section class="chapter" id="betrieb" data-chapter="9" aria-labelledby="h-9">
  <div class="wrap two-col">
    <div>
      ${chHead(9, t, t.chapterDb[8], b.title)}
      <p class="lead" data-reveal>${esc(b.text)}</p>
      <ul class="values mono" data-reveal>${b.values.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
    </div>
    <div data-reveal><figure class="team"><img src="/assets/team.jpg" alt="${esc(b.teamAlt)}" width="1000" height="806" loading="lazy" decoding="async"></figure>
    <dl class="facts">
      ${b.facts.map(([k, v]) => `<div><dt class="mono">${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
    </dl></div>
  </div>
</section>`;

  /* ---------- 10 Kontakt ---------- */
  const k = t.kontakt;
  const mailHref = config.email ? `mailto:${esc(config.email)}` : null;
  const kontakt = `
<section class="chapter" id="kontakt" data-chapter="10" aria-labelledby="h-10">
  <div class="wrap two-col">
    <div>
      ${chHead(10, t, t.chapterDb[9], k.title)}
      <p class="lead" data-reveal>${esc(k.intro)}</p>
      <p data-reveal><a class="btn btn-accent btn-lg" href="#anfrage" ${openAttr()}>${esc(k.cta)} <span aria-hidden="true">→</span></a></p>
      <p class="mono arrived" data-reveal>${esc(k.arrived)}</p>
    </div>
    <dl class="contact" data-reveal>
      <div><dt class="mono">${esc(k.labels.address)}</dt><dd>${k.address}</dd></div>
      <div><dt class="mono">${esc(k.labels.phone)}</dt><dd>${config.phone ? `<a href="tel:${esc(config.phone)}">${esc(k.phone === '[TELEFON]' ? config.phone : k.phone)}</a>` : esc(k.phone)}</dd></div>
      <div><dt class="mono">${esc(k.labels.whatsapp)}</dt><dd>${config.whatsapp ? `<a href="https://wa.me/${esc(config.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>` : esc(k.whatsapp)}</dd></div>
      <div><dt class="mono">${esc(k.labels.email)}</dt><dd>${mailHref ? `<a href="${mailHref}">${esc(config.email)}</a>` : esc(k.email)}</dd></div>
      <div><dt class="mono">${esc(k.labels.hours)}</dt><dd>${esc(k.hours)}</dd></div>
      <div><dt class="mono">${esc(k.labels.instagram)}</dt><dd><a href="${esc(config.instagram)}" target="_blank" rel="noopener">@demiri.trockenbau.ug</a></dd></div>
      <div class="map-row">${config.mapUrl ? `<a class="mono" href="${esc(config.mapUrl)}" target="_blank" rel="noopener">${esc(k.map)} →</a>` : `<span class="mono muted">${esc(k.map)} – [KARTEN-LINK]</span>`}
        ${config.mapEmbed ? `<button type="button" class="btn btn-ghost btn-sm" id="map-load" data-src="${esc(config.mapEmbed)}" data-need="${esc(k.mapNeedConsent)}">${esc(k.mapLoad)}</button><div id="map-slot"></div>` : ''}</div>
    </dl>
  </div>
</section>`;

  const footer = `
<footer class="site-footer">
  <div class="wrap foot-row mono">
    <span>${esc(t.footer.rights)}</span>
    <nav aria-label="Rechtliches">
      <a href="/impressum.html">${esc(t.footer.imprint)}</a>
      <a href="/datenschutz.html">${esc(t.footer.privacy)}</a>
      <button type="button" id="cookie-settings" class="linklike">${esc(t.footer.cookies)}</button>
    </nav>
  </div>
</footer>`;

  /* ---------- Drawer ---------- */
  const chip = (id, label, name = 'service', type = 'checkbox') =>
    `<label class="chip"><input type="${type}" name="${name}" value="${esc(id)}"><span>${esc(label)}</span></label>`;
  const svcLabel = Object.fromEntries(l.items.map((i) => [i.id, i.title]));
  const drawer = `
<dialog class="drawer" id="anfrage" aria-labelledby="drawer-title">
  <form id="inquiry-form" novalidate>
    <div class="drawer-head">
      <div>
        <h2 id="drawer-title">${esc(d.title)}</h2>
        <p class="mono step-label" id="step-label"></p>
      </div>
      <button type="button" class="drawer-close" data-close aria-label="${esc(d.close)}"><span aria-hidden="true">×</span></button>
    </div>
    <ol class="dots" aria-hidden="true"><li class="on"></li><li></li><li></li></ol>
    <p class="sr-only" id="drawer-live" aria-live="polite"></p>

    <fieldset class="step" data-step="0">
      <legend class="sr-only">${esc(d.steps[0])}</legend>
      <div class="field" id="f-services">
        <p class="label" id="l-services">${esc(d.services)}</p>
        <div class="chips" role="group" aria-labelledby="l-services">${t.serviceIds.map((id) => chip(id, svcLabel[id])).join('')}</div>
        <p class="err" data-err="services" hidden>${esc(d.errors.services)}</p>
      </div>
      <div class="field" id="f-object">
        <p class="label" id="l-object">${esc(d.object)}</p>
        <div class="chips" role="radiogroup" aria-labelledby="l-object">${d.objects.map((o) => chip(o, o, 'object', 'radio')).join('')}</div>
        <p class="err" data-err="object" hidden>${esc(d.errors.object)}</p>
      </div>
      <div class="field">
        <label class="label" for="in-place">${esc(d.place)}</label>
        <input id="in-place" name="place" type="text" autocomplete="postal-code" aria-describedby="e-place">
        <p class="err" id="e-place" data-err="place" hidden>${esc(d.errors.place)}</p>
      </div>
    </fieldset>

    <fieldset class="step" data-step="1" hidden>
      <legend class="sr-only">${esc(d.steps[1])}</legend>
      <div class="field">
        <label class="label" for="in-target">${esc(d.target)}</label>
        <output class="target-out mono" id="target-out" for="in-target"></output>
        <input id="in-target" name="target" type="range" min="20" max="45" step="1" value="30" aria-describedby="target-hint">
        <div class="range-scale mono" aria-hidden="true"><span>20 dB</span><span>45 dB</span></div>
        <p class="hint" id="target-hint">${esc(d.targetHint)}</p>
      </div>
      <div class="field two">
        <div><label class="label" for="in-area">${esc(d.area)}</label><input id="in-area" name="area" type="number" min="1" inputmode="numeric"></div>
        <div><label class="label" for="in-start">${esc(d.start)}</label><select id="in-start" name="start">${d.startOptions.map((o) => `<option>${esc(o)}</option>`).join('')}</select></div>
      </div>
      <div class="field">
        <label class="label" for="in-photo">${esc(d.photo)}</label>
        <input id="in-photo" name="photo" type="file" accept="image/*" multiple aria-describedby="e-photo">
        <p class="err" id="e-photo" data-err="photo" hidden>${esc(d.errors.photo)}</p>
      </div>
    </fieldset>

    <fieldset class="step" data-step="2" hidden>
      <legend class="sr-only">${esc(d.steps[2])}</legend>
      <div class="field two">
        <div><label class="label" for="in-name">${esc(d.name)}</label><input id="in-name" name="name" type="text" autocomplete="name" aria-describedby="e-name"><p class="err" id="e-name" data-err="name" hidden>${esc(d.errors.name)}</p></div>
        <div><label class="label" for="in-phone">${esc(d.phone)}</label><input id="in-phone" name="phone" type="tel" autocomplete="tel" aria-describedby="e-phone"><p class="err" id="e-phone" data-err="phone" hidden>${esc(d.errors.phone)}</p></div>
      </div>
      <div class="field"><label class="label" for="in-email">${esc(d.email)}</label><input id="in-email" name="email" type="email" autocomplete="email" aria-describedby="e-email"><p class="err" id="e-email" data-err="email" hidden>${esc(d.errors.email)}</p></div>
      <div class="field"><label class="label" for="in-msg">${esc(d.message)}</label><textarea id="in-msg" name="message" rows="4"></textarea></div>
      <div class="field consent-row"><label class="check"><input type="checkbox" name="consent" id="in-consent" aria-describedby="e-consent"><span>${d.consent}</span></label><p class="err" id="e-consent" data-err="consent" hidden>${esc(d.errors.consent)}</p></div>
      <p class="err" data-err="send" role="alert" hidden>${esc(d.errors.send)}</p>
      <p class="err" data-err="config" role="alert" hidden>${esc(d.errors.config)}</p>
    </fieldset>

    <div class="drawer-foot">
      <button type="button" class="btn btn-ghost" id="btn-back" hidden>${esc(d.back)}</button>
      <button type="button" class="btn btn-accent" id="btn-next">${esc(d.next)} <span aria-hidden="true">→</span></button>
      <button type="submit" class="btn btn-accent" id="btn-submit" hidden>${esc(d.submit)}</button>
    </div>

    <div class="success" id="success" hidden tabindex="-1">
      <p class="mono">25 dB</p>
      <h3 id="success-title">${esc(d.successTitle)}</h3>
      <p id="success-text">${esc(d.successText)}</p>
      <button type="button" class="btn btn-accent" data-close>${esc(d.done)}</button>
    </div>
  </form>
</dialog>`;

  const c = t.consent;
  const consent = `
<div class="consent" id="consent" role="region" aria-label="${esc(c.title)}" hidden>
  <p class="mono consent-title">${esc(c.title)}</p>
  <p>${esc(c.text)} <a href="/datenschutz.html">${esc(c.more)}</a></p>
  <div class="consent-actions">
    <button type="button" class="btn btn-ghost btn-sm" data-consent="necessary">${esc(c.necessary)}</button>
    <button type="button" class="btn btn-accent btn-sm" data-consent="all">${esc(c.all)}</button>
  </div>
</div>`;

  return `<a class="skip" href="#main">${esc(t.skip)}</a>
${hud}
<main id="main">
${hero}${haltung}${gemessen}${methode}${leistungen}${projekte}${tag}${ablauf}${stimmen}${betrieb}${kontakt}
</main>
${footer}
${drawer}
${consent}`;
}

export { monogram };
