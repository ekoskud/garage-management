// Build config for the standalone Windows/desktop app (npm run build:local).
// Kept separate from vite.config.ts so it doesn't depend on Figma Make files.
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

function fillHtmlSlots(): Plugin {
  const slots: Record<string, string> = {
    'figma:lang': 'en',
    'figma:title': 'Garasi — Personal Garage',
    'figma:head-end': '<link rel="icon" type="image/svg+xml" href="./favicon.svg" />\n    <link rel="preload" href="./fonts/geist.woff2" as="font" type="font/woff2" crossorigin />',
  }
  return {
    name: 'garasi-html-slots',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace(/<!-- (figma:[a-z-]+) -->/g, (_, k: string) => slots[k] ?? ''),
    },
  }
}

export default defineConfig({
  // Relative asset URLs so the same build works at "/" and behind a path prefix (e.g. /garasi/).
  base: './',
  plugins: [react(), tailwindcss(), fillHtmlSlots()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  build: { outDir: 'dist', emptyOutDir: true },
})
