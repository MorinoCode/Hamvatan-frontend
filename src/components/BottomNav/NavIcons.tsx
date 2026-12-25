import { useId } from 'react'

export interface NavIconProps {
  size?: number
  active?: boolean
}

/**
 * پنج آیکون اختصاصی سه‌بعدی‌گونه (multi-layer vector) با پالت آبی/طلایی برند
 * برای نوار پایین موبایل. از `useId` استفاده می‌شود تا شناسهٔ گرادیان‌ها
 * بین نمونه‌های مختلف صفحه تداخل نکند.
 */

export function HomeNavIcon({ size = 28 }: NavIconProps) {
  const id = useId().replace(/:/g, '')
  const roof = `hn-roof-${id}`
  const wall = `hn-wall-${id}`
  const door = `hn-door-${id}`
  const shine = `hn-shine-${id}`

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={roof} x1="4" y1="5" x2="28" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3f86c6" />
          <stop offset="0.55" stopColor="#1c4f82" />
          <stop offset="1" stopColor="#0e2e4d" />
        </linearGradient>
        <linearGradient id={wall} x1="8" y1="12" x2="24" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f4f8fc" />
          <stop offset="1" stopColor="#d2e2f2" />
        </linearGradient>
        <linearGradient id={door} x1="13" y1="17" x2="19" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fbe083" />
          <stop offset="0.55" stopColor="#e2b23c" />
          <stop offset="1" stopColor="#c48f1f" />
        </linearGradient>
        <linearGradient id={shine} x1="16" y1="5" x2="16" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* سایهٔ نرم پایه */}
      <ellipse cx="16" cy="28.2" rx="10" ry="1.8" fill="#0c2a45" opacity="0.14" />

      {/* بدنهٔ خانه */}
      <path
        d="M7 14.5L16 7.5L25 14.5V25C25 26.66 23.66 28 22 28H10C8.34 28 7 26.66 7 25V14.5Z"
        fill={`url(#${wall})`}
        stroke="#b9cfe4"
        strokeWidth="0.9"
      />

      {/* درِ طلایی قوسی */}
      <path d="M12.7 28V21.3C12.7 19.48 14.18 18 16 18C17.82 18 19.3 19.48 19.3 21.3V28H12.7Z" fill={`url(#${door})`} />
      <circle cx="17.8" cy="23.2" r="0.85" fill="#7c5709" />

      {/* پنجرهٔ کوچک بالای در */}
      <circle cx="16" cy="14" r="2.1" fill="#3f80b0" stroke="#ffffff" strokeWidth="0.8" />
      <circle cx="15.3" cy="13.3" r="0.65" fill="#eaf4fc" />

      {/* دودکش کوچک */}
      <rect x="20.8" y="6.8" width="3.2" height="5.5" rx="1" fill="#17426e" />
      <rect x="20.3" y="6.2" width="4.2" height="1.8" rx="0.8" fill="#e2b23c" />

      {/* سقف برجسته */}
      <path
        d="M3.7 15.1C3.1 15.56 3.05 16.44 3.58 16.96C4.05 17.42 4.79 17.44 5.29 17.01L16 8.6L26.71 17.01C27.21 17.44 27.95 17.42 28.42 16.96C28.95 16.44 28.9 15.56 28.3 15.1L17.48 6.08C16.62 5.36 15.38 5.36 14.52 6.08L3.7 15.1Z"
        fill={`url(#${roof})`}
      />
      <path
        d="M5.2 15.2L15.1 6.95C15.62 6.51 16.38 6.51 16.9 6.95L26.8 15.2"
        stroke={`url(#${shine})`}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function NewsNavIcon({ size = 28 }: NavIconProps) {
  const id = useId().replace(/:/g, '')
  const back = `nn-back-${id}`
  const front = `nn-front-${id}`
  const mast = `nn-mast-${id}`
  const gold = `nn-gold-${id}`

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={back} x1="4" y1="7" x2="22" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2e6da0" />
          <stop offset="1" stopColor="#123a63" />
        </linearGradient>
        <linearGradient id={front} x1="8" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d7e6f5" />
        </linearGradient>
        <linearGradient id={mast} x1="10" y1="7" x2="25" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3f86c6" />
          <stop offset="1" stopColor="#123a63" />
        </linearGradient>
        <linearGradient id={gold} x1="11" y1="14" x2="18" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fbe083" />
          <stop offset="0.6" stopColor="#e2b23c" />
          <stop offset="1" stopColor="#c48f1f" />
        </linearGradient>
      </defs>

      <ellipse cx="16" cy="28.3" rx="10.5" ry="1.7" fill="#0c2a45" opacity="0.14" />

      {/* صفحهٔ تاخوردهٔ پشتی */}
      <path d="M4.5 11.5C4.5 10.12 5.62 9 7 9H10V26.5H7.2C5.71 26.5 4.5 25.29 4.5 23.8V11.5Z" fill={`url(#${back})`} />
      <rect x="6.4" y="13" width="2" height="9" rx="1" fill="#f8ce56" opacity="0.8" />

      {/* صفحهٔ اصلی روزنامه */}
      <rect
        x="8"
        y="4.8"
        width="19.5"
        height="21.9"
        rx="3.2"
        fill={`url(#${front})`}
        stroke="#b8cee3"
        strokeWidth="0.9"
      />

      {/* نوار تیتر آبی بالای روزنامه */}
      <rect x="10.8" y="7.6" width="13.9" height="4.1" rx="1.3" fill={`url(#${mast})`} />
      <circle cx="12.9" cy="9.65" r="1.05" fill="#f8ce56" />
      <rect x="15" y="9" width="7.7" height="1.3" rx="0.65" fill="#eaf4fc" />

      {/* باکس عکس طلایی خبر */}
      <rect x="10.8" y="13.6" width="7.1" height="6.2" rx="1.6" fill={`url(#${gold})`} />
      <circle cx="13.1" cy="15.8" r="1" fill="#fff8dc" />
      <path d="M11.6 18.8L13.7 16.9L15.1 18.1L16.3 17.1L17.3 18.8H11.6Z" fill="#a87611" opacity="0.65" />

      {/* خطوط متن خبر */}
      <rect x="19.3" y="14" width="5.4" height="1.5" rx="0.75" fill="#1d5185" />
      <rect x="19.3" y="16.7" width="5.4" height="1.4" rx="0.7" fill="#6f8da8" />
      <rect x="19.3" y="19.3" width="4.1" height="1.4" rx="0.7" fill="#8ca6be" />
      <rect x="10.8" y="21.8" width="13.9" height="1.4" rx="0.7" fill="#6f8da8" />
      <rect x="10.8" y="24.2" width="10.2" height="1.3" rx="0.65" fill="#9fb5cb" />
    </svg>
  )
}

