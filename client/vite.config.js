import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development, API calls to /api are forwarded to the Express server on port 5055.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true, // lets you open the app on your phone over the same Wi-Fi
    proxy: { '/api': 'http://localhost:5055' },
  },
  build: {
    chunkSizeWarningLimit: 900,
  },
});
