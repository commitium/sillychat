import {defineConfig} from 'vite'

// Relative asset URLs so the same build works at the site root
// (local preview) and at https://commitium.github.io/sillychat/.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsDir: 'assets',
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
})
