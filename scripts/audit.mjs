// made by alienGraphs | Static audit for LOC cap, alienGraphs headers, and LF line endings
import fs from 'node:fs';
import path from 'node:path';

// ===== CONFIG =====
const MAX_LINES = 400;
const ROOT = process.cwd();
const SCAN_DIRS = ['src', 'tests', 'scripts'];
const ROOT_FILES = ['server.js', 'index.html', 'public/favicon.svg', 'public/sw.js'];
const ALLOWED_EXTS = new Set(['.ts', '.js', '.mjs', '.css', '.html', '.svg']);

// ===== FILE COLLECTOR =====
function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else if (ALLOWED_EXTS.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

// ===== AUDIT RUNNER =====
const files = [...ROOT_FILES.map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f))];
for (const dir of SCAN_DIRS) {
  collectFiles(path.join(ROOT, dir), files);
}

let failures = 0;
for (const file of files) {
  const rel = path.relative(ROOT, file);
  const raw = fs.readFileSync(file, 'utf8');
  const lines = raw.split('\n');

  if (raw.includes('\r\n')) {
    console.error(`[FAIL] CRLF detected in ${rel}`);
    failures++;
  }
  if (lines.length > MAX_LINES) {
    console.error(`[FAIL] ${rel} has ${lines.length} lines (cap: ${MAX_LINES})`);
    failures++;
  }
  if (!lines[0] || !lines[0].includes('made by alienGraphs |')) {
    console.error(`[FAIL] Missing alienGraphs header on line 1 in ${rel}`);
    failures++;
  }
}

if (failures > 0) {
  console.error(`\nAudit failed with ${failures} issue(s) across ${files.length} files.`);
  process.exit(1);
}

console.log(`[PASS] Static audit passed (${files.length} files checked, all <= ${MAX_LINES} LOC, LF, alienGraphs headers).`);
