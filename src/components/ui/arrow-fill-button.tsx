import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import './arrow-fill-button.css'

const ANIMATION_DURATION_MS = 450

interface ArrowFillButtonProps {
  to: string
  children: ReactNode
  /** blue: زمینهٔ آبی تیره و دایرهٔ زرد (پیش‌فرض). light: زمینهٔ آبی روشن. */
  tone?: 'blue' | 'light'
  className?: string
}

/**
 * لینک دکمه‌ای با دایرهٔ فلش در انتها؛ در هاور (یا لمس در موبایل) دایره بزرگ
 * می‌شود و کل دکمه را پر می‌کند. نسخهٔ CSS خالص و راست‌به‌چپ از ArrowFillButton.
 */
export function ArrowFillButton({ to, children, tone = 'blue', className }: ArrowFillButtonProps) {
  const [pressed, setPressed] = useState(false)
  const releaseRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (releaseRef.current) window.clearTimeout(releaseRef.current)
  }, [])

  // در لمس، حالت پر را تا پایان انیمیشن نگه می‌داریم تا کاربر آن را ببیند.
  const onPointerDown = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType === 'mouse') return
    if (releaseRef.current) window.clearTimeout(releaseRef.current)
    setPressed(true)
  }
  const release = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType === 'mouse') return
    releaseRef.current = window.setTimeout(() => setPressed(false), ANIMATION_DURATION_MS)
  }

  return (
    <Link
      to={to}
      className={['afb', `afb--${tone}`, className].filter(Boolean).join(' ')}
      data-pressed={pressed ? 'true' : 'false'}
      onPointerDown={onPointerDown}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <span className="afb__label">{children}</span>
      <span className="afb__fill" aria-hidden="true" />
      <span className="afb__label afb__label--fill" aria-hidden="true">
        {children}
      </span>
      <span className="afb__circle" aria-hidden="true">
        <ArrowLeft size={16} strokeWidth={2.4} />
      </span>
    </Link>
  )
}
