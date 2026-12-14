import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import './SectionHeading.css'

interface SectionHeadingProps {
  title: ReactNode
  description?: ReactNode
  linkTo?: string
  linkLabel?: ReactNode
}

export default function SectionHeading({
  title,
  description,
  linkTo,
  linkLabel,
}: SectionHeadingProps) {
  return (
    <div className="section-heading">
      <div>
        <h2 className="section-heading__title">{title}</h2>
        {description && <p className="section-heading__description">{description}</p>}
      </div>

      {linkTo && linkLabel && (
        <Link to={linkTo} className="section-heading__link">
          {linkLabel}
        </Link>
      )}
    </div>
  )
}
