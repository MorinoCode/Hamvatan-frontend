import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ForegroundNotice } from '@/lib/pushClient'

export default function NativePushBridge() {
  const navigate = useNavigate()
  const [foregroundNotice, setForegroundNotice] = useState<ForegroundNotice | null>(null)

  useEffect(() => {
    let disposed = false
    let cleanup = () => {}
    void import('@/lib/pushClient').then(({ setupNativePushListeners }) =>
      setupNativePushListeners(
        (path) => navigate(path),
        (notice) => setForegroundNotice(notice),
      ).then((fn) => {
        if (disposed) fn()
        else cleanup = fn
      }),
    )
    return () => {
      disposed = true
      cleanup()
    }
  }, [navigate])

  if (!foregroundNotice) return null
  return (
    <div className="push-foreground-banner" role="status">
      <button
        type="button"
        className="push-foreground-banner__body"
        onClick={() => {
          const target = foregroundNotice.url
          setForegroundNotice(null)
          navigate(target)
        }}
      >
        <strong>{foregroundNotice.title}</strong>
        {foregroundNotice.body && <span>{foregroundNotice.body}</span>}
      </button>
      <button
        type="button"
        className="push-foreground-banner__close"
        aria-label="بستن اعلان"
        onClick={() => setForegroundNotice(null)}
      >
        ×
      </button>
    </div>
  )
}
