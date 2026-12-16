/**
 * چهرهٔ دستیار سایت: همان شخصیت بافتنیِ آبی/زرد بخش hero، این بار به سبک
 * تصویرسازی تخت (flat) و به‌صورت یک SVG محلی و سبک. دست‌ها پایین‌اند و هر
 * چند ثانیه یک دست بالا می‌آید و دست تکان می‌دهد («من این‌جام»).
 * انیمیشن‌ها فقط تزئینی‌اند (`aria-hidden`) و با `prefers-reduced-motion` خاموش می‌شوند.
 */
import { useId } from 'react'
import './RobotAvatar.css'

interface RobotAvatarProps {
  size?: number
  /** حالت «در حال فکر کردن»: نگاه به بالا می‌رود و ابروها بالا می‌روند. */
  thinking?: boolean
  className?: string
}

export default function RobotAvatar({ size = 34, thinking = false, className = '' }: RobotAvatarProps) {
  const uid = useId().replace(/:/g, '')
  const clip = `robot-clip-${uid}`
  const body = `robot-body-${uid}`

  return (
    <span
      className={`robot${thinking ? ' robot--thinking' : ''}${className ? ` ${className}` : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="5 3 38 38" role="presentation" focusable="false">
        <defs>
          <clipPath id={clip}>
            <circle cx="24" cy="22" r="19" />
          </clipPath>
          <radialGradient id={body} cx="38%" cy="22%" r="85%">
            <stop offset="0" stopColor="#6aa7dc" />
            <stop offset="0.55" stopColor="#3f86c6" />
            <stop offset="1" stopColor="#2a659e" />
          </radialGradient>
        </defs>

        <g clipPath={`url(#${clip})`}>
          <g className="robot__body">
            <path
              fill={`url(#${body})`}
              d="M24 6.5c5.2 0 7.6 4 8.6 8.3 1.4 6 11.9 11 11.9 23.7 0 12-41 12-41 0 0-12.7 10.5-17.7 11.9-23.7C16.4 10.5 18.8 6.5 24 6.5Z"
            />

            <g className="robot__brows">
              <path d="M17.6 10.6q1.6-1.7 3.4-.9" />
              <path d="M26.6 9.7q1.8-.8 3.4.9" />
            </g>

            <g className="robot__eyes">
              <circle className="robot__eye" cx="20.3" cy="14.2" r="3" />
              <circle className="robot__eye" cx="27.4" cy="14.2" r="3" />
              <g className="robot__pupils">
                <circle cx="21.1" cy="14.4" r="1.65" />
                <circle cx="28.2" cy="14.4" r="1.65" />
              </g>
            </g>

            <path className="robot__smile" d="M21.5 19.3q2.35 1.9 4.7 0" />

            <ellipse className="robot__belly" cx="24" cy="33" rx="8.5" ry="7.5" />

            <g className="robot__arm-pivot" transform="translate(13.8 24.2)">
              <g className="robot__arm robot__arm--rest">
                <rect fill={`url(#${body})`} x="-2.4" y="-1" width="4.8" height="10.5" rx="2.4" />
                <circle fill={`url(#${body})`} cx="0" cy="9.6" r="3" />
              </g>
            </g>
            <g className="robot__arm-pivot" transform="translate(33.6 24.2)">
              <g className="robot__arm robot__arm--wave">
                <rect fill={`url(#${body})`} x="-2.4" y="-1" width="4.8" height="10.5" rx="2.4" />
                <circle fill={`url(#${body})`} cx="0" cy="9.6" r="3" />
              </g>
            </g>
          </g>
        </g>
      </svg>
    </span>
  )
}
