import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const sanitize = (value?: string) => {
    const trimmed = (value || '').trim();
    return trimmed && trimmed !== 'MY_GEMINI_API_KEY' && trimmed !== 'MY_OPENAI_API_KEY' ? trimmed : '';
  };
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(sanitize(env.GEMINI_API_KEY)),
      'process.env.OPENAI_API_KEY': JSON.stringify(sanitize(env.OPENAI_API_KEY)),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        'react': path.resolve(__dirname, 'node_modules/react'),
        'react-dom': path.resolve(__dirname, 'node_modules/react-dom'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
    optimizeDeps: {
      exclude: ['firebase', 'firebase/app', 'firebase/auth', 'firebase/firestore'],
    },
  };
});
