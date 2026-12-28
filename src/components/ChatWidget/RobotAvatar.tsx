/**
 * چهرهٔ دستیار سایت: پرترهٔ واقعی و بافتنیِ سه‌بعدی از همان شخصیت اصلی
 * بخش hero (`public/chat-mascot.webp`) با تنفس نرم و حالت فکر کردن.
 * تزئینی است (`aria-hidden`) و با `prefers-reduced-motion` انیمیشن‌ها خاموش می‌شوند.
 */
import './RobotAvatar.css'

interface RobotAvatarProps {
  size?: number
  /** حالت «در حال فکر کردن»: تکان کنجکاوانهٔ ملایم و درخشش آرام حاشیه. */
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
      <img
        className="robot__img"
        src="/chat-mascot.webp"
        alt=""
        width={size}
        height={size}
        loading="eager"
        decoding="async"
        draggable={false}
      />
    </span>
  )
}
