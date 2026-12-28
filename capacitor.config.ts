// made by alienGraphs | Capacitor Android configuration for Pianator Play To Learn APK
import type { CapacitorConfig } from '@capacitor/cli';

// ===== CAPACITOR CONFIG =====
const config: CapacitorConfig = {
  appId: 'com.aliengraphs.pianator',
  appName: 'Pianator: Play To Learn',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0b0e17',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
