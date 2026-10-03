import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { configDefaults } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'dist' },
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, '.tmp/**'],
    setupFiles: './tests/setup.ts',
    coverage: { reporter: ['text', 'html'] },
  },
});
