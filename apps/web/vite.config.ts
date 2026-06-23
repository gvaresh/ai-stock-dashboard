import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
        '@ai-stock/shared-types': resolve(__dirname, '../../libs/shared-types/src'),
        '@ai-stock/shared-utils': resolve(__dirname, '../../libs/shared-utils/src'),
      },
    },
    server: {
      port: 4200,
      host: true,
      proxy: {
        '/api': {
          target: env.VITE_API_URL || 'http://localhost:3000',
          changeOrigin: true,
          secure: false,
        },
      },
    },
    build: {
      outDir: '../../dist/apps/web',
      emptyOutDir: true,
      sourcemap: mode !== 'production',
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            charts: ['recharts', 'd3'],
            ui: ['lucide-react', 'clsx', 'tailwind-merge'],
            state: ['zustand', '@tanstack/react-query'],
            socket: ['socket.io-client'],
          },
        },
      },
    },
    define: {
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version),
    },
  };
});
