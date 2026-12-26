import type { CapacitorConfig } from '@capacitor/cli';

// appId and appName are placeholders until the product owner picks the final name (spec §20.1).
// The appId cannot change after a Play Store release, so confirm it before Stage 9.
const config: CapacitorConfig = {
  appId: 'org.biblequiz.bank',
  appName: 'Bible Quiz Bank',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
