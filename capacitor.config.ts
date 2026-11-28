import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.zainaxes.axeshub',
  appName: 'Axes Hub',
  webDir: 'public/mobile-shell',
  server: {
    url: process.env.CAPACITOR_SERVER_URL || 'https://axeshub.zainaxes.com/dashboard',
    cleartext: false,
    errorPath: 'offline.html',
    allowNavigation: [
      'axeshub.zainaxes.com',
      '*.zainaxes.com',
      '*.supabase.co',
      'accounts.google.com',
      'github.com',
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    backgroundColor: '#161518',
  },
};

export default config;
