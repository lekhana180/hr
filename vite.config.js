import os from 'os';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = (env.VITE_API_BASE_URL || 'http://localhost:5000')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');

  return {
    plugins: [react()],
    // Keep Vite's pre-bundle cache outside node_modules/OneDrive to prevent Windows EPERM rename locks
    cacheDir: path.join(os.tmpdir(), 'ai-samrat-hrms-vite-cache'),
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-router-dom',
        'axios',
        'lucide-react',
        'clsx',
        'tailwind-merge'
      ]
    },
    server: {
      port: 3000,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true
        },
        '/uploads': {
          target: apiTarget,
          changeOrigin: true
        }
      }
    }
  };
});
