import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

/**
 * Trois sorties :
 * - par défaut      → dist/          site web installable (PWA, service worker) pour Vercel / Netlify ;
 * - --mode single   → dist-single/   un seul script, ensuite inliné dans UN fichier HTML autonome ;
 * - --mode artifact → dist-artifact/ page publiée sur claude.ai (noms de fichiers stables, pas de service worker).
 */
export default defineConfig(({ mode }) => {
  const html = mode === 'single' || mode === 'artifact'
  const names = { entryFileNames: 'assets/app.js', chunkFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]' }
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      ...(html ? [] : [VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png'],
        manifest: {
          name: 'Objectif B2',
          short_name: 'Objectif B2',
          description: "Anglais professionnel A2 → B2 : mines, pétrole, énergie",
          lang: 'fr',
          start_url: './',
          scope: './',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#0f172a',
          theme_color: '#b91c1c',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          // Les appels au serveur (synchronisation, IA) ne passent jamais par le cache.
          navigateFallbackDenylist: [/^\/api\//],
        },
      })]),
    ],
    resolve: html ? { alias: { 'virtual:pwa-register': fileURLToPath(new URL('./src/pwa-stub.ts', import.meta.url)) } } : undefined,
    // Le contenu pédagogique (≈ 2 400 mots) est volontairement embarqué : il reste disponible hors ligne.
    build: html
      ? {
          outDir: mode === 'single' ? 'dist-single' : 'dist-artifact',
          emptyOutDir: true,
          chunkSizeWarningLimit: 3000,
          rolldownOptions: { output: mode === 'single' ? { ...names, codeSplitting: false } : names },
        }
      : { chunkSizeWarningLimit: 1200 },
    test: { environment: 'node', include: ['src/**/*.test.ts'] },
  }
})
