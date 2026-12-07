import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 4101,
    strictPort: true,
  },
  preview: {
    port: 4101,
    strictPort: true,
  },
})
