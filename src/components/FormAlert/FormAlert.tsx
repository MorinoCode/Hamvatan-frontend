import type { ReactNode } from 'react'
import './FormAlert.css'

type AlertTone = 'error' | 'success' | 'info'

interface FormAlertProps {
  tone?: AlertTone
  children?: ReactNode
}

/**
 * پیام سطح فرم (خطای سرور یا موفقیت) — یک کامپوننت مشترک برای همه فرم‌ها.
 * role="alert" باعث می‌شود صفحه‌خوان‌ها پیام را فوراً بخوانند.
 */
export default function FormAlert({ tone = 'error', children }: FormAlertProps) {
  if (!children) return null

  return (
    <div
      className={`form-alert form-alert--${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
      {children}
    </div>
  )
}
