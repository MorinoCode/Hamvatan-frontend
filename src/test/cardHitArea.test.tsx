import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import JobCard from '@/components/JobCard/JobCard'
import NewsCard from '@/components/NewsCard/NewsCard'
import { createQueryClient } from '@/lib/queryClient'
import type { Classified, Job, NewsItem } from '@/types'

// «کل کارت کلیک‌پذیر» در دسکتاپ با یک لینک نامرئی هم‌مقصد انجام می‌شود که CSS
// فقط از ۹۰۱px به بالا نشانش می‌دهد. این تست خود لینک و مقصدش را قفل می‌کند
// (نمایش/پنهان‌شدنش کار CSS است و در مرورگر سنجیده می‌شود).
vi.mock('@/hooks/useNews', () => ({ useNewsCategories: () => ({ data: [] }) }))
vi.mock('@/hooks/useNewsDetailPrefetch', () => ({
  useNewsDetailPrefetch: () => ({ onHover: () => {}, onPress: () => {} }),
}))
vi.mock('@/hooks/useJobDetailPrefetch', () => ({
  useJobDetailPrefetch: () => ({ onHover: () => {}, onPress: () => {} }),
}))
vi.mock('@/hooks/useClassifiedDetailPrefetch', () => ({
  useClassifiedDetailPrefetch: () => ({ onHover: () => {}, onPress: () => {} }),
}))

const news: NewsItem = {
  id: 'n-1',
  slug: 'demo-news',
  title: 'خبر آزمایشی برای لینک کل کارت',
  excerpt: 'خلاصهٔ کوتاه خبر آزمایشی.',
  category: 'migration',
  publishedAt: '2026-10-01T08:00:00.000Z',
}

const job: Job = {
  id: 1,
  slug: 'demo-job',
  title: 'برنامه‌نویس ارشد',
  company: 'شرکت آزمایشی',
  category: 'it',
  type: 'full_time',
  city: 'stockholm',
  publishedAt: '2026-10-01T08:00:00.000Z',
}

const classified: Classified = {
  id: 2,
  slug: 'demo-classified',
  title: 'مبل دست دوم',
  category: 'home',
  city: 'stockholm',
  publishedAt: '2026-10-01T08:00:00.000Z',
}

function renderCard(ui: React.ReactNode, path: string) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

function hitArea(container: HTMLElement): HTMLAnchorElement {
  const link = container.querySelector<HTMLAnchorElement>('.card-hit-area')
  if (!link) throw new Error('لینک کل کارت پیدا نشد')
  return link
}

describe('لینک نامرئی کل کارت', () => {
  it('کارت خبر، آگهی کاری و آگهی متفرقه هر سه به صفحهٔ جزئیات خودشان لینک دارند', () => {
    const newsCard = renderCard(<NewsCard item={news} />, '/news')
    expect(hitArea(newsCard.container).getAttribute('href')).toBe('/news/demo-news')

    const jobCard = renderCard(<JobCard job={job} />, '/jobs')
    expect(hitArea(jobCard.container).getAttribute('href')).toBe('/jobs/demo-job')

    const classifiedCard = renderCard(<ClassifiedCard item={classified} />, '/classifieds')
    expect(hitArea(classifiedCard.container).getAttribute('href')).toBe(
      '/classifieds/demo-classified',
    )
  })

  it('لینک تکراری است و از صفحه‌خوان/ترتیب tab بیرون نمی‌ماند', () => {
    const { container } = renderCard(<NewsCard item={news} variant="featured" />, '/news')
    const link = hitArea(container)
    expect(link.getAttribute('aria-hidden')).toBe('true')
    expect(link.getAttribute('tabindex')).toBe('-1')
    // هم‌مقصد با لینک تیتر است، نه یک مقصد سوم.
    expect(link.getAttribute('href')).toBe(
      container.querySelector('.news-card__title a')?.getAttribute('href'),
    )
  })

  it('قاب پایهٔ کارت خبر position: relative دارد تا .card-hit-area روی کل صفحه نشت نکند', () => {
    const newsCardCss = readFileSync(
      resolve(process.cwd(), 'src/components/NewsCard/NewsCard.css'),
      'utf8',
    )
    const baseRule = newsCardCss.match(/\.news-card\s*\{[^}]*\}/)
    expect(baseRule?.[0]).toMatch(/position\s*:\s*relative\s*;/)
  })
})
