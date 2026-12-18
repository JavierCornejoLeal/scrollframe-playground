import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue({
      template: {
        // Keep absolute URLs such as /sequence/... as written: the sequence is shared at the site
        // root, so building with --base /vue/ must not rewrite the pre-rendered poster to /vue/sequence/.
        transformAssetUrls: { includeAbsolute: false },
        compilerOptions: {
          isCustomElement: (tag) => tag === 'scroll-sequence',
        },
      },
    }),
  ],
})
