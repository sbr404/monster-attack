import { defineConfig } from 'vite';

// GitHub Pages serves the site from https://<user>.github.io/<repo>/,
// so production builds need the repo name as the base path.
// Override with VITE_BASE (e.g. "/" for a custom domain).
const REPO_BASE = '/monster-attack/';

export default defineConfig(({ command, isPreview }) => ({
  // dev server uses '/', build + preview use the Pages sub-path
  base: process.env.VITE_BASE ?? (command === 'serve' && !isPreview ? '/' : REPO_BASE),
  build: {
    target: 'es2022',
    // Phaser alone is ~1.5 MB minified; that's expected.
    chunkSizeWarningLimit: 2500,
  },
  server: { host: true },
}));