export function JobsNavIcon({ size = 28 }: NavIconProps) {
  const id = useId().replace(/:/g, '')
  const body = `jn-body-${id}`
  const flap = `jn-flap-${id}`
  const clasp = `jn-clasp-${id}`

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={body} x1="4" y1="10" x2="28" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2e6ea2" />
          <stop offset="0.65" stopColor="#16426e" />
          <stop offset="1" stopColor="#0c2a45" />
        </linearGradient>
        <linearGradient id={flap} x1="5" y1="9" x2="27" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#589cd3" />
          <stop offset="0.55" stopColor="#2c6da1" />
          <stop offset="1" stopColor="#17446f" />
        </linearGradient>
        <linearGradient id={clasp} x1="13" y1="15" x2="19" y2="21.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fde692" />
          <stop offset="0.55" stopColor="#e2b23c" />
          <stop offset="1" stopColor="#bd891b" />
        </linearGradient>
      </defs>

      <ellipse cx="16" cy="28.1" rx="10.8" ry="1.8" fill="#0c2a45" opacity="0.16" />

      {/* دستهٔ بالای کیف */}
      <path
        d="M11.6 9.8V7.8C11.6 6.25 12.85 5 14.4 5H17.6C19.15 5 20.4 6.25 20.4 7.8V9.8"
        stroke="#16426e"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M12.5 7.4C12.5 6.68 13.08 6.1 13.8 6.1H18.2"
        stroke="#6aa7dc"
        strokeWidth="0.9"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* بدنهٔ اصلی کیف */}
      <rect x="4" y="9.5" width="24" height="17.2" rx="4" fill={`url(#${body})`} />

      {/* بندهای تزئینی کناری */}
      <rect x="8.2" y="10" width="2.1" height="16.2" fill="#0b243c" opacity="0.32" />
      <rect x="21.7" y="10" width="2.1" height="16.2" fill="#0b243c" opacity="0.32" />

      {/* درپوش بالایی با هایلایت */}
      <path
        d="M4 13.2C4 11.16 5.66 9.5 7.7 9.5H24.3C26.34 9.5 28 11.16 28 13.2V15.3C28 16.96 26.79 18.37 25.15 18.61L18.2 19.6C16.74 19.81 15.26 19.81 13.8 19.6L6.85 18.61C5.21 18.37 4 16.96 4 15.3V13.2Z"
        fill={`url(#${flap})`}
      />
      <path
        d="M6.8 11H25.2"
        stroke="#ffffff"
        strokeOpacity="0.32"
        strokeWidth="1.1"
        strokeLinecap="round"
      />

      {/* قفل طلایی برجسته */}
      <rect
        x="12.7"
        y="15.7"
        width="6.6"
        height="5.4"
        rx="1.6"
        fill={`url(#${clasp})`}
        stroke="#fff3c4"
        strokeWidth="0.7"
      />
      <circle cx="16" cy="18.3" r="1.05" fill="#7c5709" />
    </svg>
  )
}

