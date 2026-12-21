import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5180,
    proxy: {
      '/api': 'http://localhost:5050'
    }
  },
  resolve: {
    alias: {
      '@': '/src',
      '@components': '/src/components',
      '@layouts': '/src/layouts',
      '@pages': '/src/pages',
      '@features': '/src/features',
      '@hooks': '/src/hooks',
      '@services': '/src/services',
      '@context': '/src/context',
      '@utils': '/src/utils',
      '@styles': '/src/styles',
      '@routes': '/src/routes',
      '@assets': '/src/assets'
    }
  }
})