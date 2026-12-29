// made by alienGraphs | Production bundler using Bun for TypeScript and CSS with Firebase ESM externals and PWA cache sync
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

// ===== SYNC & VERIFY OFFLINE PWA PRECACHE LIST =====
const assetFiles = fs
  .readdirSync(ASSETS)
  .filter((f) => f.endsWith('.js') || f.endsWith('.css'))
  .sort()
  .map((f) => `/assets/${f}`);

const precacheList = ['/', '/index.html', '/manifest.webmanifest', '/favicon.svg', ...assetFiles];
const swPath = path.join(DIST, 'sw.js');
if (fs.existsSync(swPath)) {
  const swRaw = fs.readFileSync(swPath, 'utf8');
  const syncedSw = swRaw.replace(
    /const PRECACHE_URLS = \[[\s\S]*?\];/,
    `const PRECACHE_URLS = [\n${precacheList.map((u) => `  '${u}',`).join('\n')}\n];`
  );
  fs.writeFileSync(swPath, syncedSw, 'utf8');
}

for (const url of precacheList) {
  if (url === '/') continue;
  const target = path.join(DIST, url.replace(/^\//, ''));
  if (!fs.existsSync(target)) {
    console.error(`[BUILD] Missing PWA precache asset: ${url}`);
    process.exit(1);
  }
}

console.log(`[BUILD] Production bundle generated in dist/ (${precacheList.length} PWA precache entries verified).`);
