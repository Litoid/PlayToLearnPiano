// made by alienGraphs | Production bundler using Bun with content-hashed assets and synced PWA cache manifest
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// ===== PATHS =====
const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const ASSETS = path.join(DIST, 'assets');

function contentHash(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 8);
}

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

// Rename main.js and main.css with content hashes to permanently bust immutable browser/CDN caches
const rawJs = path.join(ASSETS, 'main.js');
const rawCss = path.join(ASSETS, 'main.css');
const jsHash = contentHash(rawJs);
const jsName = `main.${jsHash}.js`;
fs.renameSync(rawJs, path.join(ASSETS, jsName));

let cssName = null;
let cssHash = 'nocss';
if (fs.existsSync(rawCss)) {
  cssHash = contentHash(rawCss);
  cssName = `main.${cssHash}.css`;
  fs.renameSync(rawCss, path.join(ASSETS, cssName));
}

const buildId = `${jsHash}-${cssHash}`.slice(0, 12);

// Copy static PWA assets (favicon, manifest, service worker)
for (const file of ['favicon.svg', 'manifest.webmanifest', 'sw.js']) {
  const src = path.join(ROOT, 'public', file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(DIST, file));
  }
}

// Generate production dist/index.html referencing content-hashed JS and CSS
const srcHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const cssTag = cssName ? `    <link rel="stylesheet" href="/assets/${cssName}" />\n  </head>` : '  </head>';
const prodHtml = srcHtml
  .replace('  </head>', cssTag)
  .replace('<script type="module" src="/src/main.ts"></script>', `<script type="module" src="/assets/${jsName}"></script>`);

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
  const syncedSw = swRaw
    .replace(/const CACHE_NAME = ['"][^'"]+['"];/, `const CACHE_NAME = 'pianator-offline-${buildId}';`)
    .replace(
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

console.log(`[BUILD] Production bundle generated in dist/ (${jsName}, ${cssName ?? 'no-css'}, cache=${buildId}).`);
