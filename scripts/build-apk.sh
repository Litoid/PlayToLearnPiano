#!/usr/bin/env bash
# made by alienGraphs | Reproducible local and CI script to build Pianator Android APK
set -euo pipefail

# ===== BUILD WEB BUNDLE =====
echo "[APK] Building production web bundle (offline 30+ song catalog included)..."
npm run build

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
echo "[APK] Success! Downloadable APK ready at: ${OUT_APK}"
ls -lh "${OUT_APK}"
