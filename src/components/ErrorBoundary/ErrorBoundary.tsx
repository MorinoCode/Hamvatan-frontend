import { Component, type ErrorInfo, type ReactNode } from 'react'
import './ErrorBoundary.css'

interface ErrorBoundaryProps {
  children?: ReactNode
  onReset?: () => void
}

interface ErrorBoundaryState {
  hasError: boolean
  error: unknown
  errorInfo: ErrorInfo | null
}

// خطای رندر در هر بخش، کل سایت را سفید نمی‌کند.
// خطا در تولید گزارش می‌شود و امکان تلاش دوباره با پاک‌سازی کش وجود دارد.
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null, errorInfo: null }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { hasError: true, error, errorInfo: null }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    this.setState({ error: error, errorInfo: info })

    // گزارش خطا در تولید (به‌جای صرفاً توسعه)
    if (import.meta.env.DEV) {
      console.error('خطای رندر:', error, info)
    } else {
      // گزارش خطا به سرویس مانیتورینگ در محیط تولید
      // فعلاً لاگ کنسول است تا سایت سفید نشود؛ در آینده می‌توان به Sentry یا سرویس مشابه وصل کرد.
      console.error('خطای رندر (تولید):', error, info.componentStack)

      // اگر گزارش‌دهنده خطا تعریف شده باشد، استفاده می‌کنیم
      if (typeof window !== 'undefined' && (window as any).reportError) {
        ;(window as any).reportError(error, info)
      }
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null })
    // پاک‌سازی کش چانک برای بارگذاری مجدد ماژول با نسخه تازه
    if (typeof window !== 'undefined' && window.location) {
      const url = new URL(window.location.href)
      url.searchParams.set('_cb', Date.now().toString())
      window.location.href = url.toString()
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="error-boundary" role="alert" aria-live="assertive">
        <h2 className="error-boundary__title">مشکلی پیش آمد</h2>
        <p className="error-boundary__text">
          این بخش به‌درستی بارگذاری نشد. لطفاً دوباره تلاش کنید.
        </p>
        <button
          type="button"
          className="btn btn--primary"
          onClick={this.handleRetry}
          aria-label="تلاش دوباره برای بارگذاری بخش"
        >
          تلاش دوباره
        </button>
      </div>
    )
  }
}