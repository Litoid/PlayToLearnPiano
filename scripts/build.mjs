// made by alienGraphs | Production bundler using Bun for TypeScript and CSS with Firebase ESM externals
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// ===== PATHS =====
const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const ASSETS = path.join(DIST, 'assets');

// ===== BUILD PIPELINE =====
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(ASSETS, { recursive: true });

execFileSync(
  'bun',
  [
    'build',
    path.join(ROOT, 'src', 'main.ts'),
    '--outdir',
    ASSETS,
    '--target',
    'browser',
    '--minify',
    '--external',
    'firebase/app',
    '--external',
    'firebase/auth',
    '--external',
    'firebase/firestore',
  ],
  { stdio: 'inherit' }
);

// Copy static PWA assets (favicon, manifest, service worker)
for (const file of ['favicon.svg', 'manifest.webmanifest', 'sw.js']) {
  const src = path.join(ROOT, 'public', file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(DIST, file));
  }
}

// Generate production dist/index.html referencing bundled JS and CSS
const srcHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const hasCss = fs.existsSync(path.join(ASSETS, 'main.css'));
const cssTag = hasCss ? '    <link rel="stylesheet" href="/assets/main.css" />\n  </head>' : '  </head>';
const prodHtml = srcHtml
  .replace('  </head>', cssTag)
  .replace('<script type="module" src="/src/main.ts"></script>', '<script type="module" src="/assets/main.js"></script>');

fs.writeFileSync(path.join(DIST, 'index.html'), prodHtml, 'utf8');
console.log('[BUILD] Production bundle generated in dist/');