export function ClassifiedsNavIcon({ size = 28 }: NavIconProps) {
  const id = useId().replace(/:/g, '')
  const bag = `cn-bag-${id}`
  const tag = `cn-tag-${id}`
  const tagShine = `cn-shine-${id}`

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={bag} x1="5" y1="10" x2="23" y2="27.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4c92cc" />
          <stop offset="0.6" stopColor="#1e5385" />
          <stop offset="1" stopColor="#0f2f4e" />
        </linearGradient>
        <linearGradient id={tag} x1="15" y1="11" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fde692" />
          <stop offset="0.55" stopColor="#e2b23c" />
          <stop offset="1" stopColor="#be8819" />
        </linearGradient>
        <linearGradient id={tagShine} x1="16" y1="12" x2="24" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <ellipse cx="16" cy="28.3" rx="10.2" ry="1.7" fill="#0c2a45" opacity="0.14" />

      {/* دستهٔ سبد/کیسه خرید */}
      <path
        d="M9.8 11.4V8.9C9.8 6.86 11.46 5.2 13.5 5.2C15.54 5.2 17.2 6.86 17.2 8.9V11.4"
        stroke="#17426e"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* بدنهٔ کیسهٔ خرید آبی */}
      <path
        d="M5.6 11.3C5.76 10.26 6.66 9.5 7.71 9.5H19.29C20.34 9.5 21.24 10.26 21.4 11.3L22.9 23.8C23.13 25.7 21.65 27.4 19.73 27.4H7.27C5.35 27.4 3.87 25.7 4.1 23.8L5.6 11.3Z"
        fill={`url(#${bag})`}
      />
      <path
        d="M7.5 11.8H19.5"
        stroke="#ffffff"
        strokeOpacity="0.3"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <rect x="8.2" y="15.2" width="7" height="1.5" rx="0.75" fill="#9bc7e9" opacity="0.7" />
      <rect x="8.2" y="18.2" width="5" height="1.5" rx="0.75" fill="#9bc7e9" opacity="0.48" />

      {/* برچسب قیمت طلایی برجسته در جلو */}
      <g transform="rotate(-14 21.5 19.5)">
        <path
          d="M16.2 14.3C16.2 13.2 17.1 12.3 18.2 12.3H23.1L27.4 16.6C28.18 17.38 28.18 18.65 27.4 19.43L23.53 23.3C22.75 24.08 21.48 24.08 20.7 23.3L16.2 18.8V14.3Z"
          fill={`url(#${tag})`}
          stroke="#fff6d6"
          strokeWidth="0.9"
        />
        <path
          d="M17.5 13.8H22.2L25.8 17.4"
          stroke={`url(#${tagShine})`}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <circle cx="19.5" cy="15.6" r="1.45" fill="#ffffff" stroke="#b37f15" strokeWidth="0.7" />
      </g>
    </svg>
  )
}

