# Demiri Trockenbau UG – Website

Vite + Three.js (WebGL) + GSAP/ScrollTrigger + Lenis. German first (`lang="de"`), EN toggle included.

## Setup
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output in dist/
npm run preview
```

## Where to edit
| What | File |
|---|---|
| All copy (DE + EN), services, chapters, placeholders | `content.js` |
| Form endpoint, phone, WhatsApp, e-mail, map, Instagram | `config.js` |
| Section markup (templates) | `src/render.js` |
| Scroll/camera/dB keyframes | `src/keys.js` |
| 3D scene (pavilion, lake, wall, post-processing) | `src/scene.js`, `src/shaders.js` |
| Colors, type, layout | `src/style.css` (tokens at top; swap `--accent` for the logo colour) |
| Impressum / Datenschutz | `impressum.html`, `datenschutz.html` |

German markup is injected into `index.html` at build time from `content.js` (crawlable, one source of truth). Other languages are rendered on load. Add Albanian by copying the `en` block in `content.js` to `sq` and adding a button in `src/render.js`.

## Swap in real photos
Drop files into `public/assets/projects/` named `projekt-01.jpg` … `projekt-06.jpg` (portrait 4:5 works best). Missing files fall back to a monochrome placeholder. Change the number of cards via `projekte.count`. Replace `alt` text in `content.js` (`altPrefix`) with real descriptions.

## Logo
No logo file was available (Instagram image could not be fetched). A "D" monogram in a thin circle is used (`src/render.js`, `public/favicon.svg`). If the real logo has a signature colour, set `--accent` in `style.css`.

## Inquiry form
Set `formEndpoint` in `config.js` (Formspree, Netlify Forms or your own API; receives multipart/form-data incl. photos). Without an endpoint, a `mailto:` fallback uses `config.email` (photos are not attached). With neither set, the form shows a "not configured" message instead of pretending to send.

## Deploy
- **Vercel:** import the repo, framework "Vite", build `npm run build`, output `dist`. `vercel.json` maps `/impressum` and `/datenschutz`.
- **Netlify:** `netlify.toml` is included (same mapping).

## Performance & accessibility notes
DPR capped (2 desktop / 1.5 mobile), auto quality drop when frame time > 20 ms, rendering paused when the tab is hidden, geometry/material `dispose()` on teardown, static CSS fallback without WebGL, `prefers-reduced-motion` renders a single static frame with no smooth scroll or reveals. Fonts are self-hosted via Fontsource (no Google CDN). No tracking; the map embed (optional) loads only after consent plus click.

## Placeholders to fill before launch
- `content.js`: `[REGION]`, `[ORT]`, `[PLZ]`, `[TELEFON]`, `[WHATSAPP-NUMMER]`, `[E-MAIL]`, `[STRASSE HAUSNUMMER]`, `[ÖFFNUNGSZEITEN]`, `[GESCHÄFTSFÜHRER]`, `[GRÜNDUNGSJAHR]`, `[TEAMGRÖSSE]`, `[EINZUGSGEBIET]`, `[ANZAHL PROJEKTE]`, project meta `[LEISTUNG]`, `[FLÄCHE]`, testimonial text/`[NAME]` (cards are labelled PLATZHALTER).
- `config.js`: `formEndpoint` or `email`, `phone`, `whatsapp`, `mapUrl`, optional `mapEmbed`.
- `index.html`: canonical, `og:image` and JSON-LD (`https://www.example.de`, `[TELEFON]`, `[E-MAIL]`, address, `areaServed`); `public/sitemap.xml` and `public/robots.txt` (domain).
- `impressum.html`: Anschrift, Geschäftsführer, Amtsgericht/HRB, USt-IdNr., Kontakt, Verantwortlicher nach MStV, Handwerkskammer.
- `datenschutz.html`: Verantwortlicher, Hoster, Formulardienst, Kartendienst, Aufsichtsbehörde. Both legal pages are templates and need legal review.
- `public/assets/projects/projekt-0X.jpg` real photos; `public/assets/og-image.jpg` is a render of the scene (re-capture after changes if desired).
- Acoustic copy in the "Gemessen" chapter is generic (Richtwerte); have it checked against the company's real build-ups.
