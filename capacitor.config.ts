import type { CapacitorConfig } from '@capacitor/cli';

// The appId can never change after a Play Store release (decided 2026-12-26).
const config: CapacitorConfig = {
  appId: 'io.github.pachemwi.knowyourbible',
  appName: 'Know Your Bible',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
