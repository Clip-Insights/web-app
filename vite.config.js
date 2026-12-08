import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
// Dev only: the design exploration is its own HTML entry (design-exploration/index.html),
// which Vite serves at /design-exploration/. Send the slash-less URL there too
// instead of the app's 404 page. Not used by `vite build`.
const designExploration = {
  name: 'design-exploration-redirect',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === '/design-exploration' || req.url?.startsWith('/design-exploration?')) {
        res.writeHead(302, { Location: req.url.replace('/design-exploration', '/design-exploration/') });
        res.end();
        return;
      }
      next();
    });
  },
};

export default defineConfig({
  plugins: [react(), designExploration],
  resolve: {
    alias: {
      '@': path.resolve(path.dirname(fileURLToPath(import.meta.url)), './src'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  base: '/',
  build: {
    rollupOptions: {
      output: {
        // React and the router change far less often than app code, so keeping
        // them in their own file lets browsers reuse it across deploys.
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler|react-router|cookie|set-cookie-parser)\//.test(id)) return 'react';
        },
      },
    },
  },
})
