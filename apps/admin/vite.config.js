import { defineConfig } from 'vite';

// Admin: build independente da loja. Não carrega Three.js/GSAP.
// Apenas localhost em desenvolvimento; /api será encaminhado ao BFF (porta 3001).
export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3001', changeOrigin: false },
    },
  },
  preview: { host: '127.0.0.1', port: 4174, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false, target: 'es2022' },
});
