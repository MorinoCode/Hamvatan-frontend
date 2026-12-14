import './EmptyState.css'

interface EmptyStateProps {
  title?: string
  description?: string
}

export default function EmptyState({
  title = 'فعلاً چیزی اینجا نیست',
  description = 'به‌زودی محتوای این بخش اضافه می‌شود.',
}: EmptyStateProps) {
  return (
    <div className="empty-state">
      <h3 className="empty-state__title">{title}</h3>
      <p className="empty-state__description">{description}</p>
    </div>
  )
}
