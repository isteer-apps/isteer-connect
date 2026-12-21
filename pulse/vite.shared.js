import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

/**
 * One factory for both Pulse apps (employee and admin). They share code in ./shared,
 * build to their own folders and install as separate PWAs with their own address.
 */
export function pulseConfig({ app, name, shortName, description, themeColor, port }) {
  return defineConfig(({ mode }) => {
    const envDir = fileURLToPath(new URL('.', import.meta.url));
    const env = loadEnv(mode, envDir, '');
    const apiTarget = env.VITE_DEV_API_TARGET || 'http://localhost:8080';
    const proxy = { '/api': { target: apiTarget, changeOrigin: true } };
    return {
      root: fileURLToPath(new URL(`./${app}`, import.meta.url)),
      envDir,
      define: { __PULSE_APP__: JSON.stringify(app), __PULSE_VERSION__: JSON.stringify(env.npm_package_version || '1.0.0') },
      resolve: { alias: { '@shared': fileURLToPath(new URL('./shared', import.meta.url)) } },
      build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
      plugins: [
        react(),
        VitePWA({
          strategies: 'injectManifest',
          srcDir: '../shared',
          filename: 'sw.js',
          registerType: 'autoUpdate',
          injectRegister: false,
          includeAssets: ['icons/apple-touch-icon.png', 'icons/mark.svg'],
          manifest: {
            id: '/', name, short_name: shortName, description,
            start_url: '/', scope: '/', display: 'standalone', orientation: 'any',
            background_color: '#FFFFFF', theme_color: themeColor,
            icons: [
              { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
            ]
          },
          injectManifest: { rollupFormat: 'iife', globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 },
          devOptions: { enabled: false }
        })
      ],
      server: { port, proxy },
      preview: { port, proxy }
    };
  });
}
