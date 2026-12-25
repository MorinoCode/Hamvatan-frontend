import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useUiStore } from '@/store/uiStore'
import RobotAvatar from './RobotAvatar'
import { CHAT_COPY } from './chatCopy'
import './ChatWidget.css'

// پنل و منطق چت عمداً در چانک جدا هستند: دکمهٔ شناور در همان اولین بایت‌های
// صفحه می‌آید (بدون پرش/تأخیر)، ولی ~۲۰۰ خط TSX و ~۵۰۰ خط CSS چت و کد
// درخواست‌هایش فقط وقتی باز شود دانلود می‌شوند. همین ماژول یک بار دیگر در
// `loadPanel` صدا زده می‌شود تا هاور/فوکوس روی دکمه، دانلود را زودتر شروع
// کند؛ پس کلیک کاربر معمولاً منتظر شبکه نمی‌ماند.
const panelModule = () => import('./ChatPanel')
const ChatPanel = lazy(panelModule)
const loadPanel = () => {
  void panelModule()
}

/**
 * دستیار سایت در همهٔ مسیرها (در `Layout` نصب می‌شود).
 *
 * تقسیم عمدی است: دکمه سبک و در چانک اولیه می‌ماند تا FCP/LCP صفحه به چت
 * گره نخورد، و پنل تنبل است. در دسکتاپ دکمهٔ شناور پایین صفحه و در موبایل
 * دکمهٔ هدر کنار آیکون نوتیفیکیشن همان وضعیت `isChatOpen` را کنترل می‌کنند.
 * بعد از اولین باز شدن، پنل در DOM می‌ماند و فقط با `hidden` پنهان می‌شود
 * تا پیام‌ها با بستن/باز کردن از دست نروند.
 */
export default function ChatWidget() {
  const open = useUiStore((state) => state.isChatOpen)
  const openChat = useUiStore((state) => state.openChat)
  const closeChat = useUiStore((state) => state.closeChat)
  // تا اولین باز شدن، پنل اصلاً mount نمی‌شود (و چانکش دانلود نمی‌شود).
  const [mounted, setMounted] = useState(false)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const copy = CHAT_COPY.fa

  // اگر چت از دکمهٔ هدر موبایل باز شود هم پنل تنبل mount و لود می‌شود.
  useEffect(() => {
    if (open) setMounted(true)
  }, [open])

  // پاک‌سازی هنگام unmount تا در تست‌های مستقل وضعیت باز نماند.
  useEffect(() => () => closeChat(), [closeChat])

  // پنل بسته‌شده پنهان می‌شود و فوکوس، که داخل پنل بود، به body می‌رود؛
  // پس بعد از بسته شدن (Escape یا ×) فوکوس را به دکمهٔ شناور (اگر نمایش داده شود) برمی‌گردانیم.
  useEffect(() => {
    if (mounted && !open) launcherRef.current?.focus()
  }, [open, mounted])

  const openPanel = () => {
    setMounted(true)
    openChat()
  }

  return (
    // دستیار فارسی است حتی وقتی سند (صفحهٔ /sv خبر) sv/ltr می‌شود.
    <div className="chat" lang="fa" dir="rtl">
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          className="chat__launcher"
          aria-label={copy.open}
          onPointerEnter={loadPanel}
          onFocus={loadPanel}
          onClick={openPanel}
        >
          <span className="chat__launcher-ring" aria-hidden="true" />
          <RobotAvatar size={58} className="chat__launcher-robot" />
          <span className="chat__launcher-label" aria-hidden="true">
            {copy.agent}
          </span>
        </button>
      )}

      {mounted && (
        <Suspense fallback={null}>
          <ChatPanel open={open} onClose={closeChat} />
        </Suspense>
      )}
    </div>
  )
}
