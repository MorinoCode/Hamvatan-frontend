/**
 * چهرهٔ ربات دستیار سایت؛ یک SVG محلی و بدون تصویر/فونت بیرونی.
 * همهٔ نمونه‌ها یک هویت بصری مشترک دارند: سر روشن، صفحهٔ تیره و چشم‌های فیروزه‌ای.
 * انیمیشن‌ها فقط تزئینی‌اند (`aria-hidden`) و با `prefers-reduced-motion` خاموش می‌شوند.
 */
import './RobotAvatar.css'

interface RobotAvatarProps {
  size?: number
  /** حالت «در حال فکر کردن»: چشم‌ها ریز و آنتن تندتر پلک می‌زند. */
  thinking?: boolean
  className?: string
}

export default function RobotAvatar({ size = 34, thinking = false, className = '' }: RobotAvatarProps) {
  return (
    <span
      className={`robot${thinking ? ' robot--thinking' : ''}${className ? ` ${className}` : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" role="presentation" focusable="false">
        <line className="robot__stem" x1="24" y1="4" x2="24" y2="11" />
        <circle className="robot__bulb" cx="24" cy="4.2" r="2.5" />

        <rect className="robot__ear" x="4" y="21" width="3.4" height="8.5" rx="1.7" />
        <rect className="robot__ear" x="40.6" y="21" width="3.4" height="8.5" rx="1.7" />

        <rect className="robot__head" x="7.5" y="10" width="33" height="27.5" rx="9" />
        <rect className="robot__face" x="12" y="15.5" width="24" height="16" rx="6" />

        <g className="robot__eyes">
          <circle className="robot__eye" cx="19" cy="23.5" r="2.15" />
          <circle className="robot__eye" cx="29" cy="23.5" r="2.15" />
        </g>

        <rect className="robot__mouth" x="21.4" y="28.4" width="5.2" height="1.5" rx="0.75" />
      </svg>
      <span className="robot__glow" />
    </span>
  )
}
