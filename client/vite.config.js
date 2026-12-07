import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In development, API calls to /api are forwarded to the Express server.
// The port is read from PORT in the project's .env file (the same setting the server uses),
// so the website and the API always agree. Default: 5055 (port 5000 is taken by AirPlay on Macs).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '..', '');
  const apiPort = process.env.PORT || env.PORT || 5055;

  return {
    plugins: [react()],
    server: {
      port: 5173,
      host: true, // lets you open the app on your phone over the same Wi-Fi
      proxy: { '/api': `http://localhost:${apiPort}` },
    },
    build: {
      chunkSizeWarningLimit: 900,
    },
  };
});
