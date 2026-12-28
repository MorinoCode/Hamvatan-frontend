import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import { JOB_TYPES } from '@/constants/categories'
import type { FieldErrors, ListingKind } from '@/types'
import type { Draft } from './listingStatusHelpers'

interface TaxonomyOption {
  slug: string
  label: string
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

interface ListingEditFormProps {
  kind: ListingKind
  draft: Draft
  categories: TaxonomyOption[]
  locations: TaxonomyOption[]
  fieldErrors: FieldErrors
  busy: boolean
  imageUploading: boolean
  onUpdate: (key: keyof Draft, value: string) => void
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void
  onRemoveImage: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCancel: () => void
}

export default function ListingEditForm({
  kind,
  draft,
  categories,
  locations,
  fieldErrors,
  busy,
  imageUploading,
  onUpdate,
  onImageChange,
  onRemoveImage,
  onSubmit,
  onCancel,
}: ListingEditFormProps) {
  return (
    <form className="listing-status__form" onSubmit={onSubmit} noValidate>
      <Field label="عنوان" error={fieldErrors.title} wide>
        <input
          value={draft.title}
          onChange={(event) => onUpdate('title', event.target.value)}
          maxLength={120}
          required
        />
      </Field>

      <Field label="توضیحات" error={fieldErrors.description} wide>
        <textarea
          value={draft.description}
          onChange={(event) => onUpdate('description', event.target.value)}
          rows={6}
          maxLength={2000}
          required
        />
      </Field>

      <Field label="دسته" error={fieldErrors.categorySlug}>
        <select
          value={draft.categorySlug}
          onChange={(event) => onUpdate('categorySlug', event.target.value)}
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
          onChange={(event) => onUpdate('citySlug', event.target.value)}
        >
          <option value="">— بدون شهر —</option>
          {locations.map((city) => (
            <option key={city.slug} value={city.slug}>
              {city.label}
            </option>
          ))}
        </select>
      </Field>

      {kind === 'job' ? (
        <>
          <Field label="نام کارفرما" error={fieldErrors.companyName}>
            <input
              value={draft.companyName}
              onChange={(event) => onUpdate('companyName', event.target.value)}
              maxLength={120}
            />
          </Field>
          <Field label="نوع همکاری" error={fieldErrors.employmentType}>
            <select
              value={draft.employmentType}
              onChange={(event) => onUpdate('employmentType', event.target.value)}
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
              onChange={(event) => onUpdate('contactEmail', event.target.value)}
            />
          </Field>
          <Field label="شماره تماس (اختیاری)" error={fieldErrors.contactPhone}>
            <input
              type="tel"
              dir="ltr"
              value={draft.contactPhone}
              onChange={(event) => onUpdate('contactPhone', event.target.value)}
              maxLength={40}
            />
          </Field>
          <Field label="نشانی درخواست (اختیاری)" error={fieldErrors.applyUrl}>
            <input
              type="url"
              dir="ltr"
              value={draft.applyUrl}
              onChange={(event) => onUpdate('applyUrl', event.target.value)}
              maxLength={2048}
            />
          </Field>
          <Field label="حداقل حقوق (کرون)" error={fieldErrors.salaryMin}>
            <input
              inputMode="numeric"
              dir="ltr"
              value={draft.salaryMin}
              onChange={(event) => onUpdate('salaryMin', event.target.value)}
            />
          </Field>
          <Field label="حداکثر حقوق (کرون)" error={fieldErrors.salaryMax}>
            <input
              inputMode="numeric"
              dir="ltr"
              value={draft.salaryMax}
              onChange={(event) => onUpdate('salaryMax', event.target.value)}
            />
          </Field>
        </>
      ) : (
        <>
          <Field label="نام تماس" error={fieldErrors.contactName}>
            <input
              value={draft.contactName}
              onChange={(event) => onUpdate('contactName', event.target.value)}
              maxLength={120}
            />
          </Field>
          <Field label="ایمیل تماس" error={fieldErrors.contactEmail}>
            <input
              type="email"
              dir="ltr"
              value={draft.contactEmail}
              onChange={(event) => onUpdate('contactEmail', event.target.value)}
            />
          </Field>
          <Field label="شماره تماس (اختیاری)" error={fieldErrors.contactPhone}>
            <input
              type="tel"
              dir="ltr"
              value={draft.contactPhone}
              onChange={(event) => onUpdate('contactPhone', event.target.value)}
              maxLength={40}
            />
          </Field>
          <Field label="نوع قیمت" error={fieldErrors.priceType}>
            <select
              value={draft.priceType}
              onChange={(event) => {
                const nextType = event.target.value
                onUpdate('priceType', nextType)
                if (nextType === 'free' || nextType === 'negotiable') {
                  onUpdate('priceAmount', '')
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
              onChange={(event) => onUpdate('priceAmount', event.target.value)}
            />
          </Field>
          <div className="listing-status__field listing-status__field--wide">
            <span>تصویر آگهی (اختیاری)</span>
            {draft.imageUrl ? (
              <div className="listing-status__image">
                <img
                  src={draft.imageUrl}
                  alt="تصویر فعلی آگهی"
                  width={200}
                  height={150}
                  loading="lazy"
                  decoding="async"
                />
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={onRemoveImage}
                  disabled={busy || imageUploading}
                >
                  حذف تصویر
                </button>
              </div>
            ) : (
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={onImageChange}
                disabled={busy || imageUploading}
                aria-label="بارگذاری تصویر آگهی"
              />
            )}
            {fieldErrors.imageUrl && (
              <span className="listing-status__field-error">{fieldErrors.imageUrl}</span>
            )}
          </div>
        </>
      )}

      <div className="listing-status__form-actions">
        <button className="btn btn--primary" type="submit" disabled={busy || imageUploading}>
          {busy ? 'در حال ذخیره…' : 'ذخیرهٔ تغییرات'}
        </button>
        <button className="btn btn--ghost" type="button" onClick={onCancel} disabled={busy}>
          انصراف
        </button>
      </div>
    </form>
  )
}
