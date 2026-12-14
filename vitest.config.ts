import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// کانفیگ تست‌ها جدا از `vite.config.ts` است تا تنظیمات dev/build دست نخورد؛
// فقط alias و پلاگین React لازم است.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // فایل‌های تایپ‌محض و زیرساخت تست، کد اجرایی ندارند.
      exclude: ['src/**/*.d.ts', 'src/types/**', 'src/test/**', 'src/**/*.test.{ts,tsx}'],
      reporter: ['text', 'text-summary', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
    },
  },
})
