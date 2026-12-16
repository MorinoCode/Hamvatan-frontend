import type { ReactNode } from 'react'
import './FormSection.css'

interface FormSectionProps {
  title: string
  /** یک خط توضیح کوتاه زیر تیتر بخش */
  description?: string
  icon?: ReactNode
  children: ReactNode
  className?: string
}

/**
 * بخش کارت‌مانند فرم‌های بلند (ثبت آگهی و…): آیکون و تیتر بالا، فیلدها زیرش.
 * فیلدها با `.form-grid` دوستونه می‌شوند و در موبایل تک‌ستون.
 */
export default function FormSection({ title, description, icon, children, className }: FormSectionProps) {
  return (
    <section className={['form-section-card', className].filter(Boolean).join(' ')}>
      <header className="form-section-card__head">
        {icon && (
          <span className="form-section-card__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <div className="form-section-card__titles">
          <h2 className="form-section-card__title">{title}</h2>
          {description && <p className="form-section-card__desc">{description}</p>}
        </div>
      </header>
      <div className="form-section-card__body">{children}</div>
    </section>
  )
}
