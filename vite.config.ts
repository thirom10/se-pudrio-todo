/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages sirve el sitio en /se-pudrio-todo/.
export default defineConfig({
  base: '/se-pudrio-todo/',
  plugins: [react()],
  // Online, los dos tienen que estar jugando la misma versión.
  define: { __VERSION__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? 'local') },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'servidor/**/*.test.ts'],
    environment: 'node',
    // Las máquinas de GitHub a veces andan a la mitad: el límite es para lo que se cuelga, no para lo lento.
    testTimeout: 30_000,
  },
});
