import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  // Keep the browser on Vite while sending only the contact API through the
  // locally running Cloudflare Worker. The Worker remains the auth boundary.
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/contact': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
      },
    },
  },
});
