import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin, type ProxyOptions } from 'vite'
import { APP_NAME } from './src/config/brand.ts'

const API_PROXY_TARGET = process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:3000'

function createApiProxy(target: string): ProxyOptions {
  let lastLoggedAt = 0
  return {
    target,
    changeOrigin: false,
    configure(proxy) {
      proxy.on('error', (error, req, res) => {
        const now = Date.now()
        if (now - lastLoggedAt > 5000) {
          lastLoggedAt = now
          console.warn(
            `[vite-proxy] Backend at ${target} is unreachable (${req.url ?? '/api'}): ${error.message}. Start backend with "npm --prefix backend run dev".`,
          )
        }
        if ('writeHead' in res && !res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' })
          res.end(
            JSON.stringify({
              message: 'سرور API در دسترس نیست؛ لطفاً سرور backend را اجرا کنید.',
              code: 'backend_unavailable',
            }),
          )
        }
      })
    },
  }
}

// نام برند در index.html از همان منبع کد (src/config/brand.ts) پر می‌شود؛
// بنابراین عنوان/توضیح اولیه برای سئو و اولین پینت درست است و نسخه‌ی دوم editable ندارد.
function brandHtml(): Plugin {
  return {
    name: 'brand-html',
    transformIndexHtml(html: string) {
      return html.replaceAll('%APP_NAME%', APP_NAME)
    },
  }
}

// مانیفست برای خوانایی در `public/` چندخطی می‌ماند؛ نسخهٔ ساخته‌شده فشرده است تا
// فاصله/خط‌های تکراری از بودجهٔ بایت `dist` کم نکنند (مرورگر همیشه مانیفست را
// می‌گیرد، پس این بایت‌ها در مسیر واقعی هزینه‌اند).
function compactManifest(): Plugin {
  return {
    name: 'compact-manifest',
    apply: 'build',
    closeBundle() {
      const file = fileURLToPath(new URL('./dist/manifest.webmanifest', import.meta.url))
      try {
        writeFileSync(file, JSON.stringify(JSON.parse(readFileSync(file, 'utf8'))))
      } catch {
        // بدون مانیفست در خروجی (مثل build تستی) چیزی برای فشرده‌کردن نیست.
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), brandHtml(), compactManifest()],
  resolve: {
    // ایمپورت مطلق: import HomePage from '@/pages/HomePage/HomePage'
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // پورت ۵۱۷۳/۵۱۷۴ در این ماشین به پروژه‌های دیگری تعلق دارند؛ سایت روی ۵۱۸۰ می‌آید.
    port: 5180,
    // اگر پورت مشغول باشد Vite بی‌صدا پورت دیگری نمی‌گیرد (مبدأ در بک‌اند ثبت است).
    strictPort: true,
    host: true,
    // پیکربندی دسترسی فایل‌سیستم سرور توسعه
    fs: {
      allow: [
        fileURLToPath(new URL('.', import.meta.url)),
      ],
    },
    // درخواست‌های /api به بک‌اند می‌رسد؛ همین‌طور کوکی نشست same-origin می‌ماند.
    proxy: {
      '/api': createApiProxy(API_PROXY_TARGET),
    },
  },
  // پیش‌نمایش باندل ساخته‌شده (هارنس UI) هم مثل dev باید /api را پروکسی کند.
  preview: {
    host: '127.0.0.1',
    proxy: {
      '/api': createApiProxy(API_PROXY_TARGET),
    },
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      // باندل SSR یک فایل ورودی است و تقسیم وندور برایش معنا ندارد؛ تابع
      // manualChunks فقط برای باندل مرورگر اعمال می‌شود.
      output: isSsrBuild
        ? {}
        : {
            // وندورها از کد اپ جدا می‌شوند تا مرورگر بتواند آن‌ها را طولانی‌مدت کش کند.
            // (Rolldown فقط فرم تابعی را می‌پذیرد)
            manualChunks(id: string) {
              if (!id.includes('node_modules')) return
              if (/node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/.test(id)) {
                return 'react'
              }
              if (/node_modules[\\/](@tanstack|axios)[\\/]/.test(id)) {
                return 'data'
              }
            },
          },
    },
  },
}))
