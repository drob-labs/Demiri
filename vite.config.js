import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Injects the German static markup from content.js + render.js (single source of truth, crawlable). */
function staticGerman() {
  return {
    name: 'static-german',
    async transformIndexHtml(html, ctx) {
      if (!ctx.filename.endsWith('index.html')) return html;
      const bust = `?t=${Date.now()}`;
      const { content } = await import(pathToFileURL(resolve('content.js')).href + bust);
      const { renderBody } = await import(pathToFileURL(resolve('src/render.js')).href + bust);
      const de = content.de;
      return html
        .replace('<!--@BODY-->', renderBody(de))
        .replaceAll('%TITLE%', de.meta.title)
        .replaceAll('%DESC%', de.meta.description);
    },
  };
}

/** Dev-only helper: POST a JPEG data URL to /__save-og to write public/assets/og-image.jpg */
function saveOg() {
  return {
    name: 'save-og',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__save-og', (req, res) => {
        let b = '';
        req.on('data', (c) => (b += c));
        req.on('end', async () => {
          const { writeFile, mkdir } = await import('node:fs/promises');
          await mkdir('public/assets', { recursive: true });
          await writeFile('public/assets/og-image.jpg', Buffer.from(b.split(',')[1], 'base64'));
          res.end('ok');
        });
      });
    },
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [staticGerman(), saveOg()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: resolve('index.html'),
        impressum: resolve('impressum.html'),
        datenschutz: resolve('datenschutz.html'),
      },
    },
  },
});
