import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import JobDetailPage from '@/pages/JobDetailPage/JobDetailPage'
import ClassifiedDetailPage from '@/pages/ClassifiedDetailPage/ClassifiedDetailPage'
import { jobKeys } from '@/hooks/useJobs'
import { classifiedKeys } from '@/hooks/useClassifieds'
import { ApiError } from '@/services/apiClient'
import type { Classified, Job } from '@/types'

const { fetchJobItemMock, fetchSimilarJobsMock, fetchClassifiedItemMock, fetchSimilarClassifiedsMock } =
  vi.hoisted(() => ({
    fetchJobItemMock: vi.fn(),
    fetchSimilarJobsMock: vi.fn(),
    fetchClassifiedItemMock: vi.fn(),
    fetchSimilarClassifiedsMock: vi.fn(),
  }))

vi.mock('@/services/jobsService', () => ({
  fetchJobItem: fetchJobItemMock,
  fetchSimilarJobs: fetchSimilarJobsMock,
  fetchJobs: vi.fn(),
}))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifiedItem: fetchClassifiedItemMock,
  fetchSimilarClassifieds: fetchSimilarClassifiedsMock,
  fetchClassifieds: vi.fn(),
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))
vi.mock('@/services/reportsService', () => ({ submitContentReport: vi.fn() }))

const job: Job = {
  id: 'j1',
  slug: 'j1',
  title: 'برنامه‌نویس',
  company: 'شرکت نمونه',
  category: 'it',
  type: 'full-time',
  city: 'Stockholm',
  salary: '40000 kr',
  languages: ['فارسی', 'سوئدی'],
  publishedAt: '2026-01-01T00:00:00.000Z',
  description: 'پاراگراف اول\n\nپاراگراف دوم',
  applyUrl: 'https://example.se/apply',
}

const classified: Classified = {
  id: 'c1',
  slug: 'c1',
  title: 'دوچرخه',
  category: 'market',
  city: 'Uppsala',
  price: '500 kr',
  publishedAt: '2026-01-01T00:00:00.000Z',
  description: 'توضیح اول\n\nتوضیح دوم',
  contactName: 'علی',
  contactPhone: '070123',
  contactEmail: 'a@b.se',
}

function client() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

