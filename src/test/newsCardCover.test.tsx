import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import NewsCard from '@/components/NewsCard/NewsCard'
import { createQueryClient } from '@/lib/queryClient'
import { NEWS_CARD_SIZES, NEWS_FEATURED_SIZES } from '@/lib/responsiveImage'
import type { NewsItem } from '@/types'

// کارت فهرست خبر: کاور باید از همان `<picture>` چنداندازه بیاید، اما برخلاف
// صفحهٔ جزئیات تنبل و کم‌اولویت باشد (LCP فهرست نیست و نباید بایت هدر بخورد).
// هندلرهای پیش‌واکشی و دسته‌ها این‌جا موضوع آزمون نیستند و mock می‌شوند.

vi.mock('@/hooks/useNews', () => ({
  useNewsCategories: () => ({ data: [] }),
}))

vi.mock('@/hooks/useNewsDetailPrefetch', () => ({
  useNewsDetailPrefetch: () => ({ onHover: () => {}, onPress: () => {} }),
}))

const IMAGE = '/api/media/news/e6346c66-320e-4a0e-a700-33863eb30ee9.png'

const item: NewsItem = {
  id: 'n-1',
  slug: 'with-cover',
  title: 'خبر با تصویر کاور',
  excerpt: 'خلاصهٔ خبر.',
  category: 'migration',
  publishedAt: '2026-11-20T09:00:00.000Z',
  image: IMAGE,
  imageAlt: 'صف متقاضیان در ادارهٔ مهاجرت',
}

function renderCard(props: { item?: NewsItem; variant?: 'default' | 'featured' } = {}) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <NewsCard item={props.item ?? item} variant={props.variant} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('کاور کارت خبر', () => {
  it('کاور آپلودی را با srcset و sizes کارت رندر می‌کند', () => {
    const { container } = renderCard()

    const source = container.querySelector('source[type="image/avif"]')
    const image = container.querySelector('.news-card__media img') as HTMLImageElement

    expect(source).toHaveAttribute('srcset', expect.stringContaining(`${IMAGE.replace('.png', '')}-320.avif`))
    expect(source).toHaveAttribute('sizes', NEWS_CARD_SIZES)
    expect(image).toHaveAttribute('sizes', NEWS_CARD_SIZES)
    expect(image).toHaveAttribute('alt', 'صف متقاضیان در ادارهٔ مهاجرت')
    // ابعاد اسمی ۱۶:۹ همان قابی است که CSS رزرو می‌کند (CLS صفر).
    expect(image).toHaveAttribute('width', '1200')
    expect(image).toHaveAttribute('height', '675')
    // کاور فهرست LCP نیست: تنبل، بدون اولویت و بدون preload.
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image).toHaveAttribute('decoding', 'async')
    expect(image).not.toHaveAttribute('fetchpriority')
  })

  it('کارت ویژه کاور را به‌عنوان پس‌زمینهٔ کل کارت می‌گذارد، نه تصویر بالای متن', () => {
    const { container } = renderCard({ variant: 'featured' })

    // تصویر دیگر بالای متن نیست؛ لایهٔ پوشانندهٔ کارت است.
    expect(container.querySelector('.news-card__media')).not.toBeInTheDocument()

    const cover = container.querySelector('.news-card__cover')
    expect(cover).toHaveAttribute('aria-hidden', 'true')

    const image = cover?.querySelector('img') as HTMLImageElement
    expect(image).toHaveAttribute('sizes', NEWS_FEATURED_SIZES)
    expect(image).toHaveAttribute('src', IMAGE)
    // تصویر تزئینی است: alt خالی تا تیتر دوبار خوانده نشود.
    expect(image).toHaveAttribute('alt', '')
  })

  it('کارت ویژهٔ بدون کاور هیچ تصویری نمی‌گیرد تا آبی برند بماند', () => {
    const { container } = renderCard({
      variant: 'featured',
      item: { ...item, image: undefined, imageAlt: undefined },
    })

    expect(container.querySelector('.news-card--featured')).not.toBeNull()
    expect(container.querySelector('.news-card__cover')).not.toBeInTheDocument()
    expect(container.querySelector('img')).not.toBeInTheDocument()
  })

  it('لینک تصویر از ترتیب tab بیرون است (لینک عنوان همان مقصد را دارد)', () => {
    const { container } = renderCard()
    const media = container.querySelector('.news-card__media')
    expect(media).toHaveAttribute('tabindex', '-1')
    expect(media).toHaveAttribute('href', '/news/with-cover')
  })

  it('خبر بدون کاور هیچ تصویری رندر نمی‌کند', () => {
    const { container } = renderCard({ item: { ...item, image: undefined, imageAlt: undefined } })
    expect(container.querySelector('.news-card__media')).not.toBeInTheDocument()
    expect(container.querySelector('img')).not.toBeInTheDocument()
  })

  it('تصویر خارجی بدون srcset و دست‌نخورده می‌ماند', () => {
    const external = 'https://cdn.example.test/news/cover.png'
    const { container } = renderCard({ item: { ...item, image: external } })
    expect(container.querySelector('picture')).not.toBeInTheDocument()
    const image = container.querySelector('.news-card__media img')
    expect(image).toHaveAttribute('src', external)
    expect(image).not.toHaveAttribute('srcset')
  })
})
