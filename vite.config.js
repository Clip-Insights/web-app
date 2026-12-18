import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { validateBuildEnv } from './src/config/buildEnv.js'

const root = path.dirname(fileURLToPath(import.meta.url))

// https://vitejs.dev/config/
const config = {
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(root, './src'),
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
}

export default defineConfig(({ command, mode }) => {
  if (command === 'build') validateBuildEnv(loadEnv(mode, root), mode)
  return config
})
