import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import PageLoader from '@/components/PageLoader/PageLoader'
import { PLACEMENT } from '@/constants/adPlacements'
import { ROUTE_PATTERNS } from '@/config/routes'
import { usePageHead } from '@/hooks/usePageHead'
import { fetchSavedAlert, unsubscribeSavedAlert } from '@/services/alertsService'
import { isCanceledError } from '@/services/apiClient'
import type { SavedAlertInfo } from '@/types'
import './AlertManagePage.css'

const KIND_LABELS = {
  job: 'آگهی‌های کاری',
  classified: 'آگهی‌های متفرقه',
}

/**
 * مدیریت هشدار جست‌وجو با توکن داخل ایمیل. هیچ داده‌ای جز فیلترها و وضعیت
 * نمایش داده نمی‌شود؛ ایمیل صاحب هشدار دوباره نشان داده نمی‌شود.
 */
export default function AlertManagePage() {
  // توکن داخل URL است: noindex/nofollow و Referrer-Policy جلوی نشت آن به Referer و ایندکس را می‌گیرد.
  usePageHead({
    title: 'مدیریت هشدار جست‌وجو',
    description: 'مدیریت یا لغو هشدار جست‌وجوی ذخیره‌شده در Hamvatan.se.',
    path: null,
    robots: 'noindex, nofollow',
    referrerPolicy: 'no-referrer',
    type: 'website',
  })
  const { token = '' } = useParams()
  return <AlertManageContent key={token} token={token} />
}

function AlertManageContent({ token }: { token: string }) {
  const [alert, setAlert] = useState<SavedAlertInfo | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [unsubscribed, setUnsubscribed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetchSavedAlert(token, { signal: controller.signal })
      .then((result) => setAlert(result))
      .catch((caught: unknown) => {
        if (!isCanceledError(caught)) setError('این هشدار پیدا نشد یا لینک آن معتبر نیست.')
      })
    return () => controller.abort()
  }, [token])

  async function handleUnsubscribe() {
    setBusy(true)
    try {
      await unsubscribeSavedAlert(token)
      setUnsubscribed(true)
      // دکمهٔ لغو فقط وقتی رندر می‌شود که alert موجود باشد؛ گارد «current خالی»
      // شاخهٔ مرده بود.
      setAlert({ ...alert!, status: 'unsubscribed' })
    } catch {
      setError('لغو هشدار انجام نشد؛ کمی بعد دوباره تلاش کنید.')
    } finally {
      setBusy(false)
    }
  }

  if (error) {
    return (
      <div className="container page alert-manage">
        <AdSlot placement={PLACEMENT.LISTING_STATUS_TOP} />
        <div className="alert-manage__body">
          <h1>مدیریت هشدار</h1>
          <p>{error}</p>
          <p>
            <Link to={ROUTE_PATTERNS.jobs}>بازگشت به فهرست آگهی‌ها</Link>
          </p>
        </div>
      </div>
    )
  }

  if (!alert) return <PageLoader label="در حال دریافت هشدار…" />

  const filter = [
    KIND_LABELS[alert.kind],
    alert.categoryLabel ? `دستهٔ «${alert.categoryLabel}»` : '',
    alert.q ? `عبارت «${alert.q}»` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  const isActive = alert.status === 'active' && !unsubscribed

  return (
    <div className="container page alert-manage">
      <AdSlot placement={PLACEMENT.LISTING_STATUS_TOP} />

      <div className="alert-manage__body">
        <span className={`alert-manage__badge${isActive ? '' : ' is-off'}`}>
          {isActive ? 'فعال' : 'لغو‌شده'}
        </span>
        <h1>هشدار جست‌وجوی شما</h1>
        <p className="muted">{filter}</p>

        {isActive ? (
          <>
            <p>
              وقتی آگهی تازه‌ای با همین فیلترها منتشر شود، حداکثر یک ایمیل دوره‌ای برایتان
              می‌فرستیم.
            </p>
            <button className="btn btn--ghost" type="button" onClick={handleUnsubscribe} disabled={busy}>
              {busy ? 'در حال لغو…' : 'لغو این هشدار'}
            </button>
          </>
        ) : (
          <p>این هشدار غیرفعال است و ایمیلی برای آن فرستاده نمی‌شود.</p>
        )}
      </div>
    </div>
  )
}
