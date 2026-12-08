import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    watch: {
      ignored: [
        '**/sound/**',
        '**/photos/**',
        '**/prizes/**',
        '**/room/**',
        '**/location/**',
        '**/nw tre/**',
        '**/yvelaferi/**',
        '**/*.mp4',
        '**/*.mp3',
        '**/*.mov',
        '**/*.zip',
      ],
    },
  },
});
