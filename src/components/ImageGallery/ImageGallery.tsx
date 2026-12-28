import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import ResponsiveImage from '@/components/ResponsiveImage/ResponsiveImage'
import { NEWS_COVER_SIZES } from '@/lib/responsiveImage'
import './ImageGallery.css'

export interface GalleryImageItem {
  url: string
  width?: number | null
  height?: number | null
}

interface ImageGalleryProps {
  images: GalleryImageItem[]
  alt: string
}

/**
 * گالری تعاملی چندتصویری برای صفحهٔ جزئیات آگهی متفرقه.
 * اگر فقط یک تصویر باشد، دقیقاً مثل تصویر ساده بدون کنترل اضافه رندر می‌شود.
 */
export default function ImageGallery({ images, alt }: ImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const safeIndex = activeIndex < images.length ? activeIndex : 0
  const current = images[safeIndex]

  if (!current) return null

  const multiple = images.length > 1
  const goPrev = () => setActiveIndex((idx) => (idx - 1 + images.length) % images.length)
  const goNext = () => setActiveIndex((idx) => (idx + 1) % images.length)

  return (
    <div className="image-gallery">
      <div className="image-gallery__stage">
        <ResponsiveImage
          src={current.url}
          alt={multiple ? `${alt} — تصویر ${safeIndex + 1} از ${images.length}` : alt}
          sizes={NEWS_COVER_SIZES}
          naturalWidth={current.width ?? undefined}
          width={current.width ?? 800}
          height={current.height ?? 450}
          priority
        />

        {multiple && (
          <>
            <button
              type="button"
              className="image-gallery__nav image-gallery__nav--prev"
              aria-label="تصویر قبلی"
              onClick={goPrev}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="image-gallery__nav image-gallery__nav--next"
              aria-label="تصویر بعدی"
              onClick={goNext}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <span className="image-gallery__counter" aria-live="polite">
              {safeIndex + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {multiple && (
        <div className="image-gallery__thumbs" role="group" aria-label="تصاویر آگهی">
          {images.map((img, index) => (
            <button
              key={img.url}
              type="button"
              className={`image-gallery__thumb${index === safeIndex ? ' is-active' : ''}`}
              aria-label={`نمایش تصویر ${index + 1}`}
              aria-pressed={index === safeIndex}
              onClick={() => setActiveIndex(index)}
            >
              <img
                src={img.url}
                alt=""
                width={96}
                height={72}
                loading="lazy"
                decoding="async"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
