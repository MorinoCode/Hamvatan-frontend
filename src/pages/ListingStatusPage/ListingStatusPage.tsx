import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import FormAlert from '@/components/FormAlert/FormAlert'
import PageLoader from '@/components/PageLoader/PageLoader'
import { PLACEMENT } from '@/constants/adPlacements'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useTaxonomy } from '@/hooks/useTaxonomy'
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
  uploadClassifiedImage,
} from '@/services/listingsService'
import { ApiError, isCanceledError } from '@/services/apiClient'
import type { FieldErrors, ListingKind, ListingStatusResponse } from '@/types'
import ListingEditForm from './ListingEditForm'
import {
  EMPTY_DRAFT,
  KIND_LABELS,
  STATUS_LABELS,
  draftFrom,
  formatDate,
  isKind,
  readStoredListingToken,
  writeStoredListingToken,
  type Draft,
} from './listingStatusHelpers'
import './ListingStatusPage.css'

const MISSING_TOKEN_ERROR =
  'نشانی پیگیری آگهی پیدا نشد؛ لطفاً از لینک رسید ثبت آگهی دوباره وارد شوید.'

export default function ListingStatusPage() {
  useDocumentTitle('مدیریت آگهی')
  const { kind = '', token: urlToken = '' } = useParams()
  const [data, setData] = useState<ListingStatusResponse | null>(null)
  const [fetchError, setFetchError] = useState('')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [imageUploading, setImageUploading] = useState(false)
  const [rotatedToken, setRotatedToken] = useState<{ kind: string; value: string } | null>(null)

  const taxonomyKind = kind === 'job' ? 'jobs' : 'classifieds'
  const { categories, locations } = useTaxonomy(taxonomyKind)

  // توکن فعال: اول توکن چرخش‌یافتهٔ همین نوع، بعد پارامتر URL، و در نهایت sessionStorage.
  const token =
    (rotatedToken?.kind === kind ? rotatedToken.value : '') ||
    urlToken ||
    readStoredListingToken(kind)

  // توکن از URL به sessionStorage منتقل و از آدرس‌بار پاک می‌شود تا در تاریخچه/Referer نشت نکند.
  useEffect(() => {
    if (!urlToken) return
    writeStoredListingToken(kind, urlToken)
    if (typeof window !== 'undefined' && window.history.replaceState) {
      const stripped = window.location.pathname.replace(/\/+$/, '')
      const suffix = `/${urlToken}`
      if (stripped.endsWith(suffix)) {
        const cleanPath = stripped.slice(0, -suffix.length) || '/'
        window.history.replaceState({}, '', cleanPath)
      }
    }
  }, [kind, urlToken])

  const kindIsValid = isKind(kind)

  usePageHead({
    title: 'مدیریت آگهی',
    description: 'وضعیت آگهی خود را پیگیری کنید، ویرایش، تمدید یا بستن آگهی.',
    path: null,
    noindex: true,
    robots: 'noindex, nofollow',
    referrerPolicy: 'no-referrer',
    type: 'website',
  })

  useEffect(() => {
    if (!kindIsValid || !token) return

    const controller = new AbortController()
    fetchListingStatus(kind, token, { signal: controller.signal })
      .then((result) => {
        setFetchError('')
        setData(result)
        setDraft(draftFrom(result.content))
      })
      .catch((caught: unknown) => {
        if (!isCanceledError(caught)) {
          if (caught instanceof ApiError && caught.code === 'manage_token_expired') {
            setFetchError(
              'لینک مدیریت منقضی شده است. برای امنیت آگهی، لینک جدید فقط از طریق ایمیل ثبت‌شده ارسال می‌شود.',
            )
          } else {
            setFetchError('این آگهی پیدا نشد یا کد پیگیری معتبر نیست.')
          }
        }
      })
    return () => controller.abort()
  }, [kindIsValid, kind, token])

  const error = !token ? MISSING_TOKEN_ERROR : fetchError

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
      writeStoredListingToken(kind, newToken)
      setFetchError('')
      setRotatedToken({ kind, value: newToken })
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

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFieldErrors((current) => ({
        ...current,
        imageUrl: 'فرمت تصویر باید JPEG، PNG یا WebP باشد.',
      }))
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setFieldErrors((current) => ({
        ...current,
        imageUrl: 'حجم تصویر نباید بیشتر از ۲ مگابایت باشد.',
      }))
      return
    }
    setFieldErrors((current) => {
      if (!current.imageUrl) return current
      const next = { ...current }
      delete next.imageUrl
      return next
    })
    setImageUploading(true)
    try {
      const uploaded = await uploadClassifiedImage(file)
      setDraft((current) => ({
        ...current,
        imageUrl: uploaded.url,
        imageWidth: uploaded.width,
        imageHeight: uploaded.height,
        imageDirty: true,
      }))
    } catch (caught) {
      setFieldErrors((current) => ({
        ...current,
        imageUrl:
          caught instanceof ApiError && caught.message
            ? caught.message
            : 'بارگذاری تصویر ممکن نشد؛ لطفاً دوباره تلاش کنید.',
      }))
    } finally {
      setImageUploading(false)
    }
  }

  const removeImage = () => {
    setDraft((current) => ({
      ...current,
      imageUrl: null,
      imageWidth: null,
      imageHeight: null,
      imageDirty: true,
    }))
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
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
          priceAmount: priceAmount as number | null,
          contactName: draft.contactName,
          contactEmail: draft.contactEmail,
          contactPhone: draft.contactPhone.trim() || null,
          ...(draft.imageDirty
            ? {
                imageUrl: draft.imageUrl,
                imageWidth: draft.imageWidth,
                imageHeight: draft.imageHeight,
              }
            : {}),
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

  const isClosed = Boolean(data.closedAt)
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

        <div
          className="listing-status__warning"
          style={{
            marginTop: '1rem',
            padding: '0.75rem',
            background: 'var(--warning-bg)',
            borderRadius: 'var(--radius)',
            border: '1px solid var(--warning-border)',
          }}
        >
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
          <ListingEditForm
            kind={data.kind}
            draft={draft}
            categories={categories}
            locations={locations}
            fieldErrors={fieldErrors}
            busy={busy}
            imageUploading={imageUploading}
            onUpdate={update}
            onImageChange={(e) => void handleImageChange(e)}
            onRemoveImage={removeImage}
            onSubmit={(e) => void save(e)}
            onCancel={() => setEditing(false)}
          />
        )}
      </div>
    </div>
  )
}
