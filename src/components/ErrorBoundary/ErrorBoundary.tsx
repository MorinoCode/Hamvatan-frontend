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
  retryCount: number
}

function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : ''
  return /ChunkLoadError|Loading chunk .* failed|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    message,
  )
}

// خطای رندر در هر بخش، کل سایت را سفید نمی‌کند.
// خطا در تولید گزارش می‌شود و امکان تلاش دوباره بدون حلقهٔ ریلود وجود دارد.
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null, errorInfo: null, retryCount: 0 }

  static getDerivedStateFromError(error: unknown): Partial<ErrorBoundaryState> {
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
      if (typeof window !== 'undefined' && (window as { reportError?: (err: unknown, detail?: ErrorInfo) => void }).reportError) {
        ;(window as { reportError?: (err: unknown, detail?: ErrorInfo) => void }).reportError?.(error, info)
      }
    }
  }

  handleRetry = () => {
    const caughtError = this.state.error
    const previousRetries = this.state.retryCount
    this.props.onReset?.()

    // فقط برای خطای بارگذاری چانک (و حداکثر یک‌بار) کش را با _cb تازه می‌کنیم
    // تا خطای رندر معمولی یا خطای پایدار سرور وارد حلقهٔ ریلود بی‌پایان نشود.
    if (
      isChunkLoadError(caughtError) &&
      previousRetries === 0 &&
      typeof window !== 'undefined' &&
      window.location
    ) {
      const url = new URL(window.location.href)
      if (!url.searchParams.has('_cb')) {
        url.searchParams.set('_cb', Date.now().toString())
        window.location.replace(url.toString())
        return
      }
    }

    this.setState((prev) => ({
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: prev.retryCount + 1,
    }))
  }

  handleHardReload = () => {
    if (typeof window !== 'undefined' && window.location) {
      window.location.reload()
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
        <div className="error-boundary__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={this.handleRetry}
            aria-label="تلاش دوباره برای بارگذاری بخش"
          >
            تلاش دوباره
          </button>
          {this.state.retryCount >= 1 && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={this.handleHardReload}
              aria-label="بارگذاری مجدد صفحه"
            >
              بارگذاری مجدد صفحه
            </button>
          )}
        </div>
      </div>
    )
  }
}