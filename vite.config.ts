import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const basePath = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base: basePath,
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      input: {
        main: resolve(rootDir, 'index.html'),
        prototypeA: resolve(rootDir, 'prototype-a.html'),
      },
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            {
              name: 'three-extras',
              test: /node_modules[\\/]three[\\/]examples[\\/]/,
              priority: 40,
            },
            {
              name: 'three-core',
              test: /node_modules[\\/]three[\\/]/,
              priority: 30,
            },
            {
              name: 'postprocessing',
              test: /node_modules[\\/]postprocessing[\\/]/,
              priority: 20,
            },
            {
              name: 'gsap',
              test: /node_modules[\\/]gsap[\\/]/,
              priority: 20,
            },
            {
              name: 'studio-kit',
              test: /node_modules[\\/](qrcode|fflate)[\\/]/,
              priority: 20,
            },
            {
              name: 'audio-vendor',
              test: /node_modules[\\/]howler[\\/]/,
              priority: 20,
            },
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|wouter)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
});