function renderJob(qc = client()) {
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/jobs/j1']}>
        <Routes>
          <Route path="/jobs/:slug" element={<JobDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return qc
}

function renderClassified(qc = client()) {
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/classifieds/c1']}>
        <Routes>
          <Route path="/classifieds/:slug" element={<ClassifiedDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return qc
}

beforeEach(() => {
  vi.clearAllMocks()
  fetchJobItemMock.mockResolvedValue(job)
  fetchSimilarJobsMock.mockResolvedValue([{ ...job, id: 'j2', slug: 'j2', title: 'شغل مشابه' }])
  fetchClassifiedItemMock.mockResolvedValue(classified)
  fetchSimilarClassifiedsMock.mockResolvedValue([
    { ...classified, id: 'c2', slug: 'c2', title: 'آگهی مشابه' },
  ])
})

describe('JobDetailPage', () => {
  it('جزئیات کامل، زبان‌ها، مشابه‌ها و لینک درخواست را نشان می‌دهد', async () => {
    renderJob()
    expect(await screen.findByRole('heading', { name: 'برنامه‌نویس' })).toBeInTheDocument()
    expect(screen.getByText('پاراگراف اول')).toBeInTheDocument()
    expect(screen.getByText('پاراگراف دوم')).toBeInTheDocument()
    expect(screen.getByText('فارسی · سوئدی')).toBeInTheDocument()
    expect(await screen.findByText('شغل مشابه')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /ارسال درخواست/ })).toHaveAttribute(
      'href',
      'https://example.se/apply',
    )
    expect(screen.getAllByText('40000 kr').length).toBeGreaterThan(0)
  })

  it('applyUrl با پروتکل ناامن href نمی‌شود و به ایمیل برمی‌گردد', async () => {
    fetchJobItemMock.mockResolvedValue({
      ...job,
      // eslint-disable-next-line no-script-url
      applyUrl: 'javascript:alert(1)',
      contactEmail: 'hr@example.se',
    })
    fetchSimilarJobsMock.mockResolvedValue([])
    renderJob()
    const link = await screen.findByRole('link', { name: 'ارسال درخواست با ایمیل' })
    expect(link).toHaveAttribute('href', 'mailto:hr%40example.se')
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull()
    // ایمیل آگهی‌دهنده در کارت مشخصات هم مستقیم قابل‌کلیک است.
    expect(screen.getByRole('link', { name: 'hr@example.se' })).toHaveAttribute(
      'href',
      'mailto:hr%40example.se',
    )
  })

  it('تلفن اختیاری آگهی‌دهنده در کارت مشخصات با لینک tel نمایش داده می‌شود', async () => {
    fetchJobItemMock.mockResolvedValue({ ...job, contactPhone: '+46701234567' })
    fetchSimilarJobsMock.mockResolvedValue([])
    renderJob()
    const phone = await screen.findByRole('link', { name: '+46701234567' })
    expect(phone).toHaveAttribute('href', 'tel:+46701234567')
  })

  it('بدون حقوق، زبان و درخواست، به ایمیل و مقادیر جایگزین برمی‌گردد', async () => {
    fetchJobItemMock.mockResolvedValue({
      ...job,
      salary: undefined,
      languages: [],
      applyUrl: undefined,
      description: '',
      contactEmail: 'hr@example.se',
      city: undefined,
      type: 'unknown',
    })
    fetchSimilarJobsMock.mockResolvedValue([])
    renderJob()
    expect(await screen.findByText('توافقی')).toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.queryByText('زبان مورد نیاز')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ارسال درخواست با ایمیل' })).toHaveAttribute(
      'href',
      'mailto:hr%40example.se',
    )
  })

  it('بدون هیچ راه درخواستی فقط بازگشت دارد', async () => {
    fetchJobItemMock.mockResolvedValue({ ...job, applyUrl: undefined, contactEmail: undefined })
    renderJob()
    expect(await screen.findByRole('heading', { name: 'برنامه‌نویس' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /ارسال درخواست/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'بازگشت به آگهی‌های کاری' })).toBeInTheDocument()

    // «گزارش این محتوا» یک دکمهٔ هم‌ردیف با بقیهٔ دکمه‌هاست، نه لینک زیرخط‌دار
    // جدا بالای ردیف.
    const report = screen.getByRole('button', { name: 'گزارش این محتوا' })
    expect(report).toHaveClass('btn', 'btn--ghost')
    expect(report.closest('.job-detail__actions')).not.toBeNull()
  })

  it('آگهی ناموجود پیام ۴۰۴ دارد', async () => {
    fetchJobItemMock.mockResolvedValue(null)
    fetchSimilarJobsMock.mockResolvedValue([])
    renderJob()
    expect(await screen.findByText('این آگهی پیدا نشد')).toBeInTheDocument()
  })

  it('خطای ۴۱۰ صفحهٔ منقضی با آگهی‌های مشابه نشان می‌دهد', async () => {
    fetchJobItemMock.mockRejectedValue(
      new ApiError('expired', {
        status: 410,
        details: { kind: 'job', id: 'j1', title: 'برنامه‌نویس', category: 'it', expiredAt: null },
      } as never),
    )
    renderJob()
    expect(await screen.findByText(/دیگر روی سایت فعال نیست/)).toBeInTheDocument()
    expect(document.title).toContain('منقضی')
  })

  it('آگهی منقضی بدون دسته لینک فهرست کامل می‌دهد', async () => {
    fetchJobItemMock.mockRejectedValue(
      new ApiError('expired', {
        status: 410,
        details: { kind: 'job', id: 'j1', title: 'بدون دسته', category: '', expiredAt: null },
      } as never),
    )
    renderJob()
    expect(await screen.findByText(/بدون دسته/)).toBeInTheDocument()
  })

  it('بستهٔ منقضی کش‌شده حتی با خطای غیر ۴۱۰ استفاده می‌شود', async () => {
    const qc = client()
    qc.setQueryData(jobKeys.expired('j1'), {
      details: { kind: 'job', id: 'j1', title: 'کش‌شده', category: 'it', expiredAt: null },
      similar: [{ ...job, id: 'j9', slug: 'j9', title: 'مشابه کش' }],
    })
    fetchJobItemMock.mockRejectedValue(new Error('network'))
    fetchSimilarJobsMock.mockReturnValue(new Promise(() => {}))
    renderJob(qc)
    expect(await screen.findByText(/کش‌شده/)).toBeInTheDocument()
    expect(await screen.findByText('مشابه کش')).toBeInTheDocument()
  })

  it('در حال دریافت لودر نشان می‌دهد', () => {
    fetchJobItemMock.mockReturnValue(new Promise(() => {}))
    fetchSimilarJobsMock.mockReturnValue(new Promise(() => {}))
    renderJob()
    expect(screen.getByText('در حال دریافت آگهی…')).toBeInTheDocument()
  })

  it('بدون slug (رندر خارج از مسیر) آگهی را پیدا نمی‌کند', async () => {
    fetchJobItemMock.mockResolvedValue(null)
    fetchSimilarJobsMock.mockReturnValue(new Promise(() => {}))
    render(
      <QueryClientProvider client={client()}>
        <MemoryRouter>
          <JobDetailPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('این آگهی پیدا نشد')).toBeInTheDocument()
  })

  it('بدون توضیحات هم رندر می‌شود', async () => {
    fetchJobItemMock.mockResolvedValue({ ...job, description: undefined })
    fetchSimilarJobsMock.mockReturnValue(new Promise(() => {}))
    renderJob()
    expect(await screen.findByRole('heading', { name: 'برنامه‌نویس' })).toBeInTheDocument()
  })
})

