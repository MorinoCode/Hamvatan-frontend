import type { ChangeEvent, FormEvent } from 'react'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import type { ListingFormValues, ListingPriceType } from '@/lib/listingForm'
import type { FieldErrors } from '@/types'

interface OptionItem {
  slug: string
  label: string
}

const PRICE_TYPES: { value: ListingPriceType; label: string }[] = [
  { value: 'negotiable', label: 'قابل مذاکره' },
  { value: 'fixed', label: 'قیمت ثابت' },
  { value: 'per_month', label: 'ماهانه' },
  { value: 'free', label: 'رایگان' },
]

interface ClassifiedAdRequestFieldsProps {
  values: ListingFormValues
  fieldErrors: FieldErrors
  formError: string | null
  categories: OptionItem[]
  locations: OptionItem[]
  priceDisabled: boolean
  imagePreview: string | null
  imageUploading: boolean
  submitting: boolean
  onSetValue: <K extends keyof ListingFormValues>(key: K, value: ListingFormValues[K]) => void
  onSelectPriceType: (priceType: ListingPriceType) => void
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void
  onRemoveImage: () => void
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export default function ClassifiedAdRequestFields({
  values,
  fieldErrors,
  formError,
  categories,
  locations,
  priceDisabled,
  imagePreview,
  imageUploading,
  submitting,
  onSetValue,
  onSelectPriceType,
  onImageChange,
  onRemoveImage,
  onClose,
  onSubmit,
}: ClassifiedAdRequestFieldsProps) {
  return (
    <form
      id="classified-request-form"
      className="classified-request__form"
      onSubmit={onSubmit}
      noValidate
    >
      <div className="classified-request__full">
        <FormAlert>{formError}</FormAlert>
      </div>

      <FormField
        id="classified-request-title"
        label="عنوان آگهی"
        value={values.title}
        onChange={(event) => onSetValue('title', event.target.value)}
        error={fieldErrors.title}
        maxLength={120}
        placeholder="مثلاً آپارتمان دو اتاقه در سولنا"
        required
      />

      <div className="form-field">
        <label className="form-field__label" htmlFor="classified-request-category">
          دسته‌بندی
          <span className="form-field__required" aria-hidden="true">
            *
          </span>
        </label>
        <select
          id="classified-request-category"
          className="form-field__input"
          value={values.categorySlug}
          onChange={(event) => onSetValue('categorySlug', event.target.value)}
          aria-invalid={fieldErrors.categorySlug ? 'true' : undefined}
          required
        >
          <option value="">انتخاب دسته</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.label}
            </option>
          ))}
        </select>
        {fieldErrors.categorySlug && <p className="form-field__error">{fieldErrors.categorySlug}</p>}
      </div>

      <div className="form-field">
        <label className="form-field__label" htmlFor="classified-request-city">
          شهر
        </label>
        <select
          id="classified-request-city"
          className="form-field__input"
          value={values.citySlug}
          onChange={(event) => onSetValue('citySlug', event.target.value)}
        >
          <option value="">بدون شهر / کل سوئد</option>
          {locations.map((city) => (
            <option key={city.slug} value={city.slug}>
              {city.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label className="form-field__label" htmlFor="classified-request-price-type">
          نوع قیمت
        </label>
        <select
          id="classified-request-price-type"
          className="form-field__input"
          value={values.priceType}
          onChange={(event) => onSelectPriceType(event.target.value as ListingPriceType)}
        >
          {PRICE_TYPES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <FormField
        id="classified-request-price"
        label="مبلغ (کرون)"
        type="number"
        value={values.priceAmount}
        onChange={(event) => onSetValue('priceAmount', event.target.value)}
        error={fieldErrors.priceAmount}
        inputMode="numeric"
        dir="ltr"
        disabled={priceDisabled}
        hint={priceDisabled ? 'برای این نوع قیمت، مبلغ لازم نیست.' : undefined}
      />

      <FormField
        id="classified-request-contact-name"
        label="نام تماس"
        value={values.contactName}
        onChange={(event) => onSetValue('contactName', event.target.value)}
        error={fieldErrors.contactName}
        maxLength={120}
        required
      />

      <FormField
        id="classified-request-email"
        label="ایمیل تماس"
        type="email"
        value={values.contactEmail}
        onChange={(event) => onSetValue('contactEmail', event.target.value)}
        error={fieldErrors.contactEmail}
        dir="ltr"
        maxLength={254}
        placeholder="name@example.se"
        required
      />

      <FormField
        id="classified-request-phone"
        label="شماره تماس (اختیاری)"
        value={values.contactPhone}
        onChange={(event) => onSetValue('contactPhone', event.target.value)}
        error={fieldErrors.contactPhone}
        dir="ltr"
        maxLength={40}
        placeholder="07xxxxxxxx"
      />

      <div className="form-field">
        <label className="form-field__label" htmlFor="classifiedImage">
          تصویر آگهی (اختیاری)
        </label>
        {imagePreview ? (
          <div className="image-preview">
            <img
              src={imagePreview}
              alt="پیش‌نمایش تصویر آگهی"
              width="200"
              height="150"
              loading="lazy"
              decoding="async"
            />
            <button type="button" className="btn btn--ghost btn--small" onClick={onRemoveImage}>
              حذف تصویر
            </button>
          </div>
        ) : (
          <input
            type="file"
            id="classifiedImage"
            accept="image/jpeg,image/png,image/webp"
            onChange={onImageChange}
            disabled={imageUploading}
            aria-describedby="classifiedImage-error"
          />
        )}
        {fieldErrors.imageUrl && (
          <p className="form-field__error" id="classifiedImage-error">
            {fieldErrors.imageUrl}
          </p>
        )}
      </div>

      <div className="form-field classified-request__full">
        <label className="form-field__label" htmlFor="classified-request-description">
          توضیحات آگهی
          <span className="form-field__required" aria-hidden="true">
            *
          </span>
        </label>
        <textarea
          id="classified-request-description"
          className="form-field__input classified-request__textarea"
          value={values.description}
          onChange={(event) => onSetValue('description', event.target.value)}
          rows={6}
          maxLength={2000}
          aria-invalid={fieldErrors.description ? 'true' : undefined}
          required
        />
        {fieldErrors.description ? (
          <p className="form-field__error">{fieldErrors.description}</p>
        ) : (
          <p className="form-field__hint">
            حداقل ۱۰ نویسه؛ با یک خط خالی بین پاراگراف‌ها متن در صفحه آگهی بخش‌بندی می‌شود.
          </p>
        )}
      </div>

      <div className="classified-request__actions classified-request__full">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={onClose}
          disabled={submitting || imageUploading}
        >
          انصراف
        </button>
        <button
          type="submit"
          className="btn btn--primary"
          disabled={submitting || imageUploading}
        >
          {submitting ? 'در حال ثبت…' : imageUploading ? 'در حال آپلود تصویر…' : 'ثبت آگهی'}
        </button>
      </div>
    </form>
  )
}
