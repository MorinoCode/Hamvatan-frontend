import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import FormAlert from '@/components/FormAlert/FormAlert'
import PageLoader from '@/components/PageLoader/PageLoader'
import { PLACEMENT } from '@/constants/adPlacements'
import {
  CITIES,
  CLASSIFIED_CATEGORIES,
  JOB_CATEGORIES,
  JOB_TYPES,
} from '@/constants/categories'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import {
  parseMoney,
  type ListingEmploymentType,
  type ListingPriceType,
} from '@/lib/listingForm'
import {
  closeListing,
  fetchListingStatus,
  renewListing,
  rotateListingToken,
  updateListing,
} from '@/services/listingsService'
import { ApiError, isCanceledError } from '@/services/apiClient'
import type {
  FieldErrors,
  ListingKind,
  ListingStatus,
  ListingStatusContent,
  ListingStatusResponse,
} from '@/types'
import './ListingStatusPage.css'

const STATUS_LABELS: Record<ListingStatus, string> = {
  draft: 'پیش‌نویس',
  pending_review: 'در انتظار بررسی',
  active: 'منتشرشده',
  paused: 'متوقف‌شده',
  expired: 'منقضی‌شده',
  rejected: 'ردشده',
}

const KIND_LABELS: Record<ListingKind, string> = {
  classified: 'آگهی متفرقه',
  job: 'آگهی کاری',
}

function isKind(value: string): value is ListingKind {
  return value === 'classified' || value === 'job'
}

// فرم همیشه رشته نگه می‌دارد (ورودی HTML) و هنگام ارسال به عدد تبدیل می‌شود.
interface Draft {
  title: string
  description: string
  categorySlug: string
  citySlug: string
  employmentType: string
  companyName: string
  applyUrl: string
  salaryMin: string
  salaryMax: string
  priceType: string
  priceAmount: string
  contactName: string
  contactEmail: string
  contactPhone: string
}

const EMPTY_DRAFT: Draft = {
  title: '',
  description: '',
  categorySlug: '',
  citySlug: '',
  employmentType: 'full-time',
  companyName: '',
  applyUrl: '',
  salaryMin: '',
  salaryMax: '',
  priceType: 'negotiable',
  priceAmount: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
}

function draftFrom(content: ListingStatusContent): Draft {
  const text = (value: number | null | undefined) =>
    value === null || value === undefined ? '' : String(value)

  return {
    ...EMPTY_DRAFT,
    title: content.title,
    description: content.description,
    categorySlug: content.categorySlug,
    citySlug: content.citySlug ?? '',
    employmentType: content.employmentType ?? 'full-time',
    companyName: content.companyName ?? '',
    applyUrl: content.applyUrl ?? '',
    salaryMin: text(content.salaryMin),
    salaryMax: text(content.salaryMax),
    priceType: content.priceType ?? 'negotiable',
    priceAmount: text(content.priceAmount),
    contactName: content.contactName ?? '',
    contactEmail: content.contactEmail ?? '',
    contactPhone: content.contactPhone ?? '',
  }
}

// فقط در جاهایی صدا زده می‌شود که مقدار تاریخ از قبل truthy بررسی شده است؛
// شاخهٔ رشتهٔ خالی مرده بود.
function formatDate(value: string) {
  return new Date(value).toLocaleDateString('fa-IR')
}

function Field({
  label,
  error,
  wide = false,
  children,
}: {
  label: string
  error?: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <label className={`listing-status__field${wide ? ' listing-status__field--wide' : ''}`}>
      <span>{label}</span>
      {children}
      {error && <span className="listing-status__field-error">{error}</span>}
    </label>
  )
}

