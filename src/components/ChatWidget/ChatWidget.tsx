import { lazy, Suspense, useEffect, useRef, useState } from 'react'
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
 * دکمهٔ شناور دستیار سایت در همهٔ مسیرها (در `Layout` نصب می‌شود).
 *
 * تقسیم عمدی است: دکمه سبک و در چانک اولیه می‌ماند تا FCP/LCP صفحه به چت
 * گره نخورد، و پنل تنبل است. بعد از اولین باز شدن، پنل در DOM می‌ماند و فقط
 * با `hidden` پنهان می‌شود تا پیام‌ها با بستن/باز کردن از دست نروند.
 */
export default function ChatWidget() {
  const [open, setOpen] = useState(false)
  // تا اولین باز شدن، پنل اصلاً mount نمی‌شود (و چانکش دانلود نمی‌شود).
  const [mounted, setMounted] = useState(false)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const copy = CHAT_COPY.fa

  // پنل بسته‌شده پنهان می‌شود و فوکوس، که داخل پنل بود، به body می‌رود؛
  // پس بعد از بسته شدن (Escape یا ×) فوکوس را به دکمهٔ شناور برمی‌گردانیم.
  useEffect(() => {
    if (mounted && !open) launcherRef.current?.focus()
  }, [open, mounted])

  const openPanel = () => {
    setMounted(true)
    setOpen(true)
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
          <span className="chat__launcher-dot" aria-hidden="true" />
          <span className="chat__launcher-label" aria-hidden="true">
            {copy.agent}
          </span>
        </button>
      )}

      {mounted && (
        <Suspense fallback={null}>
          <ChatPanel open={open} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </div>
  )
}
