import type { ChangeEvent } from 'react'
import { ImagePlus, Star, X } from 'lucide-react'
import type { ListingFormImage } from '@/lib/listingForm'
import './MultiImageUploader.css'

export const MAX_LISTING_IMAGES = 6

interface MultiImageUploaderProps {
  id: string
  images: ListingFormImage[]
  uploading: boolean
  error?: string
  onFilesSelected: (files: FileList) => void
  onRemove: (index: number) => void
  onSetPrimary: (index: number) => void
}

export default function MultiImageUploader({
  id,
  images,
  uploading,
  error,
  onFilesSelected,
  onRemove,
  onSetPrimary,
}: MultiImageUploaderProps) {
  const remaining = Math.max(0, MAX_LISTING_IMAGES - images.length)

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (files && files.length > 0) {
      onFilesSelected(files)
    }
    event.target.value = ''
  }

  return (
    <div className="form-field multi-uploader">
      <label className="form-field__label" htmlFor={id}>
        تصویر آگهی (اختیاری)
      </label>

      {images.length > 0 && (
        <div className="multi-uploader__grid">
          {images.map((img, index) => (
            <div key={img.url} className="multi-uploader__item">
              <img
                src={img.url}
                alt={index === 0 ? 'پیش‌نمایش تصویر آگهی' : `تصویر ${index + 1} آگهی`}
                width={160}
                height={120}
                loading="lazy"
                decoding="async"
              />
              {index === 0 ? (
                <span className="multi-uploader__badge">تصویر اصلی</span>
              ) : (
                <button
                  type="button"
                  className="multi-uploader__action multi-uploader__action--primary"
                  aria-label={`انتخاب تصویر ${index + 1} به‌عنوان تصویر اصلی`}
                  title="انتخاب به‌عنوان تصویر اصلی"
                  onClick={() => onSetPrimary(index)}
                >
                  <Star size={14} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                className="multi-uploader__action multi-uploader__action--remove"
                aria-label={images.length === 1 ? 'حذف تصویر' : `حذف تصویر ${index + 1}`}
                title="حذف تصویر"
                onClick={() => onRemove(index)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {remaining > 0 && (
        <>
          <label className="postad-upload" htmlFor={id}>
            <ImagePlus size={24} aria-hidden="true" />
            <span className="postad-upload__title">
              {uploading
                ? 'در حال آپلود…'
                : images.length > 0
                  ? `افزودن تصویر (${images.length} از ${MAX_LISTING_IMAGES})`
                  : 'انتخاب تصویر'}
            </span>
            <span className="postad-upload__hint">JPG، PNG یا WebP — حداکثر ۲ مگابایت برای هر تصویر</span>
          </label>
          <input
            className="postad-upload__input"
            type="file"
            id={id}
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleChange}
            disabled={uploading}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </>
      )}

      {error && (
        <p className="form-field__error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}
