import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: './', define: { 'process.env.NODE_ENV': JSON.stringify('production') }, plugins: [react()],
  build: { target: 'es2022', outDir: 'atlas', emptyOutDir: true,
    lib: { entry: 'atlas-source/embedded.tsx', formats: ['es'], fileName: () => 'entry.js' },
    rollupOptions: { output: { inlineDynamicImports: true, assetFileNames: '[name]-[hash][extname]' } },
    chunkSizeWarningLimit: 1200 }
})
