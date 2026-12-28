import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ImageGallery from '@/components/ImageGallery/ImageGallery'
import MultiImageUploader from '@/components/MultiImageUploader/MultiImageUploader'

describe('Phase 4: ImageGallery و MultiImageUploader', () => {
  it('ImageGallery بین تصاویر جابه‌جا می‌شود و شمارنده را نشان می‌دهد', () => {
    render(
      <ImageGallery
        alt="آپارتمان دوخوابه"
        images={[
          { url: '/api/media/classifieds/11111111-1111-1111-1111-111111111111.webp', width: 800, height: 600 },
          { url: '/api/media/classifieds/22222222-2222-2222-2222-222222222222.webp', width: 800, height: 600 },
        ]}
      />,
    )

    expect(screen.getByText('1 / 2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'تصویر بعدی' }))
    expect(screen.getByText('2 / 2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'نمایش تصویر 1' }))
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
  })

  it('MultiImageUploader حذف تصویر و انتخاب تصویر اصلی را مدیریت می‌کند', () => {
    const onRemove = vi.fn()
    const onSetPrimary = vi.fn()
    render(
      <MultiImageUploader
        id="multi-test"
        images={[
          { url: '/api/media/classifieds/11111111-1111-1111-1111-111111111111.webp', width: 800, height: 600 },
          { url: '/api/media/classifieds/22222222-2222-2222-2222-222222222222.webp', width: 800, height: 600 },
        ]}
        uploading={false}
        onFilesSelected={vi.fn()}
        onRemove={onRemove}
        onSetPrimary={onSetPrimary}
      />,
    )

    expect(screen.getByText('تصویر اصلی')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /انتخاب تصویر 2 به‌عنوان تصویر اصلی/ }))
    expect(onSetPrimary).toHaveBeenCalledWith(1)

    fireEvent.click(screen.getByRole('button', { name: 'حذف تصویر 1' }))
    expect(onRemove).toHaveBeenCalledWith(0)
  })
})
