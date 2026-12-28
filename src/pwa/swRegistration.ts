// made by alienGraphs | Safe offline-first PWA service worker registration for web builds

// ===== SERVICE WORKER REGISTRATION =====
export function registerOfflineServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const proto = window.location.protocol;
  // Skip inside Capacitor native schemes or non-HTTP(S) contexts
  if (proto !== 'https:' && proto !== 'http:') return;
  const isCapacitor = Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
  if (isCapacitor) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Non-fatal in restricted browser contexts
    });
  });
}
