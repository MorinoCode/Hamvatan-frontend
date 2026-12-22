import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { APP_NAME } from './src/config/brand.ts'

function brandHtml(): Plugin {
  return {
    name: 'brand-html-app',
    transformIndexHtml(html: string) {
      return html.replaceAll('%APP_NAME%', APP_NAME)
    },
  }
}

/**
 * پیکربندی ساخت خروجی کلاینتی (SPA) برای Capacitor iOS و Android.
 * خروجی در `dist-app` قرار می‌گیرد تا با بیلد SSR وب (`dist` و `check-budget.mjs`) تداخلی نداشته باشد.
 */
export default defineConfig({
  plugins: [react(), brandHtml()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist-app',
    emptyOutDir: true,
    sourcemap: false,
  },
})
