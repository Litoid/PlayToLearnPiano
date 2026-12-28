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
