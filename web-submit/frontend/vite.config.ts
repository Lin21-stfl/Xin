import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// 开发与生产都从同源 /api 访问，避免浏览器保存服务地址。
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  // 同步预加载依赖分包，断网后切换教师端仍能工作。
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(?:@codemirror|@lezer|codemirror|style-mod|crelt)\//.test(id))
            return 'editor'
          if (/node_modules\/(?:react|react-dom|react-router|react-router-dom|scheduler)\//.test(id))
            return 'react'
          if (/node_modules\/(?:antd\/|rc-|@rc-component|@ant-design)/.test(id)) return 'antd'
        },
      },
    },
  },
  server: {
    port: 3000,
    strictPort: true,
    watch: { ignored: [/[\\/]\.tmpdir[\\/]/, /\.tmp$/] },
    proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } },
  },
})
