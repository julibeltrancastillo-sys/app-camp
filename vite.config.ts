import { defineConfig } from 'vite';

// base relativa: la mateixa build funciona en qualsevol carpeta o allotjament (artifact, servidor, fitxer local servit).
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as never);
