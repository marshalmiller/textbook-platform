import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

// Copy PDF.js worker files to public directory
import { copyFileSync } from 'fs'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

try {
  copyFileSync(
    resolve(__dirname, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs'),
    resolve(__dirname, 'public/pdf.worker.min.js')
  )
} catch (error) {
  console.warn('Could not copy PDF.js worker file:', error.message)
}

export default defineConfig({
  plugins: [react()],
  define: {
    global: 'globalThis',
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 3000,
    host: true,
  },
  build: {
    outDir: 'build',
    assetsDir: 'static',
  },
})
