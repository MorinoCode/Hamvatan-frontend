import { StrictMode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NewsDetailPage from '@/pages/NewsDetailPage/NewsDetailPage'
import { createQueryClient } from '@/lib/queryClient'
import type { NewsItem } from '@/types'

/**
 * بهداشت تصویر کاور خبر (LCP و CLS).
 *
 * کاور مهم‌ترین عنصر بصری صفحهٔ خبر و همان LCP است؛ سه چیز قفل می‌شود:
 *   ۱) متن جانشین از API می‌آید و در `alt` می‌نشیند (فرم پنل آن را الزامی
 *      می‌کند، ردیف‌های قدیمی بدون alt تزئینی می‌مانند)،
 *   ۲) width/height اسمی ۱۶:۹ همان قابی است که CSS رزرو می‌کند، پس تصویر
 *      بعد از بارگذاری چیدمان را نمی‌پرد،
 *   ۳) تصویر اول صفحه eager و با fetchpriority بالا بارگذاری می‌شود.
 */

const { fetchNewsItemMock, fetchNewsMock } = vi.hoisted(() => ({
  fetchNewsItemMock: vi.fn(),
  fetchNewsMock: vi.fn(),
}))

vi.mock('@/services/newsService', () => ({
  fetchNewsItem: fetchNewsItemMock,
  fetchNews: fetchNewsMock,
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))

const base: NewsItem = {
  id: 'n-1',
  slug: 'with-cover',
  title: 'خبر با تصویر کاور',
  body: ['پاراگراف اول.'],
  category: 'migration',
  publishedAt: '2026-11-20T09:00:00.000Z',
  image: '/api/media/news/cover.png',
}

function renderDetail() {
  return render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={['/news/with-cover']}>
          <Routes>
            <Route path="/news/:slug" element={<NewsDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  )
}

beforeEach(() => {
  fetchNewsMock.mockReset()
  fetchNewsMock.mockResolvedValue({ items: [], limit: 7, hasMore: false, nextCursor: null })
  fetchNewsItemMock.mockReset()
})

describe('تصویر کاور صفحهٔ خبر', () => {
  it('alt را از API می‌گیرد و قاب ۱۶:۹ را رزرو می‌کند', async () => {
    fetchNewsItemMock.mockResolvedValue({
      ...base,
      imageAlt: 'صف متقاضیان در ادارهٔ مهاجرت',
    })

    renderDetail()

    const image = await screen.findByRole('img')
    expect(image).toHaveAttribute('alt', 'صف متقاضیان در ادارهٔ مهاجرت')
    // ابعاد اسمی، همان کادری که CSS با aspect-ratio رزرو می‌کند → CLS صفر.
    expect(image).toHaveAttribute('width', '1200')
    expect(image).toHaveAttribute('height', '675')
    expect(image).toHaveAttribute('loading', 'eager')
    expect(image).toHaveAttribute('fetchpriority', 'high')
  })

  it('خبر قدیمی بدون alt تصویر تزئینی می‌ماند (تیتر دوبار خوانده نشود)', async () => {
    fetchNewsItemMock.mockResolvedValue(base)

    renderDetail()

    await screen.findByRole('heading', { level: 1 })
    // alt خالی یعنی role="presentation"؛ پس با نقش img پیدا نمی‌شود و باید
    // مستقیم همان عنصر کاور را دید.
    expect(document.querySelector('.news-detail__cover')).toHaveAttribute('alt', '')
  })

  it('خبر بدون کاور هیچ تصویری رندر نمی‌کند', async () => {
    fetchNewsItemMock.mockResolvedValue({ ...base, image: undefined, imageAlt: undefined })

    renderDetail()

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(document.querySelector('.news-detail__cover')).not.toBeInTheDocument()
  })
})
