import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NewsDetailPage from '@/pages/NewsDetailPage/NewsDetailPage'
import type { NewsItem } from '@/types'

const { fetchNewsItemMock, fetchNewsMock, fetchNewsCategoriesMock } = vi.hoisted(() => ({
  fetchNewsItemMock: vi.fn(),
  fetchNewsMock: vi.fn(),
  fetchNewsCategoriesMock: vi.fn(),
}))

vi.mock('@/services/newsService', () => ({
  fetchNewsItem: fetchNewsItemMock,
  fetchNews: fetchNewsMock,
  fetchNewsCategories: fetchNewsCategoriesMock,
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))
vi.mock('@/services/reportsService', () => ({ submitContentReport: vi.fn() }))

const item: NewsItem = {
  id: 'n1',
  slug: 'demo',
  title: 'خبر فارسی',
  titleSv: 'Svensk titel',
  excerpt: 'لید فارسی',
  excerptSv: 'Svensk ingress',
  body: ['پاراگراف فارسی'],
  bodySv: ['Svensk stycke'],
  category: 'iran',
  publishedAt: '2026-01-01T00:00:00.000Z',
  readingTime: 3,
  source: 'TT',
  image: '/cover.jpg',
  imageAlt: 'کاور',
}

const related = Array.from({ length: 3 }, (_, index) => ({
  ...item,
  id: `r${index}`,
  slug: `related-${index}`,
  title: `مرتبط ${index}`,
  titleSv: undefined,
  bodySv: undefined,
  excerptSv: undefined,
}))

const page = (items: NewsItem[]) => ({
  items,
  limit: 20,
  hasMore: false,
  nextCursor: null,
})

function renderAt(path: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/news/:slug" element={<NewsDetailPage />} />
          <Route path="/news/:slug/sv" element={<NewsDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  fetchNewsItemMock.mockResolvedValue(item)
  fetchNewsMock.mockResolvedValue(page(related))
  fetchNewsCategoriesMock.mockResolvedValue([{ slug: 'iran', name: 'ایران' }])
})

describe('NewsDetailPage', () => {
  it('نسخهٔ فارسی: دسته، زمان مطالعه، منبع، کاور و لینک سوئدی را نشان می‌دهد', async () => {
    renderAt('/news/demo')
    expect(await screen.findByRole('heading', { name: 'خبر فارسی' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ایران' })).toBeInTheDocument()
    expect(screen.getByText('3 دقیقه مطالعه')).toBeInTheDocument()
    expect(screen.getByText(/منبع/)).toBeInTheDocument()
    expect(screen.getByRole('img')).toHaveAttribute('alt', 'کاور')
    expect(screen.getByRole('link', { name: 'Svensk version' })).toHaveAttribute(
      'href',
      '/news/demo/sv',
    )
    expect(await screen.findByText('مرتبط 0')).toBeInTheDocument()
    expect(screen.getByText('اخبار مرتبط')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /بیشتر از دستهٔ ایران/ })).toBeInTheDocument()
  })

  it('نسخهٔ سوئدی: تیتر/متن سوئدی، برچسب‌های فارسی و لینک برگشت', async () => {
    renderAt('/news/demo/sv')
    expect(await screen.findByRole('heading', { name: 'Svensk titel' })).toBeInTheDocument()
    expect(screen.getByText('Svensk stycke')).toBeInTheDocument()
    expect(screen.getByText('3 min läsning')).toBeInTheDocument()
    expect(screen.getByText(/Källa/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'نسخهٔ فارسی' })).toHaveAttribute('href', '/news/demo')
  })

  it('نسخهٔ سوئدی ناقص به فارسی هدایت می‌شود', async () => {
    fetchNewsItemMock.mockResolvedValue({ ...item, titleSv: '', bodySv: [] })
    renderAt('/news/demo/sv')
    expect(await screen.findByRole('heading', { name: 'خبر فارسی' })).toBeInTheDocument()
    expect(screen.queryByText('Svensk stycke')).not.toBeInTheDocument()
  })

  it('بدون دسته/منبع/زمان/تصویر/بدنه هم رندر می‌شود', async () => {
    fetchNewsCategoriesMock.mockResolvedValue([])
    fetchNewsMock.mockResolvedValue(page([{ ...related[0]!, category: 'other' }]))
    fetchNewsItemMock.mockResolvedValue({
      ...item,
      titleSv: undefined,
      excerptSv: undefined,
      bodySv: undefined,
      body: undefined,
      readingTime: undefined,
      source: undefined,
      image: undefined,
      imageAlt: undefined,
    })
    renderAt('/news/demo')
    expect(await screen.findByRole('heading', { name: 'خبر فارسی' })).toBeInTheDocument()
    expect(screen.queryByText(/دقیقه مطالعه/)).not.toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByText(/منبع/)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'ایران' })).not.toBeInTheDocument()
  })

  it('با دسته ولی بدون خبر مرتبط، بخش «تازه‌ترین اخبار» بدون فهرست می‌ماند', async () => {
    fetchNewsMock.mockResolvedValue(page([]))
    renderAt('/news/demo')
    expect(await screen.findByRole('heading', { name: 'خبر فارسی' })).toBeInTheDocument()
    expect(screen.getByText('تازه‌ترین اخبار')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /بیشتر از دستهٔ ایران/ })).toBeInTheDocument()
  })

  it('با خبر مرتبط کم و تازه‌ترین‌های تکمیلی، هر دو فهرست و زیرعنوان را نشان می‌دهد', async () => {
    let call = 0
    fetchNewsMock.mockImplementation(async () => {
      call += 1
      if (call === 1) return page([related[0]!])
      return page([
        related[0]!,
        { ...related[1]!, id: 'o1', slug: 'o1', category: 'rules', title: 'تازه یک' },
        { ...related[2]!, id: 'o2', slug: 'o2', category: 'economy', title: 'تازه دو' },
      ])
    })
    renderAt('/news/demo')
    expect(await screen.findByText('مرتبط 0')).toBeInTheDocument()
    expect(await screen.findByText('تازه یک')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'تازه‌ترین اخبار' })).toBeInTheDocument()
  })

  it('خبر ناموجود پیام ۴۰۴ و لینک بازگشت دارد', async () => {
    fetchNewsItemMock.mockResolvedValue(null)
    fetchNewsMock.mockResolvedValue(page([]))
    renderAt('/news/missing')
    expect(await screen.findByText('این خبر پیدا نشد')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'بازگشت به فهرست اخبار' })).toBeInTheDocument()
    expect(document.title).toContain('خبر پیدا نشد')
  })

  it('در حال دریافت لودر نشان می‌دهد', () => {
    fetchNewsItemMock.mockReturnValue(new Promise(() => {}))
    fetchNewsMock.mockReturnValue(new Promise(() => {}))
    renderAt('/news/demo')
    expect(screen.getByText('در حال دریافت خبر…')).toBeInTheDocument()
  })
})
