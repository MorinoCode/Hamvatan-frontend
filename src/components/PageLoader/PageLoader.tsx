import './PageLoader.css'

interface PageLoaderProps {
  label?: string
}

export default function PageLoader({ label = 'در حال بارگذاری…' }: PageLoaderProps) {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <span className="page-loader__spinner" />
      <span className="page-loader__label">{label}</span>
    </div>
  )
}
