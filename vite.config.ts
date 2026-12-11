import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' 让构建产物用相对路径，GitHub Pages 子路径能跑。
//
// 关键：output.format = 'iife'
// Vite 默认输出 ESM（<script type="module">），而 Chrome 在 file:// 下把
// module 脚本一律按 CORS 拦掉（连内联的也不执行，且不报错）。
// 输出 IIFE 后可以放进普通 <script>，双击 dist/index.html 就能离线用。
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2018',
    assetsInlineLimit: 0,
    modulePreload: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'assets/app.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/__tests__/**/*.test.ts'],
  },
} as Parameters<typeof defineConfig>[0])
