import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// /free-session.css lives in public/ under a fixed name, so browsers may keep an old copy.
// A content hash in its URL makes every change reach users immediately.
const cssVersion = createHash('md5').update(readFileSync('public/free-session.css')).digest('hex').slice(0, 8)

export default defineConfig({
  build: { manifest: true },
  resolve: { dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom'] },
  plugins: [
    react(),
    {
      // lets index.html reference the versioned stylesheet URL
      name: 'fs-css-version',
      transformIndexHtml: (html: string) => html.replaceAll('__FS_CSS_VERSION__', cssVersion),
    },
  ],
  define: { __CSS_VERSION__: JSON.stringify(cssVersion) },
  server: {
    port: 5173,
    fs: { allow: [process.cwd(), fileURLToPath(new URL('../lms', import.meta.url))] },
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/media': { target: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000', changeOrigin: true },
    },
  },
})
