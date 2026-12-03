import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwind()],
  build: { rollupOptions: { output: { manualChunks: { charts: ["recharts"] } } } },
  server: {
    proxy: {
      '/api/core': 'http://localhost:8080',
      '/api/ai': 'http://localhost:3001'
    }
  }
});
