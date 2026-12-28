import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import AdRequestForm from '@/components/AdRequestForm/AdRequestForm'
import BusinessCard from '@/components/BusinessCard/BusinessCard'
import ChatWidget from '@/components/ChatWidget/ChatWidget'
import ClassifiedAdRequestForm from '@/components/ClassifiedAdRequestForm/ClassifiedAdRequestForm'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import JobAdRequestForm from '@/components/JobAdRequestForm/JobAdRequestForm'
import JobCard from '@/components/JobCard/JobCard'
import NewsCard from '@/components/NewsCard/NewsCard'
import ReportContent from '@/components/ReportContent/ReportContent'
import { createQueryClient } from '@/lib/queryClient'
import type { Business, Classified, Job, NewsItem } from '@/types'
import { axe } from './a11y'

// نگهبان axe روی سطح پرخطر: فرم‌های عمومی (تبلیغ، ثبت آگهی، گزارش تخلف) و
// کارت‌های تصویری/فهرست. این تست‌ها رگرسیون برچسب، نقش، نام قابل‌دسترس و
// aria-* را پیش از کاربر می‌گیرند؛ بررسی‌های وابسته به چیدمان (کنتراست) در
// سناریوی مرورگری `ui/scenarios/a11y.mjs` انجام می‌شود.
//
// وابستگی‌های شبکه‌ای/پیش‌واکشی mock می‌شوند تا DOM همان چیزی باشد که کاربر
// می‌بیند، بدون درخواست واقعی.

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'u-1', email: 'u@example.se', displayName: 'کاربر', role: 'user', emailVerified: true, createdAt: '2026-01-01' },
    isLoading: false,
  }),
}))
vi.mock('@/hooks/useNews', () => ({
  useNewsCategories: () => ({ data: [] }),
}))
vi.mock('@/hooks/useNewsDetailPrefetch', () => ({
  useNewsDetailPrefetch: () => ({ onHover: () => {}, onPress: () => {} }),
}))
vi.mock('@/hooks/useJobDetailPrefetch', () => ({
  useJobDetailPrefetch: () => ({ onHover: () => {}, onPress: () => {} }),
}))
vi.mock('@/hooks/useClassifiedDetailPrefetch', () => ({
  useClassifiedDetailPrefetch: () => ({ onHover: () => {}, onPress: () => {} }),
}))
vi.mock('@/hooks/useBusinessDetailPrefetch', () => ({
  useBusinessDetailPrefetch: () => ({ onHover: () => {}, onPress: () => {} }),
}))
vi.mock('@/services/reportsService', () => ({
  submitContentReport: vi.fn(),
}))
vi.mock('@/services/chatService', () => ({
  fetchChatAvailability: vi.fn(() => Promise.resolve({ enabled: false })),
  sendChatMessage: vi.fn(),
}))

function renderWithProviders(ui: React.ReactNode, path = '/') {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

const news: NewsItem = {
  id: 'n-1',
  slug: 'demo-news',
  title: 'خبر آزمایشی برای بررسی دسترسی‌پذیری کارت',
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

const business: Business = {
  id: 3,
  slug: 'demo-business',
  name: 'کافهٔ آزمایشی',
  category: 'food',
  cityLabel: 'استکهلم',
  categoryLabel: 'رستوران و کافه',
}

describe('axe روی فرم‌های عمومی', () => {
  it('فرم درخواست تبلیغ: برچسب همهٔ فیلدها و ساختار فرم درست است', async () => {
    const { container } = renderWithProviders(<AdRequestForm />, '/advertise')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('فرم درخواست تبلیغ بعد از خطاهای فیلد هم violation ندارد', async () => {
    const { container } = renderWithProviders(<AdRequestForm />, '/advertise')
    fireEvent.click(screen.getByRole('button', { name: /ارسال درخواست/ }))

    expect(await screen.findByText('نام شرکت را وارد کنید')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('فرم گزارش تخلف (باز) نقش/برچسب/خطای فیلد را درست نشان می‌دهد', async () => {
    const { container } = renderWithProviders(
      <ReportContent targetType="news" targetId="42" targetTitle="خبر آزمون" />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'گزارش این محتوا' }))
    expect(await screen.findByRole('heading', { name: 'گزارش تخلف' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('دلیل گزارش'), { target: { value: 'other' } })
    fireEvent.click(screen.getByRole('button', { name: 'ارسال گزارش' }))
    expect(await screen.findByText('برای «سایر»، توضیح کوتاهی بنویسید')).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('دیالوگ درخواست ثبت آگهی کاری: عنوان، بستن و فیلدها نام قابل‌دسترس دارند', async () => {
    renderWithProviders(<JobAdRequestForm />, '/jobs')
    fireEvent.click(screen.getAllByRole('button')[0])

    const dialog = await screen.findByRole('dialog')
    expect(await axe(dialog)).toHaveNoViolations()
  })

  it('دیالوگ درخواست آگهی متفرقه violation ندارد', async () => {
    renderWithProviders(<ClassifiedAdRequestForm />, '/classifieds')
    fireEvent.click(screen.getAllByRole('button')[0])

    const dialog = await screen.findByRole('dialog')
    expect(await axe(dialog)).toHaveNoViolations()
  })
})

describe('axe روی کارت‌ها و ویجت گفتگو', () => {
  it('کارت خبر با کاور', async () => {
    const { container } = renderWithProviders(<NewsCard item={news} />, '/news')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('کارت آگهی کاری', async () => {
    const { container } = renderWithProviders(<JobCard job={job} />, '/jobs')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('کارت آگهی متفرقه', async () => {
    const { container } = renderWithProviders(<ClassifiedCard item={classified} />, '/classifieds')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('کارت کسب‌وکار', async () => {
    const { container } = renderWithProviders(<BusinessCard business={business} />, '/businesses')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('دکمهٔ شناور دستیار سایت نام قابل‌دسترس دارد', async () => {
    const { container } = renderWithProviders(<ChatWidget />)
    expect(screen.getByRole('button')).toHaveAccessibleName()
    expect(await axe(container)).toHaveNoViolations()
  })
})
