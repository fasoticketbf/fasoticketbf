import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true
  },
  build: {
    outDir: 'build',
    sourcemap: false,
    // Copier le service worker dans le dossier de build
    rollupOptions: {
      input: {
        main: 'index.html',
      },
      output: {
        manualChunks: undefined
      }
    }
  },
  // S'assurer que le service worker n'est pas hashé
  publicDir: 'public'
})