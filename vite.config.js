import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path  from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    port:        3000,
    host:        true,
    strictPort:  true,
    allowedHosts: 'all',
    cors:        true,
    proxy: {
      // /hf/*  → proxy server → HF Inference API (with key)
      '/hf': {
        target:       'http://localhost:4000',
        changeOrigin: true,
      },
      // /img/* → proxy server → Pollinations (free image gen)
      '/img': {
        target:       'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  preview: { host: true, port: 3000 },
})