export function BusinessesNavIcon({ size = 28 }: NavIconProps) {
  const id = useId().replace(/:/g, '')
  const wall = `bn-wall-${id}`
  const blueAwn = `bn-ba-${id}`
  const goldAwn = `bn-ga-${id}`
  const door = `bn-door-${id}`

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={wall} x1="6" y1="12" x2="26" y2="27.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d4e4f3" />
        </linearGradient>
        <linearGradient id={blueAwn} x1="6" y1="6" x2="18" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#468bc7" />
          <stop offset="1" stopColor="#123a63" />
        </linearGradient>
        <linearGradient id={goldAwn} x1="12" y1="6" x2="26" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fde692" />
          <stop offset="0.6" stopColor="#e2b23c" />
          <stop offset="1" stopColor="#be8819" />
        </linearGradient>
        <linearGradient id={door} x1="10" y1="18" x2="16" y2="27.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2e6ea2" />
          <stop offset="1" stopColor="#0f2f4e" />
        </linearGradient>
      </defs>

      <ellipse cx="16" cy="28.3" rx="11.2" ry="1.7" fill="#0c2a45" opacity="0.14" />

      {/* بدنهٔ فروشگاه */}
      <rect
        x="6"
        y="12.5"
        width="20"
        height="14.9"
        rx="2.6"
        fill={`url(#${wall})`}
        stroke="#b8cee3"
        strokeWidth="0.9"
      />

      {/* درِ ورودی آبی و ویترین طلایی گرم */}
      <path d="M9.6 27.4V19.6C9.6 18.72 10.32 18 11.2 18H14.5C15.38 18 16.1 18.72 16.1 19.6V27.4H9.6Z" fill={`url(#${door})`} />
      <circle cx="14.7" cy="22.9" r="0.7" fill="#f8ce56" />

      <rect x="18" y="18" width="5.2" height="5.4" rx="1.2" fill={`url(#${goldAwn})`} stroke="#fff7d9" strokeWidth="0.7" />
      <path d="M19.1 19.2L21.8 21.9" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1" strokeLinecap="round" />

      {/* سایبان راه‌راه آبی و طلایی */}
      <path
        d="M5.4 6.8C5.67 5.74 6.62 5 7.72 5H24.28C25.38 5 26.33 5.74 26.6 6.8L28.1 12.6H3.9L5.4 6.8Z"
        fill={`url(#${blueAwn})`}
      />
      <path d="M9.8 5H13.8L12.7 12.6H8.3L9.8 5Z" fill={`url(#${goldAwn})`} />
      <path d="M18.2 5H22.2L23.7 12.6H19.3L18.2 5Z" fill={`url(#${goldAwn})`} />

      {/* لبه‌های هلالی سایبان */}
      <circle cx="6.2" cy="12.6" r="2.4" fill="#184774" />
      <circle cx="11.1" cy="12.6" r="2.4" fill="#d9a52e" />
      <circle cx="16" cy="12.6" r="2.4" fill="#184774" />
      <circle cx="20.9" cy="12.6" r="2.4" fill="#d9a52e" />
      <circle cx="25.8" cy="12.6" r="2.4" fill="#184774" />
      <path d="M6.8 6.4H25.2" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1" strokeLinecap="round" />
    </svg>
  )
}
