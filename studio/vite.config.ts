import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Giao diện web (giai đoạn 3). Build ra web/dist, server Python phục vụ tại 127.0.0.1:5678.
const api = 'http://127.0.0.1:5678';
export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  server: { port: 5173, proxy: { '/api': api, '/proj': api, '/out': api } },
});
