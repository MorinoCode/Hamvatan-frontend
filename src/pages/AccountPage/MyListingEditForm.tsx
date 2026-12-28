import type { ChangeEvent, FormEvent } from 'react'
import { ImagePlus } from 'lucide-react'
import FormField from '@/components/FormField/FormField'
import { JOB_TYPES } from '@/constants/categories'
import type { ListingEmploymentType, ListingPriceType } from '@/lib/listingForm'
import type { FieldErrors, OwnedListingItem } from '@/types'
import { PRICE_TYPE_OPTIONS, type EditDraft } from './myListingsHelpers'

interface TaxonomyOption {
  slug: string
  label: string
}

interface MyListingEditFormProps {
  item: OwnedListingItem
  itemKey: string
  draft: EditDraft
  categories: TaxonomyOption[]
  cities: TaxonomyOption[]
  fieldErrors: FieldErrors
  isBusy: boolean
  imageUploading: boolean
  onChangeDraft: (next: EditDraft) => void
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCancel: () => void
}

export default function MyListingEditForm({
  item,
  itemKey,
  draft,
  categories,
  cities,
  fieldErrors,
  isBusy,
  imageUploading,
  onChangeDraft,
  onImageChange,
  onSubmit,
  onCancel,
}: MyListingEditFormProps) {
  return (
    <form className="my-listing-card__form" onSubmit={onSubmit} noValidate>
      <p className="my-listing-card__edit-note">
        پس از ذخیرهٔ ویرایش، آگهی برای اطمینان از صحت اطلاعات دوباره به صف بررسی می‌رود.
      </p>

      <FormField
        id={`edit-title-${itemKey}`}
        label="عنوان آگهی"
        value={draft.title}
        onChange={(e) => onChangeDraft({ ...draft, title: e.target.value })}
        error={fieldErrors.title}
        maxLength={120}
        required
      />

      <div className="form-field">
        <label className="form-field__label" htmlFor={`edit-desc-${itemKey}`}>
          توضیحات
        </label>
        <textarea
          id={`edit-desc-${itemKey}`}
          className={`form-field__input${fieldErrors.description ? ' form-field__input--invalid' : ''}`}
          rows={4}
          value={draft.description}
          onChange={(e) => onChangeDraft({ ...draft, description: e.target.value })}
          required
        />
        {fieldErrors.description && <p className="form-field__error">{fieldErrors.description}</p>}
      </div>

      <div className="my-listing-card__grid">
        <div className="form-field">
          <label className="form-field__label" htmlFor={`edit-cat-${itemKey}`}>
            دسته‌بندی
          </label>
          <select
            id={`edit-cat-${itemKey}`}
            className="form-field__input"
            value={draft.categorySlug}
            onChange={(e) => onChangeDraft({ ...draft, categorySlug: e.target.value })}
          >
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label className="form-field__label" htmlFor={`edit-city-${itemKey}`}>
            شهر
          </label>
          <select
            id={`edit-city-${itemKey}`}
            className="form-field__input"
            value={draft.citySlug}
            onChange={(e) => onChangeDraft({ ...draft, citySlug: e.target.value })}
          >
            <option value="">همهٔ سوئد / بدون شهر</option>
            {cities.map((city) => (
              <option key={city.slug} value={city.slug}>
                {city.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {item.kind === 'job' ? (
        <>
          <div className="my-listing-card__grid">
            <FormField
              id={`edit-company-${itemKey}`}
              label="نام شرکت / کارفرما"
              value={draft.companyName}
              onChange={(e) => onChangeDraft({ ...draft, companyName: e.target.value })}
              error={fieldErrors.companyName}
              required
            />
            <div className="form-field">
              <label className="form-field__label" htmlFor={`edit-emp-${itemKey}`}>
                نوع همکاری
              </label>
              <select
                id={`edit-emp-${itemKey}`}
                className="form-field__input"
                value={draft.employmentType}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    employmentType: e.target.value as ListingEmploymentType,
                  })
                }
              >
                {JOB_TYPES.map((type) => (
                  <option key={type.slug} value={type.slug}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="my-listing-card__grid">
            <FormField
              id={`edit-salmin-${itemKey}`}
              label="حداقل حقوق (کرون)"
              value={draft.salaryMin}
              onChange={(e) => onChangeDraft({ ...draft, salaryMin: e.target.value })}
              error={fieldErrors.salaryMin}
              dir="ltr"
            />
            <FormField
              id={`edit-salmax-${itemKey}`}
              label="حداکثر حقوق (کرون)"
              value={draft.salaryMax}
              onChange={(e) => onChangeDraft({ ...draft, salaryMax: e.target.value })}
              error={fieldErrors.salaryMax}
              dir="ltr"
            />
          </div>

          <FormField
            id={`edit-apply-${itemKey}`}
            label="لینک ارسال رزومه (اختیاری)"
            type="url"
            value={draft.applyUrl}
            onChange={(e) => onChangeDraft({ ...draft, applyUrl: e.target.value })}
            error={fieldErrors.applyUrl}
            dir="ltr"
          />
        </>
      ) : (
        <>
          <div className="my-listing-card__grid">
            <div className="form-field">
              <label className="form-field__label" htmlFor={`edit-ptype-${itemKey}`}>
                نوع قیمت
              </label>
              <select
                id={`edit-ptype-${itemKey}`}
                className="form-field__input"
                value={draft.priceType}
                onChange={(e) => {
                  const nextType = e.target.value as ListingPriceType
                  onChangeDraft({
                    ...draft,
                    priceType: nextType,
                    priceAmount:
                      nextType === 'free' || nextType === 'negotiable' ? '' : draft.priceAmount,
                  })
                }}
              >
                {PRICE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <FormField
              id={`edit-price-${itemKey}`}
              label="مبلغ (کرون)"
              value={draft.priceAmount}
              onChange={(e) => onChangeDraft({ ...draft, priceAmount: e.target.value })}
              error={fieldErrors.priceAmount}
              disabled={draft.priceType === 'free' || draft.priceType === 'negotiable'}
              dir="ltr"
            />
          </div>

          <FormField
            id={`edit-cname-${itemKey}`}
            label="نام تماس"
            value={draft.contactName}
            onChange={(e) => onChangeDraft({ ...draft, contactName: e.target.value })}
            error={fieldErrors.contactName}
            required
          />

          <div className="my-listing-card__image-field">
            {draft.images.length > 0 && (
              <div className="multi-uploader__grid">
                {draft.images.map((img, index) => (
                  <div key={img.url} className="multi-uploader__item">
                    <img src={img.url} alt={`تصویر ${index + 1}`} width={120} height={90} loading="lazy" decoding="async" />
                    <button
                      type="button"
                      className="multi-uploader__action multi-uploader__action--remove"
                      aria-label={`حذف تصویر ${index + 1}`}
                      onClick={() => {
                        const nextImages = draft.images.filter((_, i) => i !== index)
                        onChangeDraft({
                          ...draft,
                          images: nextImages,
                          imageUrl: nextImages[0]?.url ?? null,
                          imageWidth: nextImages[0]?.width ?? null,
                          imageHeight: nextImages[0]?.height ?? null,
                          imageDirty: true,
                        })
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            <label className="btn btn--ghost my-listing-card__btn" htmlFor={`edit-img-${itemKey}`}>
              <ImagePlus size={15} aria-hidden="true" />
              {imageUploading ? 'در حال آپلود…' : draft.images.length > 0 ? 'افزودن تصویر' : 'انتخاب تصویر'}
            </label>
            <input
              id={`edit-img-${itemKey}`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onImageChange}
              hidden
            />
            {draft.images.length > 0 && (
              <button
                type="button"
                className="btn btn--ghost my-listing-card__btn"
                onClick={() =>
                  onChangeDraft({
                    ...draft,
                    images: [],
                    imageUrl: null,
                    imageWidth: null,
                    imageHeight: null,
                    imageDirty: true,
                  })
                }
              >
                حذف تصویر
              </button>
            )}
            {fieldErrors.imageUrl && <p className="form-field__error">{fieldErrors.imageUrl}</p>}
          </div>
        </>
      )}

      <div className="my-listing-card__grid">
        <FormField
          id={`edit-email-${itemKey}`}
          label="ایمیل تماس"
          type="email"
          value={draft.contactEmail}
          onChange={(e) => onChangeDraft({ ...draft, contactEmail: e.target.value })}
          error={fieldErrors.contactEmail}
          dir="ltr"
          required
        />
        <FormField
          id={`edit-phone-${itemKey}`}
          label="شماره تماس (اختیاری)"
          value={draft.contactPhone}
          onChange={(e) => onChangeDraft({ ...draft, contactPhone: e.target.value })}
          error={fieldErrors.contactPhone}
          dir="ltr"
        />
      </div>

      <div className="my-listing-card__form-actions">
        <button type="submit" className="btn btn--primary" disabled={isBusy || imageUploading}>
          {isBusy ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
        </button>
        <button type="button" className="btn btn--ghost" disabled={isBusy} onClick={onCancel}>
          انصراف
        </button>
      </div>
    </form>
  )
}
