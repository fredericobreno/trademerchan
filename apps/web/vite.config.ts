import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const api = process.env.API_URL ?? 'http://localhost:3000';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src/sw',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false,
      // The manifest is per tenant, served by the API.
      manifest: false,
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  preview: {
    allowedHosts: ['.localhost'],
    proxy: {
      '/graphql': { target: api, ws: true, changeOrigin: false },
      '/manifest.webmanifest': { target: api, changeOrigin: false },
      '/imports': { target: api, changeOrigin: false },
    },
  },
  server: {
    port: 5173,
    // Tenants are served on <subdomain>.localhost.
    allowedHosts: ['.localhost'],
    proxy: {
      // Keep the Host header: the API resolves the tenant from it.
      '/graphql': { target: api, ws: true, changeOrigin: false },
      '/manifest.webmanifest': { target: api, changeOrigin: false },
      '/imports': { target: api, changeOrigin: false },
    },
  },
});
