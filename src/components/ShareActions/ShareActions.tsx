import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Check, Copy, Send, Share2 } from 'lucide-react'
import { env } from '@/config/env'
import './ShareActions.css'

export interface ShareActionsProps {
  /** عنوان محتوا برای متن اشتراک‌گذاری. */
  title: string
  /** مسیر نسبی اختیاری (مثلاً /news/slug)؛ اگر نباشد از نشانی فعلی مرورگر خوانده می‌شود. */
  path?: string
  className?: string
}

function resolveShareUrl(path?: string, clientOrigin?: string): string {
  const origin = clientOrigin || env.apiOrigin || 'https://hamvatan.se'
  if (path) {
    const clean = path.startsWith('/') ? path : `/${path}`
    return `${origin}${clean}`
  }
  return origin
}

const subscribeNoop = () => () => {}

/**
 * اشتراک‌گذاری سریع محتوا:
 * - در موبایل/مرورگرهای پشتیبانی‌کننده دکمهٔ Share بومی سیستم‌عامل را هم نشان می‌دهد.
 * - همیشه لینک مستقیم تلگرام، واتساپ و کپی نشانی را بدون هیچ اسکریپت ردیاب بیرونی فراهم می‌کند.
 */
export default function ShareActions({ title, path, className }: ShareActionsProps) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  )

  const url = isClient
    ? path
      ? resolveShareUrl(path, window.location?.origin)
      : window.location?.href || resolveShareUrl(path)
    : resolveShareUrl(path)
  const canNativeShare =
    isClient && typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
      } else {
        const input = document.createElement('textarea')
        input.value = url
        input.setAttribute('readonly', '')
        input.style.position = 'fixed'
        input.style.opacity = '0'
        document.body.appendChild(input)
        input.select()
        document.execCommand('copy')
        document.body.removeChild(input)
      }
      setCopied(true)
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => setCopied(false), 2400)
    } catch {
      setCopied(false)
    }
  }

  const handleNativeShare = async () => {
    if (!canNativeShare) return
    try {
      await navigator.share({ title, url })
    } catch {
      // لغو دیالوگ توسط کاربر خطا محسوب نمی‌شود.
    }
  }

  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`

  return (
    <div
      className={['share-actions', className].filter(Boolean).join(' ')}
      role="group"
      aria-label="اشتراک‌گذاری این صفحه"
    >
      <span className="share-actions__label">اشتراک‌گذاری</span>
      <div className="share-actions__row">
        {canNativeShare && (
          <button
            type="button"
            className="btn btn--ghost btn--sm share-actions__btn"
            onClick={() => void handleNativeShare()}
          >
            <Share2 size={15} aria-hidden="true" />
            <span>ارسال</span>
          </button>
        )}

        <button
          type="button"
          className="btn btn--ghost btn--sm share-actions__btn"
          onClick={() => void handleCopy()}
        >
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          <span>{copied ? 'کپی شد' : 'کپی لینک'}</span>
        </button>

        <a
          className="btn btn--ghost btn--sm share-actions__btn"
          href={telegramHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="اشتراک‌گذاری در تلگرام"
        >
          <Send size={15} aria-hidden="true" />
          <span>تلگرام</span>
        </a>

        <a
          className="btn btn--ghost btn--sm share-actions__btn"
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="اشتراک‌گذاری در واتساپ"
        >
          <span>واتساپ</span>
        </a>
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? 'لینک صفحه در حافظه کپی شد.' : ''}
      </span>
    </div>
  )
}
