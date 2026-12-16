import { useId } from 'react'
import { env } from '@/config/env'
import './BrandLogo.css'

/** نام نمایشی لوگو بدون پسوند دامنه («Hamvatan» به‌جای «Hamvatan.se»). */
export const BRAND_WORDMARK = env.appName.replace(/\.se$/i, '')

/** نشانهٔ هم‌وطن (ستون‌های آبی و نقطهٔ طلایی)؛ همان آیکون هدر سایت. */
export function BrandMark({ size = 38, className }: { size?: number; className?: string }) {
  // شناسهٔ یکتا تا چند لوگو در یک صفحه گرادیان‌های هم را جابه‌جا نکنند.
  const id = useId()
  const navy = `brandNavy-${id}`
  const gold = `brandGold-${id}`
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <linearGradient id={navy} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#194c7a" />
          <stop offset="100%" stopColor="#0c253e" />
        </linearGradient>
        <linearGradient id={gold} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8ce56" />
          <stop offset="100%" stopColor="#dd9919" />
        </linearGradient>
      </defs>
      <rect x="16" y="18" width="13" height="64" rx="6.5" fill={`url(#${navy})`} />
      <rect x="71" y="18" width="13" height="64" rx="6.5" fill={`url(#${navy})`} />
      <rect x="26" y="44" width="48" height="12" rx="6" fill={`url(#${navy})`} />
      <circle cx="50" cy="50" r="17" fill={`url(#${navy})`} />
      <circle cx="50" cy="50" r="7.5" fill="#ffffff" />
      <circle cx="50" cy="20" r="7.5" fill={`url(#${gold})`} />
    </svg>
  )
}

/** لوگوی کامل (نشانه + نام سایت + شعار)، وسط‌چین؛ برای صفحه‌های ورود و ثبت‌نام. */
export default function BrandLogo() {
  return (
    <div className="brand-logo">
      <BrandMark size={52} className="brand-logo__mark" />
      <span className="brand-logo__name">{BRAND_WORDMARK}</span>
      <span className="brand-logo__tagline">اخبار سوئد به فارسی</span>
    </div>
  )
}

/** سربرگ مشترک صفحه‌های ورود، ثبت‌نام و بازیابی رمز: فقط لوگو، وسط بالای فرم. */
export function AuthBrand() {
  return (
    <div className="auth-brand">
      <BrandLogo />
    </div>
  )
}
