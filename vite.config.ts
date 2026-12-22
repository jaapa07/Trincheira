import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { assetsInlineLimit: 4_000_000,  chunkSizeWarningLimit: 6000 } });
