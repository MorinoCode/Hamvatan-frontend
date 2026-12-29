import { isNativeMobileApp } from '@/lib/hiddenContent'

/**
 * باز کردن لینک بیرونی در مرورگر بومی سیستم (SFSafariViewController در iOS
 * و Chrome Custom Tabs در Android) هنگام اجرا داخل Capacitor تا کاربر در
 * WebView گیر نیفتد؛ روی وب همان tab جدید با noopener/noreferrer باز می‌شود.
 */
const ENABLE_NATIVE_BROWSER = import.meta.env.MODE === 'app' || import.meta.env.MODE === 'test'

export async function openExternalUrl(url: string): Promise<void> {
  if (!/^https?:\/\//i.test(url)) return
  if (ENABLE_NATIVE_BROWSER && isNativeMobileApp()) {
    try {
      const { Browser } = await import('@capacitor/browser')
      await Browser.open({ url })
      return
    } catch {
      // اگر پلاگین بومی در دسترس نبود، fallback به window.open انجام می‌شود.
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}
