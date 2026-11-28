import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'SuperFeria',
        short_name: 'SuperFeria',
        description: 'Lista de víveres de la casa: qué tenemos y qué hay que comprar.',
        lang: 'es-CL',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#f8f6f1',
        background_color: '#f8f6f1',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        navigateFallback: '/index.html',
        // Fotos del catálogo (public/productos): fuera del precache (~120 archivos), se guardan al verlas.
        runtimeCaching: [
          {
            urlPattern: /\/productos\/[^/]+\.webp$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fotos-catalogo',
              expiration: { maxEntries: 300 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
