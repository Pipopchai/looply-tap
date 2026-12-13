import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { resolve } from 'node:path'

export default defineConfig({
  build: {
    rollupOptions: {
      input: { main: resolve(__dirname, 'index.html'), admin: resolve(__dirname, 'admin.html'), privacy: resolve(__dirname, 'privacy.html'), terms: resolve(__dirname, 'terms.html') },
    },
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'fonts/*.woff2'],
      manifest: {
        name: 'Looply Tap',
        short_name: 'Looply Tap',
        description: 'แตะ TAP แล้วไม่ลืมของ และได้ของคืนเมื่อทำหาย',
        lang: 'th',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#E9E3FF',
        theme_color: '#2A2260',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,webp,jpg,png}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/(admin|privacy|terms)/],
        globIgnores: ['**/admin*'],
        // Web Push: show reminders and open the item when tapped
        importScripts: ['push-sw.js'],
        // น้องลูป's voice clips: cached on first play, not precached (2 MB)
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname.startsWith('/audio/') && url.pathname.endsWith('.mp3'), handler: 'CacheFirst', options: { cacheName: 'loop-voice', expiration: { maxEntries: 160 }, rangeRequests: true } }],
      },
    }),
  ],
})