describe('ClassifiedDetailPage', () => {
  it('جزئیات کامل، تماس، مشابه‌ها و قیمت را نشان می‌دهد', async () => {
    renderClassified()
    expect(await screen.findByRole('heading', { name: 'دوچرخه' })).toBeInTheDocument()
    expect(screen.getByText('توضیح اول')).toBeInTheDocument()
    expect(screen.getAllByText('500 kr').length).toBeGreaterThan(0)
    expect(screen.getByText('علی')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '070123' })).toHaveAttribute('href', 'tel:070123')
    expect(screen.getByRole('link', { name: 'a@b.se' })).toHaveAttribute('href', 'mailto:a%40b.se')
    expect(await screen.findByText('آگهی مشابه')).toBeInTheDocument()
  })

  it('بدون تماس، قیمت و شهر مقادیر جایگزین دارد', async () => {
    fetchClassifiedItemMock.mockResolvedValue({
      ...classified,
      price: undefined,
      city: undefined,
      contactName: undefined,
      contactPhone: undefined,
      contactEmail: undefined,
      description: '',
    })
    fetchSimilarClassifiedsMock.mockResolvedValue([])
    renderClassified()
    expect(await screen.findByRole('heading', { name: 'دوچرخه' })).toBeInTheDocument()
    expect(screen.getByText('راه تماس مستقیمی برای این آگهی ثبت نشده است.')).toBeInTheDocument()
    expect(screen.queryByText('500 kr')).not.toBeInTheDocument()
  })

  it('آگهی ناموجود پیام ۴۰۴ دارد', async () => {
    fetchClassifiedItemMock.mockResolvedValue(null)
    fetchSimilarClassifiedsMock.mockResolvedValue([])
    renderClassified()
    expect(await screen.findByText('این آگهی پیدا نشد')).toBeInTheDocument()
  })

  it('خطای ۴۱۰ صفحهٔ منقضی نشان می‌دهد', async () => {
    fetchClassifiedItemMock.mockRejectedValue(
      new ApiError('expired', {
        status: 410,
        details: { kind: 'classified', id: 'c1', title: 'دوچرخه', category: 'market', expiredAt: null },
      } as never),
    )
    renderClassified()
    expect(await screen.findByText(/دیگر روی سایت فعال نیست/)).toBeInTheDocument()
  })

  it('بستهٔ منقضی کش‌شده با خطای غیر ۴۱۰ استفاده می‌شود', async () => {
    const qc = client()
    qc.setQueryData(classifiedKeys.expired('c1'), {
      details: { kind: 'classified', id: 'c1', title: 'کش آگهی', category: 'market', expiredAt: null },
      similar: [],
    })
    fetchClassifiedItemMock.mockRejectedValue(new Error('network'))
    fetchSimilarClassifiedsMock.mockResolvedValue([])
    renderClassified(qc)
    expect(await screen.findByText(/کش آگهی/)).toBeInTheDocument()
  })

  it('در حال دریافت لودر نشان می‌دهد', () => {
    fetchClassifiedItemMock.mockReturnValue(new Promise(() => {}))
    fetchSimilarClassifiedsMock.mockReturnValue(new Promise(() => {}))
    renderClassified()
    expect(screen.getByText('در حال دریافت آگهی…')).toBeInTheDocument()
  })

  it('رندر خارج از مسیر (بدون slug) آگهی را پیدا نمی‌کند', async () => {
    fetchClassifiedItemMock.mockResolvedValue(null)
    fetchSimilarClassifiedsMock.mockReturnValue(new Promise(() => {}))
    render(
      <QueryClientProvider client={client()}>
        <MemoryRouter>
          <ClassifiedDetailPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('این آگهی پیدا نشد')).toBeInTheDocument()
  })

  it('با مشابه‌های در حال دریافت و توضیح undefined رندر می‌شود', async () => {
    fetchClassifiedItemMock.mockResolvedValue({ ...classified, description: undefined })
    fetchSimilarClassifiedsMock.mockReturnValue(new Promise(() => {}))
    renderClassified()
    expect(await screen.findByRole('heading', { name: 'دوچرخه' })).toBeInTheDocument()
    expect(screen.queryByText('آگهی‌های مشابه')).not.toBeInTheDocument()
  })
})
