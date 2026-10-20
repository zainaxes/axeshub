import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.zedot.shopify',
  appName: 'zedot Shopify',
  webDir: 'public',
  server: {
    // Allows loading live Next.js app in development or preview mode
    url: 'http://localhost:3000/shopify-preview',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    captureInput: true,
  },
};

export default config;
