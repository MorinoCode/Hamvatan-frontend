import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import PageLoader from '@/components/PageLoader/PageLoader'
import { ROUTES } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { fetchAdRequestStatus } from '@/services/adRequestsService'
import { isCanceledError } from '@/services/apiClient'
import type { AdRequestStatusResponse } from '@/types'
import './AdRequestStatusPage.css'

const STATUS_LABELS = {
  pending: 'در انتظار بررسی',
  needs_info: 'نیازمند اطلاعات بیشتر',
  approved: 'تأییدشده و منتشرشده',
  rejected: 'ردشده',
}

const REASON_LABELS: Record<string, string> = {
  incomplete: 'اطلاعات ناقص',
  incompatible: 'ناسازگار با جایگاه',
  prohibited: 'محتوای غیرمجاز',
  duplicate: 'تکراری',
  other: 'سایر',
}

export default function AdRequestStatusPage() {
  useDocumentTitle('وضعیت درخواست تبلیغ')
  const { token: urlToken = '' } = useParams()
  const [data, setData] = useState<AdRequestStatusResponse | null>(null)
  const [error, setError] = useState('')

  // توکن پیگیری از URL خوانده می‌شود و در sessionStorage نگه‌داری می‌شود تا
  // بعداً URL تمیز شود (جلوگیری از leakage در تاریخچه/Referer/لاگ‌ها).
  const [token, setToken] = useState(() => {
    if (urlToken) {
      try {
        sessionStorage.setItem('ad_request_token', urlToken)
      } catch {}
      return urlToken
    }
    try {
      return sessionStorage.getItem('ad_request_token') ?? ''
    } catch {
      return ''
    }
  })

  useEffect(() => {
    if (!urlToken) return
    try {
      sessionStorage.setItem('ad_request_token', urlToken)
    } catch {}
    if (typeof window !== 'undefined' && window.history.replaceState) {
      const stripped = window.location.pathname.replace(/\/+$/, '')
      const suffix = `/${urlToken}`
      if (stripped.endsWith(suffix)) {
        const cleanPath = stripped.slice(0, -suffix.length) || '/'
        window.history.replaceState(window.history.state, '', cleanPath)
      }
    }
    setToken(urlToken)
  }, [urlToken])

  // توکن‌های پیگیری حاوی اطلاعات حساس هستند؛ جلوگیری از leakage در Referer
  // و عدم ایندکس‌گذاری توسط موتورهای جست‌وجو.
  usePageHead({
    title: 'وضعیت درخواست تبلیغ',
    description: 'وضعیت درخواست تبلیغ خود را پیگیری کنید.',
    path: null,
    noindex: true,
    referrerPolicy: 'no-referrer',
    type: 'website',
  })

  useEffect(() => {
    if (!token) {
      setError('این درخواست پیدا نشد یا لینک پیگیری معتبر نیست.')
      return
    }
    setError('')
    // با عوض شدن توکن/خروج از صفحه، درخواست قبلی واقعاً قطع می‌شود.
    const controller = new AbortController()
    fetchAdRequestStatus(token, { signal: controller.signal })
      .then((result) => setData(result))
      .catch((error: unknown) => {
        if (!isCanceledError(error)) setError('این درخواست پیدا نشد یا لینک پیگیری معتبر نیست.')
      })
    return () => controller.abort()
  }, [token])

  if (error) {
    return (
      <div className="container page status-page">
        <AdSlot placement={PLACEMENT.STATUS_TOP} showPlaceholder={false} />
        <div className="status-page__body">
          <h1>وضعیت درخواست تبلیغ</h1>
          <p role="alert">{error}</p>
          <Link className="btn btn--primary" to={ROUTES.advertise}>
            ثبت درخواست جدید
          </Link>
        </div>
      </div>
    )
  }

  if (!data) return <PageLoader label="در حال دریافت وضعیت…" />

  return (
    <div className="container page status-page">
      <AdSlot placement={PLACEMENT.STATUS_TOP} showPlaceholder={false} />

      <div className="status-page__body">
        <span className={`status-page__badge status-page__badge--${data.status}`}>
          {STATUS_LABELS[data.status]}
        </span>
        <h1>{data.title || data.advertiserName}</h1>
        <p className="muted">
          {data.placementLabel ? `جایگاه ${data.placementLabel} · ` : ''}
          ثبت {new Date(data.createdAt).toLocaleDateString('fa-IR')}
        </p>

        {data.status === 'needs_info' && (
        <div className="status-page__note">
          <strong>تیم بازبینی به اطلاعات بیشتری نیاز دارد:</strong>
          <p>{data.reviewNote || 'لطفاً با پشتیبانی تماس بگیرید.'}</p>
        </div>
      )}

      {data.status === 'rejected' && (
        <div className="status-page__note status-page__note--danger">
          <strong>دلیل رد درخواست:</strong>
          <p>{REASON_LABELS[data.rejectionReason] || data.rejectionReason || 'سایر'}</p>
          {data.reviewNote && <p>{data.reviewNote}</p>}
        </div>
      )}

      {data.status === 'approved' && (
        <p>
          درخواست شما{data.reviewedAt ? ` در ${new Date(data.reviewedAt).toLocaleDateString('fa-IR')}` : ''} تأیید شد
          و آگهی در جایگاه توافق‌شده نمایش داده می‌شود.
        </p>
      )}

        {data.status === 'pending' && <p>درخواست شما در صف بازبینی است. پس از بررسی، وضعیت همین صفحه به‌روز می‌شود.</p>}

        <div className="status-page__warning" style={{ marginTop: '1rem', padding: '0.75rem', background: 'var(--warning-bg)', borderRadius: 'var(--radius)', border: '1px solid var(--warning-border)' }}>
          <strong>مهم:</strong> این لینک حاوی کد پیگیری است که امکان مدیریت درخواست تبلیغ را می‌دهد.
          لطفاً این لینک را محرمانه نگه دارید و با کسی به اشتراک نگذارید.
        </div>

        <Link className="btn btn--ghost" to={ROUTES.advertise}>ثبت درخواست دیگر</Link>
      </div>
    </div>
  )
}
