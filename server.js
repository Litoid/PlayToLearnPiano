// made by alienGraphs | Zero-dependency Node.js production server for Cloud Run
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ===== CONSTANTS =====
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

// ===== STATIC FILE HANDLER =====
function resolveSafeFile(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split('?')[0]);
  const relPath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const fullPath = path.resolve(DIST_DIR, relPath);
  if (!fullPath.startsWith(DIST_DIR)) return null;
  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) return fullPath;
  const fallback = path.join(DIST_DIR, 'index.html');
  return fs.existsSync(fallback) ? fallback : null;
}

// ===== HTTP SERVER =====
const server = http.createServer((req, res) => {
  const urlPath = req.url || '/';

  if (urlPath === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ status: 'ok', app: 'pianator-play-to-learn' }));
    return;
  }

  const filePath = resolveSafeFile(urlPath);
  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found. Run npm run build first.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const base = path.basename(filePath);
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const noCache =
    ext === '.html' || ext === '.js' || ext === '.mjs' || ext === '.css' || ext === '.webmanifest' || base === 'sw.js';
  const cacheHeader = noCache ? 'no-cache, must-revalidate' : 'public, max-age=86400';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': cacheHeader,
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`Pianator server listening at http://localhost:${PORT}`);
});
