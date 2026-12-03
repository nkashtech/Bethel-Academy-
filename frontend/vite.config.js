import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: { manualChunks: { vendor: ['react', 'react-dom', 'react-router-dom', 'axios', 'react-hot-toast'] } },
    },
  },
  server: {
    port: 3020,
    host: true,
    // API_PROXY points the dev proxy at another port, e.g. when :3021 is taken.
    proxy: { '/api': { target: process.env.API_PROXY || 'http://localhost:3021', changeOrigin: true } },
  },
})
