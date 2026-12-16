import { forwardRef, type ReactNode, type Ref } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import './interactive-hover-button.css'

interface InteractiveHoverButtonProps {
  /** متنی که هنگام هاور همراه فلش نشان داده می‌شود */
  text?: string
  /** محتوای حالت عادی؛ اگر نباشد همان text نشان داده می‌شود */
  children?: ReactNode
  /** اگر باشد، به‌جای دکمه یک لینک داخلی ساخته می‌شود */
  to?: string
  className?: string
  type?: 'button' | 'submit' | 'reset'
  onClick?: () => void
}

/**
 * دکمهٔ تعاملی: در هاور یک دایرهٔ رنگی کل دکمه را پر می‌کند، محتوای عادی کنار
 * می‌رود و متن همراه فلش جایش می‌نشیند. جهت حرکت و فلش برای راست‌به‌چپ است.
 * رنگ پرشدن با متغیر CSS `--ihb-fill` و رنگ متن روی آن با `--ihb-on-fill`
 * تنظیم می‌شود.
 */
const InteractiveHoverButton = forwardRef<HTMLElement, InteractiveHoverButtonProps>(
  ({ text = 'بیشتر', children, to, className, type = 'button', onClick }, ref) => {
    const classes = ['ihb', className].filter(Boolean).join(' ')
    const inner = (
      <>
        <span className="ihb__rest">{children ?? text}</span>
        <span className="ihb__hover" aria-hidden="true">
          <span>{text}</span>
          <ArrowLeft size={18} strokeWidth={2.2} />
        </span>
        <span className="ihb__blob" aria-hidden="true" />
      </>
    )

    if (to) {
      return (
        <Link ref={ref as Ref<HTMLAnchorElement>} to={to} className={classes} onClick={onClick}>
          {inner}
        </Link>
      )
    }
    return (
      <button ref={ref as Ref<HTMLButtonElement>} type={type} className={classes} onClick={onClick}>
        {inner}
      </button>
    )
  },
)

InteractiveHoverButton.displayName = 'InteractiveHoverButton'

export { InteractiveHoverButton }
