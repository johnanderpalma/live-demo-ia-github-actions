// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages serves the project under /<repo>/. Override with BASE_PATH=/ for a custom domain.
const base = process.env.BASE_PATH ?? '/live-demo-ia-github-actions/';

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL ?? 'https://johnanderpalma.github.io',
  base,
  output: 'static',
  build: {
    // Keep CSS/JS as external files so the CSP can stay strict (script-src 'self').
    inlineStylesheets: 'never',
  },
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 },
    // The deck imports the real workflow files from ../.github with ?raw.
    server: { fs: { allow: ['..'] } },
  },
});
