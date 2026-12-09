import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const publicDir = path.join(projectRoot, 'public');
const outHtmlPath = path.join(projectRoot, 'passenger-run.html');

function toDataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === '.jpg' || ext === '.jpeg'
      ? 'image/jpeg'
      : ext === '.png'
      ? 'image/png'
      : ext === '.webp'
      ? 'image/webp'
      : ext === '.svg'
      ? 'image/svg+xml'
      : 'application/octet-stream';
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

async function main() {
  console.log('Building single-file bundle in memory...');
  const result = await build({
    root: projectRoot,
    configFile: false,
    plugins: [react()],
    build: {
      write: false,
      target: 'es2020',
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      rollupOptions: {
        input: path.join(projectRoot, 'index.html'),
        output: {
          format: 'iife',
          inlineDynamicImports: true,
          entryFileNames: 'bundle.js',
          assetFileNames: 'bundle.[ext]',
        },
      },
    },
  });

  const outputs = Array.isArray(result) ? result : [result];
  let jsCode = '';
  let cssCode = '';

  for (const out of outputs) {
    if (!('output' in out)) continue;
    for (const chunk of out.output) {
      if (chunk.type === 'chunk' && chunk.isEntry) {
        jsCode = chunk.code;
      } else if (chunk.type === 'asset' && chunk.fileName.endsWith('.css')) {
        cssCode += typeof chunk.source === 'string' ? chunk.source : Buffer.from(chunk.source).toString('utf8');
      }
    }
  }

  if (!jsCode) {
    throw new Error('Failed to produce JS bundle from Vite build.');
  }

  // Deduplicate and inline all referenced /portraits/* assets once into a lookup map
  const assetRegex = /['"](\/portraits\/[^'"]+)['"]/g;
  const referenced = new Set();
  let m;
  while ((m = assetRegex.exec(jsCode)) !== null) {
    referenced.add(m[1]);
  }

  console.log(`Deduplicating & inlining ${referenced.size} portrait/cover assets...`);
  const assetMap = {};
  for (const relUrl of referenced) {
    const diskPath = path.join(publicDir, relUrl.replace(/^\//, ''));
    if (fs.existsSync(diskPath)) {
      assetMap[relUrl] = toDataUri(diskPath);
      jsCode = jsCode
        .split(`"${relUrl}"`)
        .join(`window.__PR_ASSETS__["${relUrl}"]`)
        .split(`'${relUrl}'`)
        .join(`window.__PR_ASSETS__["${relUrl}"]`);
    } else {
      console.warn(`Asset not found on disk: ${diskPath}`);
    }
  }
  const assetsBootstrap = `window.__PR_ASSETS__=${JSON.stringify(assetMap)};\n`;

  // Point relative /api/leaderboard calls to the live Vercel deployment so the standalone HTML still syncs scores when online
  jsCode = jsCode
    .split('"/api/leaderboard"')
    .join('"https://outstation-run-kiwi-chase.vercel.app/api/leaderboard"')
    .split("'/api/leaderboard'")
    .join("'https://outstation-run-kiwi-chase.vercel.app/api/leaderboard'");

  // Safely escape any </script> sequences inside the bundled JS
  const safeJs = (assetsBootstrap + jsCode).replace(/<\/script/gi, '<\\/script');
  const safeCss = cssCode.replace(/<\/style/gi, '<\\/style');

  const iconPath = path.join(publicDir, 'icons', 'icon-192.svg');
  const iconDataUri = fs.existsSync(iconPath) ? toDataUri(iconPath) : '';

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"
    />
    <meta name="theme-color" content="#F4EAD5" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta
      name="description"
      content="OUTSTATION RUN: Kiwi Chase — Vintage Indian Railways Endless Runner & Spotify Music Relay Game for OutStation Fans! Made by Elina Arora."
    />
    ${iconDataUri ? `<link rel="icon" type="image/svg+xml" href="${iconDataUri}" />` : ''}
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Eczar:wght@600;700;800&family=Rozha+One&family=Space+Mono:wght@700&display=swap"
      rel="stylesheet"
    />
    <title>OUTSTATION RUN: Kiwi Chase • भारतीय रेल संगीत यात्रा</title>
    <style>${safeCss}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${safeJs}</script>
  </body>
</html>
`;

  fs.writeFileSync(outHtmlPath, html, 'utf8');
  const publicDownloadPath = path.join(publicDir, 'passenger-run.html');
  fs.writeFileSync(publicDownloadPath, html, 'utf8');
  const stats = fs.statSync(outHtmlPath);
  console.log(`SUCCESS: Wrote standalone HTML to ${outHtmlPath} and ${publicDownloadPath} (${(stats.size / (1024 * 1024)).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
