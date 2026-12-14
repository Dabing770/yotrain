import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base so the build works on GitHub Pages under /<repo>/ and locally.
export default defineConfig({
  base: './',
  plugins: [react()],
  // mathjax-full reads its version via eval('require') unless this is defined.
  define: { PACKAGE_VERSION: JSON.stringify('3.2.1') },
  build: { chunkSizeWarningLimit: 4000 },
})
