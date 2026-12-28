import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Eye, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { ROUTES } from '@/config/routes'
import { useTaxonomy } from '@/hooks/useTaxonomy'
import { parseMoney } from '@/lib/listingForm'
import { MAX_LISTING_IMAGES } from '@/components/MultiImageUploader/MultiImageUploader'
import { ApiError } from '@/services/apiClient'
import {
  closeMyListing,
  fetchMyListings,
  renewMyListing,
  updateMyListing,
  uploadClassifiedImage,
} from '@/services/listingsService'
import type { FieldErrors, ListingKind, OwnedListingItem, OwnedListingsResponse } from '@/types'
import FormAlert from '@/components/FormAlert/FormAlert'
import MyListingEditForm from './MyListingEditForm'
import {
  MY_LISTINGS_QUERY_KEY,
  STATUS_LABELS,
  draftFromItem,
  listingKey,
  type EditDraft,
} from './myListingsHelpers'

export { MY_LISTINGS_QUERY_KEY }

export default function MyListingsSection() {
  const queryClient = useQueryClient()
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: MY_LISTINGS_QUERY_KEY,
    queryFn: ({ signal }) => fetchMyListings({ signal }),
    staleTime: 30 * 1000,
  })

  const { categories: jobCategories, locations: cities } = useTaxonomy('jobs')
  const { categories: classifiedCategories } = useTaxonomy('classifieds')

  const [filter, setFilter] = useState<'all' | ListingKind>('all')
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [draft, setDraft] = useState<EditDraft | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [imageUploading, setImageUploading] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')

  const items = data?.items ?? []
  const visibleItems = filter === 'all' ? items : items.filter((item) => item.kind === filter)

  function replaceItemInCache(updated: OwnedListingItem) {
    queryClient.setQueryData<OwnedListingsResponse>(MY_LISTINGS_QUERY_KEY, (prev) => {
      if (!prev) return { items: [updated] }
      return {
        items: prev.items.map((item) =>
          item.kind === updated.kind && item.id === updated.id ? updated : item,
        ),
      }
    })
  }

  function startEdit(item: OwnedListingItem) {
    setActionError('')
    setActionSuccess('')
    setFieldErrors({})
    setEditingKey(listingKey(item))
    setDraft(draftFromItem(item))
  }

  function cancelEdit() {
    setEditingKey(null)
    setDraft(null)
    setFieldErrors({})
    setActionError('')
  }

  async function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFieldErrors((prev) => ({ ...prev, imageUrl: 'فرمت تصویر باید JPEG، PNG یا WebP باشد.' }))
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setFieldErrors((prev) => ({ ...prev, imageUrl: 'حجم تصویر نباید بیشتر از ۲ مگابایت باشد.' }))
      return
    }
    setImageUploading(true)
    setActionError('')
    try {
      const uploaded = await uploadClassifiedImage(file)
      setDraft((current) => {
        if (!current) return current
        const nextImages = [
          ...current.images,
          { url: uploaded.url, width: uploaded.width, height: uploaded.height },
        ].slice(0, MAX_LISTING_IMAGES)
        return {
          ...current,
          imageUrl: nextImages[0]?.url ?? null,
          imageWidth: nextImages[0]?.width ?? null,
          imageHeight: nextImages[0]?.height ?? null,
          images: nextImages,
          imageDirty: true,
        }
      })
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next.imageUrl
        return next
      })
    } catch {
      setActionError('آپلود تصویر انجام نشد؛ لطفاً دوباره تلاش کنید.')
    } finally {
      setImageUploading(false)
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>, item: OwnedListingItem) {
    event.preventDefault()
    if (!draft) return

    const key = listingKey(item)
    setFieldErrors({})
    setActionError('')
    setActionSuccess('')

    if (item.kind === 'job') {
      const salaryMin = parseMoney(draft.salaryMin)
      const salaryMax = parseMoney(draft.salaryMax)
      const errors: FieldErrors = {}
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

      setBusyKey(key)
      try {
        const updated = await updateMyListing('job', item.id, {
          title: draft.title,
          description: draft.description,
          categorySlug: draft.categorySlug,
          citySlug: draft.citySlug || null,
          employmentType: draft.employmentType,
          companyName: draft.companyName,
          contactEmail: draft.contactEmail,
          contactPhone: draft.contactPhone.trim() || null,
          applyUrl: draft.applyUrl.trim() || null,
          salaryMin: salaryMin as number | null,
          salaryMax: salaryMax as number | null,
        })
        replaceItemInCache(updated)
        setEditingKey(null)
        setDraft(null)
        setActionSuccess('تغییرات آگهی ذخیره شد؛ پس از بازبینی دوباره منتشر می‌شود.')
      } catch (caught) {
        if (caught instanceof ApiError && caught.fields) setFieldErrors(caught.fields)
        setActionError(
          caught instanceof ApiError && caught.message
            ? caught.message
            : 'ذخیره تغییرات ممکن نشد؛ دوباره تلاش کنید.',
        )
      } finally {
        setBusyKey(null)
      }
      return
    }

    const priceAmount =
      draft.priceType === 'free' || draft.priceType === 'negotiable'
        ? null
        : parseMoney(draft.priceAmount)
    if (priceAmount === undefined) {
      setFieldErrors({ priceAmount: 'مبلغ معتبر نیست' })
      return
    }

    setBusyKey(key)
    try {
      const updated = await updateMyListing('classified', item.id, {
        title: draft.title,
        description: draft.description,
        categorySlug: draft.categorySlug,
        citySlug: draft.citySlug || null,
        priceType: draft.priceType,
        priceAmount,
        contactName: draft.contactName,
        contactEmail: draft.contactEmail,
        contactPhone: draft.contactPhone.trim() || null,
        ...(draft.imageDirty
          ? {
              imageUrl: draft.images[0]?.url ?? null,
              imageWidth: draft.images[0]?.width ?? null,
              imageHeight: draft.images[0]?.height ?? null,
              images: draft.images,
            }
          : {}),
      })
      replaceItemInCache(updated)
      setEditingKey(null)
      setDraft(null)
      setActionSuccess('تغییرات آگهی ذخیره شد؛ پس از بازبینی دوباره منتشر می‌شود.')
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields) setFieldErrors(caught.fields)
      setActionError(
        caught instanceof ApiError && caught.message
          ? caught.message
          : 'ذخیره تغییرات ممکن نشد؛ دوباره تلاش کنید.',
      )
    } finally {
      setBusyKey(null)
    }
  }

  async function handleRenew(item: OwnedListingItem) {
    const key = listingKey(item)
    setBusyKey(key)
    setActionError('')
    setActionSuccess('')
    try {
      const updated = await renewMyListing(item.kind, item.id)
      replaceItemInCache(updated)
      setActionSuccess(`آگهی «${updated.title}» برای ${updated.renewalDays} روز دیگر تمدید شد.`)
    } catch (caught) {
      setActionError(
        caught instanceof ApiError && caught.message
          ? caught.message
          : 'تمدید آگهی ممکن نشد؛ کمی بعد تلاش کنید.',
      )
    } finally {
      setBusyKey(null)
    }
  }

  async function handleClose(item: OwnedListingItem) {
    if (!window.confirm(`آگهی «${item.title}» بسته شود و از سایت حذف گردد؟ بعداً قابل بازکردن نیست.`)) {
      return
    }
    const key = listingKey(item)
    setBusyKey(key)
    setActionError('')
    setActionSuccess('')
    try {
      const updated = await closeMyListing(item.kind, item.id)
      replaceItemInCache(updated)
      if (editingKey === key) {
        setEditingKey(null)
        setDraft(null)
      }
      setActionSuccess(`آگهی «${updated.title}» بسته شد و دیگر در سایت نمایش داده نمی‌شود.`)
    } catch (caught) {
      setActionError(
        caught instanceof ApiError && caught.message
          ? caught.message
          : 'بستن آگهی ممکن نشد؛ کمی بعد تلاش کنید.',
      )
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <div className="account-section" id="my-listings">
      <div className="my-listings__head">
        <div>
          <h2 className="account-section__title">
            آگهی‌های من{items.length > 0 ? ` (${items.length})` : ''}
          </h2>
          <p className="account-section__desc">
            وضعیت آگهی‌های ثبت‌شدهٔ خود را ببینید و آن‌ها را ویرایش، تمدید یا حذف کنید.
          </p>
        </div>
        <Link to={ROUTES.postAd} className="btn btn--gold my-listings__new-btn">
          <Plus size={16} aria-hidden="true" />
          ثبت آگهی جدید
        </Link>
      </div>

      {actionSuccess && (
        <div className="account-card__success" role="status">
          {actionSuccess}
        </div>
      )}
      {actionError && <FormAlert>{actionError}</FormAlert>}

      {items.length > 0 && (
        <div className="my-listings__filters" role="tablist" aria-label="فیلتر نوع آگهی">
          {(
            [
              ['all', `همه (${items.length})`],
              ['job', `کاریابی (${items.filter((i) => i.kind === 'job').length})`],
              ['classified', `متفرقه (${items.filter((i) => i.kind === 'classified').length})`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              className={`my-listings__tab${filter === value ? ' is-active' : ''}`}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {isPending ? (
        <div className="account-card__loading">در حال دریافت آگهی‌های شما…</div>
      ) : isError ? (
        <div className="my-listings__error">
          <FormAlert>
            {error instanceof Error && error.message
              ? error.message
              : 'دریافت فهرست آگهی‌ها ممکن نشد.'}
          </FormAlert>
          <button type="button" className="btn btn--ghost" onClick={() => void refetch()}>
            تلاش دوباره
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="my-listings__empty">
          <p>
            {items.length === 0
              ? 'هنوز هیچ آگهی‌ای ثبت نکرده‌اید.'
              : 'در این دسته آگهی‌ای ندارید.'}
          </p>
          {items.length === 0 && (
            <Link to={ROUTES.postAd} className="btn btn--primary">
              ثبت اولین آگهی
            </Link>
          )}
        </div>
      ) : (
        <ul className="my-listings__list">
          {visibleItems.map((item) => {
            const key = listingKey(item)
            const isClosed = Boolean(item.closedAt)
            const statusText = isClosed ? 'بسته‌شده' : (STATUS_LABELS[item.status] ?? item.status)
            const statusClass = isClosed ? 'closed' : item.status
            const isEditing = editingKey === key && draft !== null
            const isBusy = busyKey === key
            const publicUrl =
              item.status === 'active' && !isClosed && item.slug
                ? item.kind === 'job'
                  ? ROUTES.jobDetail(item.slug)
                  : ROUTES.classifiedDetail(item.slug)
                : null
            const categories = item.kind === 'job' ? jobCategories : classifiedCategories

            return (
              <li key={key} className="my-listing-card">
                <div className="my-listing-card__top">
                  {item.kind === 'classified' && item.content.imageUrl && (
                    <img
                      src={item.content.imageUrl}
                      alt={item.title}
                      className="my-listing-card__thumb"
                      loading="lazy"
                      decoding="async"
                      width={72}
                      height={72}
                    />
                  )}
                  <div className="my-listing-card__info">
                    <div className="my-listing-card__badges">
                      <span className={`my-listing-card__status my-listing-card__status--${statusClass}`}>
                        {statusText}
                      </span>
                      <span className="my-listing-card__kind">
                        {item.kind === 'job' ? 'آگهی کاری' : 'آگهی متفرقه'}
                      </span>
                      {typeof item.viewsCount === 'number' && (
                        <span className="my-listing-card__views" title="تعداد بازدید آگهی">
                          <Eye size={13} aria-hidden="true" />
                          {item.viewsCount.toLocaleString('fa-IR')} بازدید
                        </span>
                      )}
                    </div>
                    <h3 className="my-listing-card__title">{item.title}</h3>
                    <p className="my-listing-card__meta">
                      {item.categoryLabel}
                      {item.cityLabel ? ` · ${item.cityLabel}` : ''}
                      {' · ثبت '}
                      {new Date(item.createdAt).toLocaleDateString('fa-IR')}
                      {item.expiresAt && !isClosed
                        ? ` · اعتبار تا ${new Date(item.expiresAt).toLocaleDateString('fa-IR')}`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="my-listing-card__actions">
                  {publicUrl && (
                    <Link to={publicUrl} className="btn btn--ghost my-listing-card__btn">
                      <ExternalLink size={15} aria-hidden="true" />
                      مشاهده
                    </Link>
                  )}
                  {item.canEdit && (
                    <button
                      type="button"
                      className="btn btn--ghost my-listing-card__btn"
                      disabled={isBusy}
                      onClick={() => (isEditing ? cancelEdit() : startEdit(item))}
                    >
                      <Pencil size={15} aria-hidden="true" />
                      {isEditing ? 'انصراف از ویرایش' : 'ویرایش'}
                    </button>
                  )}
                  {item.canRenew && (
                    <button
                      type="button"
                      className="btn btn--ghost my-listing-card__btn"
                      disabled={isBusy}
                      onClick={() => void handleRenew(item)}
                    >
                      <RefreshCw size={15} aria-hidden="true" />
                      تمدید ۳۰ روزه
                    </button>
                  )}
                  {item.canClose && (
                    <button
                      type="button"
                      className="btn btn--ghost my-listing-card__btn my-listing-card__btn--danger"
                      disabled={isBusy}
                      onClick={() => void handleClose(item)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      حذف آگهی
                    </button>
                  )}
                </div>

                {isEditing && draft && (
                  <MyListingEditForm
                    item={item}
                    itemKey={key}
                    draft={draft}
                    categories={categories}
                    cities={cities}
                    fieldErrors={fieldErrors}
                    isBusy={isBusy}
                    imageUploading={imageUploading}
                    onChangeDraft={setDraft}
                    onImageChange={(e) => void handleImageChange(e)}
                    onSubmit={(e) => void handleSave(e, item)}
                    onCancel={cancelEdit}
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
