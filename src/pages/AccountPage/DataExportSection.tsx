import { useState } from 'react'
import FormAlert from '@/components/FormAlert/FormAlert'
import { exportAccountData } from '@/services/authService'

/**
 * دانلود فایل JSON داده‌های شخصی کاربر مطابق مادهٔ ۲۰ GDPR (سوئد / اتحادیهٔ اروپا).
 */
export default function DataExportSection() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const handleExport = async () => {
    setBusy(true)
    setError('')
    setDone(false)
    let objectUrl: string | null = null
    try {
      const data = await exportAccountData()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = 'hamvatan-data.json'
      document.body.appendChild(link)
      link.click()
      link.remove()
      setDone(true)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'دریافت فایل داده‌ها ممکن نشد.')
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      setBusy(false)
    }
  }

  return (
    <div className="account-section">
      <h2 className="account-section__title">دانلود داده‌های شخصی (GDPR)</h2>
      <p className="account-section__desc">
        نسخه‌ای از اطلاعات حساب، آگهی‌های ثبت‌شده و تنظیمات اعلان خود را در قالب فایل JSON دریافت کنید.
      </p>
      <FormAlert>{error}</FormAlert>
      {done && (
        <p className="muted" role="status">
          فایل داده‌های حساب شما آماده و دانلود شد.
        </p>
      )}
      <button
        type="button"
        className="btn btn--ghost btn--block"
        disabled={busy}
        onClick={() => void handleExport()}
      >
        {busy ? 'در حال آماده‌سازی فایل…' : 'دانلود داده‌های من (JSON)'}
      </button>
    </div>
  )
}