export default function ListingStatusPage() {
  useDocumentTitle('مدیریت آگهی')
  const { kind = '', token: urlToken = '' } = useParams()
  const [data, setData] = useState<ListingStatusResponse | null>(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  // توکن پیگیری از URL خوانده می‌شود و در sessionStorage نگه‌داری می‌شود تا
  // بعداً URL تمیز شود (جلوگیری از leakage در تاریخچه/Referer/لاگ‌ها).
  const [token, setToken] = useState(() => {
    if (urlToken) {
      try {
        sessionStorage.setItem(`listing_token_${kind}`, urlToken)
      } catch {}
      return urlToken
    }
    try {
      return sessionStorage.getItem(`listing_token_${kind}`) ?? ''
    } catch {
      return ''
    }
  })

  useEffect(() => {
    if (urlToken) {
      try {
        sessionStorage.setItem(`listing_token_${kind}`, urlToken)
      } catch {}
      if (typeof window !== 'undefined' && window.history.replaceState) {
        const stripped = window.location.pathname.replace(/\/+$/, '')
        const suffix = `/${urlToken}`
        if (stripped.endsWith(suffix)) {
          const cleanPath = stripped.slice(0, -suffix.length) || '/'
          window.history.replaceState({}, '', cleanPath)
        }
      }
      setToken(urlToken)
      return
    }
    try {
      setToken(sessionStorage.getItem(`listing_token_${kind}`) ?? '')
    } catch {
      setToken('')
    }
  }, [kind, urlToken])

  const kindIsValid = isKind(kind)

  // توکن‌های پیگیری حاوی اطلاعات حساس هستند؛ جلوگیری از leakage در Referer
  // و عدم ایندکس‌گذاری توسط موتورهای جست‌وجو.
  usePageHead({
    title: 'مدیریت آگهی',
    description: 'وضعیت آگهی خود را پیگیری کنید، ویرایش، تمدید یا بستن آگهی.',
    path: null,
    noindex: true,
    referrerPolicy: 'no-referrer',
    type: 'website',
  })

  useEffect(() => {
    if (!kindIsValid) return
    if (!token) {
      setError('نشانی پیگیری آگهی پیدا نشد؛ لطفاً از لینک رسید ثبت آگهی دوباره وارد شوید.')
      return
    }

    // با عوض شدن توکن/خروج از صفحه، درخواست قبلی واقعاً قطع می‌شود.
    const controller = new AbortController()
    fetchListingStatus(kind, token, { signal: controller.signal })
      .then((result) => {
        setError('')
        setData(result)
        setDraft(draftFrom(result.content))
      })
      .catch((error: unknown) => {
        if (!isCanceledError(error)) {
          if (error instanceof ApiError && error.code === 'manage_token_expired') {
            setError('لینک مدیریت منقضی شده است. برای امنیت آگهی، لینک جدید فقط از طریق ایمیل ثبت‌شده ارسال می‌شود.')
          } else {
            setError('این آگهی پیدا نشد یا کد پیگیری معتبر نیست.')
          }
        }
      })
    return () => controller.abort()
  }, [kindIsValid, kind, token])

  function apply(next: ListingStatusResponse) {
    setData(next)
    setDraft(draftFrom(next.content))
  }

  async function runAction(action: () => Promise<ListingStatusResponse>, success: string) {
    setBusy(true)
    setActionError('')
    setMessage('')
    try {
      const next = await action()
      apply(next)
      setEditing(false)
      setMessage(success)
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields)
      }
      setActionError(
        caught instanceof ApiError && caught.message
          ? caught.message
          : 'انجام این کار ممکن نشد؛ کمی بعد دوباره تلاش کنید.',
      )
    } finally {
      setBusy(false)
    }
  }

  const renew = () =>
    runAction(
      () => renewListing(kind as ListingKind, token),
      'آگهی با همان محتوای تأییدشده تمدید شد.',
    )

  const close = () => {
    if (!window.confirm('این آگهی بسته شود و از سایت حذف شود؟ بعداً قابل بازکردن نیست.')) return
    void runAction(
      () => closeListing(kind as ListingKind, token),
      'آگهی بسته شد و دیگر در سایت نمایش داده نمی‌شود.',
    )
  }

  const rotate = async () => {
    setBusy(true)
    setActionError('')
    setMessage('')
    try {
      const result = await rotateListingToken(kind as ListingKind, token)
      const newToken = result.token
      try {
        sessionStorage.setItem(`listing_token_${kind}`, newToken)
      } catch {}
      setError('')
      setToken(newToken)
      setMessage('لینک مدیریت جدید صادر شد. این لینک نیز تا ۳۰ روز معتبر است.')
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields)
      }
      setActionError(
        caught instanceof ApiError && caught.message
          ? caught.message
          : 'انجام این کار ممکن نشد؛ کمی بعد دوباره تلاش کنید.',
      )
    } finally {
      setBusy(false)
    }
  }

  const update = (key: keyof Draft, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }))

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // فرم فقط وقتی رندر می‌شود که data موجود باشد؛ گارد اضافی مرده بود.
    const current = data!

    const errors: FieldErrors = {}
    if (current.kind === 'job') {
      const salaryMin = parseMoney(draft.salaryMin)
      const salaryMax = parseMoney(draft.salaryMax)
      if (salaryMin === undefined) errors.salaryMin = 'حداقل حقوق معتبر نیست'
      if (salaryMax === undefined) errors.salaryMax = 'حداکثر حقوق معتبر نیست'
      if (
        salaryMin !== undefined &&
        salaryMax !== undefined &&
        salaryMin !== null &&
        salaryMax !== null &&
        salaryMin > salaryMax
      ) {
        errors.salaryMin = 'حداقل حقوق نباید بیشتر از حداکثر باشد'
      }
      if (Object.keys(errors).length) {
        setFieldErrors(errors)
        return
      }

      await runAction(
        () =>
          updateListing(current.kind, token, {
            title: draft.title,
            description: draft.description,
            categorySlug: draft.categorySlug,
            citySlug: draft.citySlug || null,
            employmentType: draft.employmentType as ListingEmploymentType,
            companyName: draft.companyName,
            contactEmail: draft.contactEmail,
            contactPhone: draft.contactPhone.trim() || null,
            applyUrl: draft.applyUrl.trim() || null,
            // اعتبارسنجی بالا undefined را رد کرده؛ فقط عدد یا null می‌ماند.
            salaryMin: salaryMin as number | null,
            salaryMax: salaryMax as number | null,
          }),
        'تغییرات ذخیره شد؛ آگهی پس از بازبینی دوباره منتشر می‌شود.',
      )
      return
    }

    const priceAmount = parseMoney(draft.priceAmount)
    if (priceAmount === undefined) {
      setFieldErrors({ priceAmount: 'مبلغ معتبر نیست' })
      return
    }

    await runAction(
      () =>
        updateListing(current.kind, token, {
          title: draft.title,
          description: draft.description,
          categorySlug: draft.categorySlug,
          citySlug: draft.citySlug || null,
          priceType: draft.priceType as ListingPriceType,
          // اعتبارسنجی بالا undefined را رد کرده؛ فقط عدد یا null می‌ماند.
          priceAmount: priceAmount as number | null,
          contactName: draft.contactName,
          contactEmail: draft.contactEmail,
          contactPhone: draft.contactPhone.trim() || null,
        }),
      'تغییرات ذخیره شد؛ آگهی پس از بازبینی دوباره منتشر می‌شود.',
    )
  }

  if (!kindIsValid) {
    return (
      <div className="container page listing-status">
        <AdSlot placement={PLACEMENT.LISTING_STATUS_TOP} showPlaceholder={false} />
        <div className="listing-status__body">
          <h1>پیگیری آگهی</h1>
          <p>نوع آگهی در نشانی معتبر نیست.</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container page listing-status">
        <AdSlot placement={PLACEMENT.LISTING_STATUS_TOP} showPlaceholder={false} />
        <div className="listing-status__body">
          <h1>پیگیری آگهی</h1>
          <p role="alert">{error}</p>
          {actionError && <FormAlert>{actionError}</FormAlert>}
        </div>
      </div>
    )
  }

  if (!data) return <PageLoader label="در حال دریافت وضعیت…" />

  // save فقط از فرم همین بخش صدا زده می‌شود؛ این‌جا data قطعاً موجود است و
  // گارد «data خالی» داخل تابع مرده بود.

  const isClosed = Boolean(data.closedAt)
  const categories = data.kind === 'job' ? JOB_CATEGORIES : CLASSIFIED_CATEGORIES
  const canClose = !isClosed && data.status !== 'rejected'

  return (
    <div className="container page listing-status">
      <AdSlot placement={PLACEMENT.LISTING_STATUS_TOP} showPlaceholder={false} />

      <div className="listing-status__body">
        <span className={`listing-status__badge listing-status__badge--${data.status}`}>
          {STATUS_LABELS[data.status] ?? data.status}
        </span>
        <h1>{data.title}</h1>
        <p className="muted">
          {KIND_LABELS[data.kind]} · {data.categoryLabel}
          {data.cityLabel ? ` · ${data.cityLabel}` : ''} · ثبت{' '}
          {new Date(data.createdAt).toLocaleDateString('fa-IR')}
        </p>
        {data.expiresAt && !isClosed && (
          <p className="muted">نمایش تا {formatDate(data.expiresAt)}</p>
        )}

      {data.duplicate && (
        <div className="listing-status__note">
          این آگهی شبیه آگهی قبلی شما بود و برای بررسی اولویت‌دار علامت خورده است.
        </div>
      )}

      {!isClosed && data.status === 'pending_review' && (
        <p>آگهی شما در صف بررسی است. پس از تأیید، وضعیت همین صفحه به‌روز می‌شود.</p>
      )}
      {!isClosed && data.status === 'active' && <p>آگهی شما تأیید و در سایت منتشر شده است.</p>}
      {!isClosed && data.status === 'paused' && <p>این آگهی فعلاً توسط مدیریت متوقف شده است.</p>}
      {!isClosed && data.status === 'rejected' && <p>این آگهی تأیید نشد.</p>}
      {!isClosed && data.status === 'expired' && (
        <p>مهلت نمایش این آگهی تمام شده است؛ با تمدید می‌توانید دوباره منتشرش کنید.</p>
      )}
      {isClosed && (
        <div className="listing-status__note">
          این آگهی را بسته‌اید و دیگر در سایت نمایش داده نمی‌شود.
          {` (${formatDate(data.closedAt!)})`}
        </div>
      )}

      <div className="listing-status__warning" style={{ marginTop: '1rem', padding: '0.75rem', background: 'var(--warning-bg)', borderRadius: 'var(--radius)', border: '1px solid var(--warning-border)' }}>
        <strong>مهم:</strong> این لینک حاوی کد پیگیری است که امکان مدیریت آگهی را می‌دهد.
        لطفاً این لینک را محرمانه نگه دارید و با کسی به اشتراک نگذارید.
      </div>

      {message && (
        <p className="listing-status__success" role="status">
          {message}
        </p>
      )}
      {actionError && (
        <p className="listing-status__error" role="alert">
          {actionError}
        </p>
      )}

      {(data.canRenew || data.canEdit || canClose) && (
        <div className="listing-status__actions">
          {data.canRenew && (
            <button className="btn btn--primary" type="button" onClick={renew} disabled={busy}>
              {busy
                ? 'در حال انجام…'
                : `تمدید ${data.renewalDays.toLocaleString('fa-IR')} روزه`}
            </button>
          )}
          {data.canEdit && (
            <button
              className="btn btn--ghost"
              type="button"
              onClick={() => {
                setEditing((current) => !current)
                setFieldErrors({})
                setActionError('')
                setMessage('')
              }}
              disabled={busy}
            >
              {editing ? 'بستن فرم ویرایش' : 'ویرایش آگهی'}
            </button>
          )}
          {canClose && (
            <button className="btn btn--ghost" type="button" onClick={close} disabled={busy}>
              بستن آگهی
            </button>
          )}
          {!isClosed && (
            <button className="btn btn--ghost" type="button" onClick={rotate} disabled={busy}>
              انقضای لینک و صدور لینک جدید
            </button>
          )}
        </div>
      )}

      {editing && data.canEdit && (
        <form className="listing-status__form" onSubmit={save} noValidate>
          <Field label="عنوان" error={fieldErrors.title} wide>
            <input
              value={draft.title}
              onChange={(event) => update('title', event.target.value)}
              maxLength={120}
              required
            />
          </Field>

          <Field label="توضیحات" error={fieldErrors.description} wide>
            <textarea
              value={draft.description}
              onChange={(event) => update('description', event.target.value)}
              rows={6}
              maxLength={2000}
              required
            />
          </Field>

          <Field label="دسته" error={fieldErrors.categorySlug}>
            <select
              value={draft.categorySlug}
              onChange={(event) => update('categorySlug', event.target.value)}
              required
            >
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="شهر" error={fieldErrors.citySlug}>
            <select
              value={draft.citySlug}
              onChange={(event) => update('citySlug', event.target.value)}
            >
              <option value="">— بدون شهر —</option>
              {CITIES.map((city) => (
                <option key={city.slug} value={city.slug}>
                  {city.label}
                </option>
              ))}
            </select>
          </Field>

          {data.kind === 'job' ? (
            <>
              <Field label="نام کارفرما" error={fieldErrors.companyName}>
                <input
                  value={draft.companyName}
                  onChange={(event) => update('companyName', event.target.value)}
                  maxLength={120}
                />
              </Field>
              <Field label="نوع همکاری" error={fieldErrors.employmentType}>
                <select
                  value={draft.employmentType}
                  onChange={(event) => update('employmentType', event.target.value)}
                >
                  {JOB_TYPES.map((type) => (
                    <option key={type.slug} value={type.slug}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="ایمیل تماس" error={fieldErrors.contactEmail}>
                <input
                  type="email"
                  dir="ltr"
                  value={draft.contactEmail}
                  onChange={(event) => update('contactEmail', event.target.value)}
                />
              </Field>
              <Field label="شماره تماس (اختیاری)" error={fieldErrors.contactPhone}>
                <input
                  type="tel"
                  dir="ltr"
                  value={draft.contactPhone}
                  onChange={(event) => update('contactPhone', event.target.value)}
                  maxLength={40}
                />
              </Field>
              <Field label="نشانی درخواست (اختیاری)" error={fieldErrors.applyUrl}>
                <input
                  type="url"
                  dir="ltr"
                  value={draft.applyUrl}
                  onChange={(event) => update('applyUrl', event.target.value)}
                  maxLength={2048}
                />
              </Field>
              <Field label="حداقل حقوق (کرون)" error={fieldErrors.salaryMin}>
                <input
                  inputMode="numeric"
                  dir="ltr"
                  value={draft.salaryMin}
                  onChange={(event) => update('salaryMin', event.target.value)}
                />
              </Field>
              <Field label="حداکثر حقوق (کرون)" error={fieldErrors.salaryMax}>
                <input
                  inputMode="numeric"
                  dir="ltr"
                  value={draft.salaryMax}
                  onChange={(event) => update('salaryMax', event.target.value)}
                />
              </Field>
            </>
          ) : (
            <>
              <Field label="نام تماس" error={fieldErrors.contactName}>
                <input
                  value={draft.contactName}
                  onChange={(event) => update('contactName', event.target.value)}
                  maxLength={120}
                />
              </Field>
              <Field label="ایمیل تماس" error={fieldErrors.contactEmail}>
                <input
                  type="email"
                  dir="ltr"
                  value={draft.contactEmail}
                  onChange={(event) => update('contactEmail', event.target.value)}
                />
              </Field>
              <Field label="شماره تماس (اختیاری)" error={fieldErrors.contactPhone}>
                <input
                  type="tel"
                  dir="ltr"
                  value={draft.contactPhone}
                  onChange={(event) => update('contactPhone', event.target.value)}
                  maxLength={40}
                />
              </Field>
              <Field label="نوع قیمت" error={fieldErrors.priceType}>
                <select
                  value={draft.priceType}
                  onChange={(event) => {
                    const nextType = event.target.value
                    update('priceType', nextType)
                    if (nextType === 'free' || nextType === 'negotiable') {
                      update('priceAmount', '')
                    }
                  }}
                >
                  <option value="fixed">مبلغ ثابت</option>
                  <option value="per_month">ماهانه</option>
                  <option value="negotiable">توافقی</option>
                  <option value="free">رایگان</option>
                </select>
              </Field>
              <Field label="مبلغ (کرون)" error={fieldErrors.priceAmount}>
                <input
                  inputMode="numeric"
                  dir="ltr"
                  disabled={draft.priceType === 'free' || draft.priceType === 'negotiable'}
                  value={draft.priceAmount}
                  onChange={(event) => update('priceAmount', event.target.value)}
                />
              </Field>
            </>
          )}

          <div className="listing-status__form-actions">
            <button className="btn btn--primary" type="submit" disabled={busy}>
              {busy ? 'در حال ذخیره…' : 'ذخیرهٔ تغییرات'}
            </button>
            <button
              className="btn btn--ghost"
              type="button"
              onClick={() => setEditing(false)}
              disabled={busy}
            >
              انصراف
            </button>
          </div>
        </form>
      )}
      </div>
    </div>
  )
}
