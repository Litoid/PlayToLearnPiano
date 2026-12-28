// made by alienGraphs | Capacitor native Android bridge for orientation lock, KeepAwake, and mic permissions

// ===== CAPACITOR RUNTIME TYPINGS =====
interface CapacitorRuntime {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    ScreenOrientation?: {
      lock: (opts: { orientation: 'landscape' | 'portrait' }) => Promise<void>;
      unlock: () => Promise<void>;
    };
    KeepAwake?: {
      keepAwake: () => Promise<void>;
      allowSleep: () => Promise<void>;
    };
  };
}

function getCapacitor(): CapacitorRuntime | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { Capacitor?: CapacitorRuntime }).Capacitor;
}

// ===== NATIVE PLATFORM DETECTION =====
export function isNativeApp(): boolean {
  return Boolean(getCapacitor()?.isNativePlatform?.());
}

export function isNativeAndroid(): boolean {
  const cap = getCapacitor();
  return Boolean(cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android');
}

// ===== ORIENTATION LOCK (LANDSCAPE IN PLAY, UNLOCKED IN EDITOR) =====
export async function lockPlayLandscape(): Promise<void> {
  const nativeOrient = getCapacitor()?.Plugins?.ScreenOrientation;
  if (isNativeApp() && nativeOrient) {
    try {
      await nativeOrient.lock({ orientation: 'landscape' });
      return;
    } catch {
      // Fall back to web Screen Orientation API
    }
  }
  if (typeof screen === 'undefined') return;
  try {
    const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    if (orient?.lock) await orient.lock('landscape');
  } catch {
    // Ignore on browsers that require fullscreen or PWA install
  }
}

export async function unlockOrientationForEditor(): Promise<void> {
  const nativeOrient = getCapacitor()?.Plugins?.ScreenOrientation;
  if (isNativeApp() && nativeOrient) {
    try {
      await nativeOrient.unlock();
      return;
    } catch {
      // Fall back to web unlock
    }
  }
  if (typeof screen === 'undefined') return;
  try {
    const orient = screen.orientation as ScreenOrientation & { unlock?: () => void };
    if (orient?.unlock) orient.unlock();
  } catch {
    // Ignore if unsupported
  }
}

// ===== KEEP-AWAKE SCREEN WAKE LOCK =====
let webWakeSentinel: { release: () => Promise<void> } | null = null;

export async function setPracticeKeepAwake(active: boolean): Promise<void> {
  const nativeKeepAwake = getCapacitor()?.Plugins?.KeepAwake;
  if (isNativeApp() && nativeKeepAwake) {
    try {
      if (active) await nativeKeepAwake.keepAwake();
      else await nativeKeepAwake.allowSleep();
      return;
    } catch {
      // Fall through to web Wake Lock API
    }
  }

  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
  };
  if (!nav.wakeLock) return;

  try {
    if (active && !webWakeSentinel) {
      webWakeSentinel = await nav.wakeLock.request('screen');
    } else if (!active && webWakeSentinel) {
      await webWakeSentinel.release();
      webWakeSentinel = null;
    }
  } catch {
    // Wake lock may be denied when tab is backgrounded
  }
}

// ===== NATIVE ANDROID MICROPHONE PERMISSION FLOW =====
export async function ensureNativeMicPermission(): Promise<{ granted: boolean; message?: string }> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      granted: false,
      message: 'Microphone requires HTTPS or the Pianator Android app.',
    };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    return { granted: true };
  } catch {
    return {
      granted: false,
      message: isNativeAndroid()
        ? 'Allow Microphone in Android Settings > Apps > Pianator > Permissions to hear your piano.'
        : 'Microphone permission denied. Allow mic access in your browser bar to hear your piano.',
    };
  }
}
