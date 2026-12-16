import { useId } from 'react'
import './StepsCard.css'

export interface StepsCardStep {
  title: string
  text: string
}

interface StepsCardProps {
  title: string
  steps: StepsCardStep[]
  className?: string
}

/**
 * کارت مراحل شماره‌دار (مثلاً «بعد از ثبت چه می‌شود؟») برای ستون کناری فرم‌ها.
 * مرحلهٔ آخر با رنگ طلایی مشخص می‌شود.
 */
export default function StepsCard({ title, steps, className }: StepsCardProps) {
  const titleId = useId()
  return (
    <section className={['steps-card', className].filter(Boolean).join(' ')} aria-labelledby={titleId}>
      <h2 className="steps-card__title" id={titleId}>
        {title}
      </h2>
      <ol className="steps-card__list">
        {steps.map((step) => (
          <li key={step.title}>
            <strong>{step.title}</strong>
            <span>{step.text}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
