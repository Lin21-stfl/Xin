import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// 开发与生产都从同源 /api 访问，避免浏览器保存服务地址。
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: {
    port: 3000, strictPort: true,
    watch: { ignored: [/[\\/]\.tmpdir[\\/]/, /\.tmp$/] },
    proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } }
  }
})
