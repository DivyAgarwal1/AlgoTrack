import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-firebase',
              test: /node_modules[\\/](firebase|@firebase)/
            },
            {
              name: 'vendor-recharts',
              test: /node_modules[\\/](recharts|d3-|victory-vendor)/
            },
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)/
            }
          ]
        }
      }
    }
  },
  server: {
    proxy: {
      '/api/atcoder': {
        target: 'https://atcoder.jp',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/atcoder/, '')
      },
      '/api/leetcode': {
        target: 'https://leetcode.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/leetcode/, '')
      }
    }
  }
})
