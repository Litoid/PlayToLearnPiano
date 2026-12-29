#!/usr/bin/env bash
# made by alienGraphs | Reproducible local and CI script to build Pianator Android APK
set -euo pipefail

CHECK_ONLY="${1:-}"

# ===== PREFLIGHT CHECKS =====
echo "[APK] Running Android Capacitor release preflight checks..."
for cmd in node npm bun; do
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "[APK] Missing required tool: ${cmd}" >&2
    exit 1
  fi
done

if [ ! -f "capacitor.config.ts" ]; then
  echo "[APK] capacitor.config.ts not found in $(pwd)." >&2
  exit 1
fi

# ===== BUILD WEB BUNDLE =====
echo "[APK] Building production web bundle (offline 37+ song catalog + PWA cache included)..."
npm run build
node scripts/configure-android.mjs --verify

if [ "${CHECK_ONLY}" = "--check" ]; then
  echo "[APK] Preflight & Android config verification passed (--check mode)."
  exit 0
fi

# ===== SYNC CAPACITOR ANDROID =====
if [ ! -d "android" ]; then
  echo "[APK] Adding Capacitor Android platform..."
  npx cap add android
fi

echo "[APK] Applying custom G-clef adaptive icon and AndroidManifest permissions..."
node scripts/configure-android.mjs

echo "[APK] Syncing dist/ assets into android/..."
npx cap sync android

# ===== ASSEMBLE DEBUG APK =====
echo "[APK] Building Android Debug APK via Gradle..."
pushd android >/dev/null
chmod +x ./gradlew
./gradlew assembleDebug --no-daemon
popd >/dev/null

OUT_APK="dist/pianator-play-to-learn-debug.apk"
cp android/app/build/outputs/apk/debug/app-debug.apk "${OUT_APK}"
echo "[APK] Success! Downloadable Debug APK ready at: ${OUT_APK}"
ls -lh "${OUT_APK}"

# ===== OPTIONAL SIGNED RELEASE APK & AAB =====
if [ -n "${ANDROID_KEYSTORE_PATH:-}" ] && [ -f "${ANDROID_KEYSTORE_PATH}" ]; then
  echo "[APK] Keystore detected — building signed Release APK and AAB..."
  pushd android >/dev/null
  ./gradlew assembleRelease bundleRelease --no-daemon
  popd >/dev/null

  OUT_REL_APK="dist/pianator-play-to-learn-release.apk"
  OUT_REL_AAB="dist/pianator-play-to-learn-release.aab"
  cp android/app/build/outputs/apk/release/app-release.apk "${OUT_REL_APK}"
  cp android/app/build/outputs/bundle/release/app-release.aab "${OUT_REL_AAB}"
  echo "[APK] Signed Release artifacts ready:"
  ls -lh "${OUT_REL_APK}" "${OUT_REL_AAB}"
else
  echo "[APK] No ANDROID_KEYSTORE_PATH configured; skipping signed release APK/AAB."
fi
