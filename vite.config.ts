import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    preact(),
    VitePWA({
      // 'prompt' without prompting: a new version waits until the app is closed, never mid-round
      registerType: 'prompt',
      injectRegister: 'script-defer',
      manifest: {
        name: 'Woordagent',
        short_name: 'Woordagent',
        lang: 'nl-BE',
        display: 'standalone',
        orientation: 'landscape',
        start_url: './',
        scope: './',
        background_color: '#fbf9f4',
        theme_color: '#1c7ed6',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,woff,woff2,png,svg,ico}'] },
    }),
  ],
});
