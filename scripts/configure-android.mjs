// made by alienGraphs | Injects AndroidManifest mic/wake permissions and custom G-clef adaptive app icon
import fs from 'node:fs';
import path from 'node:path';

// ===== PATHS =====
const ROOT = process.cwd();
const ANDROID_MAIN = path.join(ROOT, 'android', 'app', 'src', 'main');
const MANIFEST_PATH = path.join(ANDROID_MAIN, 'AndroidManifest.xml');
const RES_DIR = path.join(ANDROID_MAIN, 'res');

// ===== VERIFY MODE (PRE-CAPACITOR RELEASE CHECKS) =====
if (process.argv.includes('--verify')) {
  const capCfgPath = path.join(ROOT, 'capacitor.config.ts');
  const pkgPath = path.join(ROOT, 'package.json');
  const requiredDist = ['index.html', 'manifest.webmanifest', 'favicon.svg', 'sw.js', 'assets/main.js', 'assets/main.css'];
  const errors = [];

  if (!fs.existsSync(capCfgPath)) errors.push('Missing capacitor.config.ts');
  else {
    const capCfg = fs.readFileSync(capCfgPath, 'utf8');
    if (!capCfg.includes("webDir: 'dist'")) errors.push("capacitor.config.ts webDir must be 'dist'");
    if (!capCfg.includes("androidScheme: 'https'")) errors.push("capacitor.config.ts androidScheme must be 'https'");
  }

  if (!fs.existsSync(pkgPath)) errors.push('Missing package.json');
  else {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    for (const dep of ['@capacitor/core', '@capacitor/android', '@capacitor/cli']) {
      if (!allDeps[dep]) errors.push(`Missing Capacitor package: ${dep}`);
    }
  }

  for (const rel of requiredDist) {
    if (!fs.existsSync(path.join(ROOT, 'dist', rel))) errors.push(`Missing built asset: dist/${rel}`);
  }

  if (errors.length > 0) {
    console.error('[ANDROID] Verification failed:\n - ' + errors.join('\n - '));
    process.exit(1);
  }
  console.log('[ANDROID] Capacitor config, dependencies, and offline dist/ bundle verified.');
  process.exit(0);
}

// ===== ENSURE ANDROID PROJECT EXISTS =====
if (!fs.existsSync(MANIFEST_PATH)) {
  console.error('[ANDROID] android/app/src/main/AndroidManifest.xml not found. Run `npx cap add android` first.');
  process.exit(1);
}

// ===== PATCH ANDROID MANIFEST PERMISSIONS & LANDSCAPE DEFAULT =====
const REQUIRED_PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.WAKE_LOCK',
];

let manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');
for (const perm of REQUIRED_PERMISSIONS) {
  if (!manifest.includes(perm)) {
    manifest = manifest.replace(
      '<application',
      `    <uses-permission android:name="${perm}" />\n\n    <application`
    );
  }
}

if (!manifest.includes('android.hardware.microphone')) {
  manifest = manifest.replace(
    '<application',
    `    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n\n    <application`
  );
}

if (!manifest.includes('android:screenOrientation')) {
  manifest = manifest.replace(
    'android:launchMode="singleTask"',
    'android:launchMode="singleTask"\n            android:screenOrientation="sensorLandscape"'
  );
}

fs.writeFileSync(MANIFEST_PATH, manifest, 'utf8');

// ===== CUSTOM G-CLEF MASCOT ADAPTIVE ICON (VECTOR DRAWABLES) =====
const DRAWABLE_DIR = path.join(RES_DIR, 'drawable');
const ANYDPI_DIR = path.join(RES_DIR, 'mipmap-anydpi-v26');
fs.mkdirSync(DRAWABLE_DIR, { recursive: true });
fs.mkdirSync(ANYDPI_DIR, { recursive: true });

const BG_VECTOR = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#0B1120"
        android:pathData="M0,0h108v108h-108z" />
    <path
        android:fillColor="#172554"
        android:pathData="M54,10 A44,44 0 1,1 53.99,10 Z" />
</vector>
`;

const FG_VECTOR = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="128"
    android:viewportHeight="128">
    <path
        android:pathData="M71,22 C82,22 86,33 79,43 C72,53 51,60 47,73 C43,86 53,98 69,98 C84,98 92,88 90,76 C88,65 78,59 67,61 C56,63 51,71 55,79 C58,85 67,88 74,84"
        android:strokeColor="#38BDF8"
        android:strokeWidth="10"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
    <path
        android:pathData="M71,22 L59,102 C57,110 49,112 45,107 C42,103 45,98 50,99"
        android:strokeColor="#FF4D5A"
        android:strokeWidth="8"
        android:strokeLineCap="round" />
    <path
        android:fillColor="#0D1324"
        android:strokeColor="#38BDF8"
        android:strokeWidth="3"
        android:pathData="M68,62 A16,16 0 1,1 67.99,62 Z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M61,72 A4,4 0 1,1 60.99,72 Z M75,72 A4,4 0 1,1 74.99,72 Z" />
    <path
        android:fillColor="#0B0E17"
        android:pathData="M62,74 A2,2 0 1,1 61.99,74 Z M76,74 A2,2 0 1,1 75.99,74 Z" />
    <path
        android:pathData="M62,81 Q68,87 74,81"
        android:strokeColor="#FFFFFF"
        android:strokeWidth="2.4"
        android:strokeLineCap="round" />
</vector>
`;

const ADAPTIVE_XML = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background_pianator" />
    <foreground android:drawable="@drawable/ic_launcher_foreground_pianator" />
</adaptive-icon>
`;

fs.writeFileSync(path.join(DRAWABLE_DIR, 'ic_launcher_background_pianator.xml'), BG_VECTOR, 'utf8');
fs.writeFileSync(path.join(DRAWABLE_DIR, 'ic_launcher_foreground_pianator.xml'), FG_VECTOR, 'utf8');
fs.writeFileSync(path.join(ANYDPI_DIR, 'ic_launcher.xml'), ADAPTIVE_XML, 'utf8');
fs.writeFileSync(path.join(ANYDPI_DIR, 'ic_launcher_round.xml'), ADAPTIVE_XML, 'utf8');

// ===== OPTIONAL RELEASE KEYSTORE SIGNING CONFIG =====
const APP_GRADLE = path.join(ROOT, 'android', 'app', 'build.gradle');
if (fs.existsSync(APP_GRADLE)) {
  let gradle = fs.readFileSync(APP_GRADLE, 'utf8');
  if (!gradle.includes('pianatorReleaseSigning')) {
    const signingBlock = `
    // pianatorReleaseSigning (optional env-driven keystore for signed APK/AAB)
    signingConfigs {
        release {
            def ksPath = System.getenv("ANDROID_KEYSTORE_PATH")
            if (ksPath != null && !ksPath.isEmpty()) {
                storeFile file(ksPath)
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD") ?: ""
                keyAlias System.getenv("ANDROID_KEY_ALIAS") ?: ""
                keyPassword System.getenv("ANDROID_KEY_PASSWORD") ?: ""
            }
        }
    }
    buildTypes {`;
    gradle = gradle.replace('    buildTypes {', signingBlock);
    gradle = gradle.replace(
      '        release {',
      '        release {\n            if (System.getenv("ANDROID_KEYSTORE_PATH")) { signingConfig signingConfigs.release }'
    );
    fs.writeFileSync(APP_GRADLE, gradle, 'utf8');
    console.log('[ANDROID] Optional release signingConfigs wired in android/app/build.gradle.');
  }
}

console.log('[ANDROID] Manifest permissions and G-clef adaptive icon configured.');
