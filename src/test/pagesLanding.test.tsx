import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/lib/queryClient'
import HomePage from '@/pages/HomePage/HomePage'
import JobsCityPage from '@/pages/JobsCityPage/JobsCityPage'
import BusinessesCityPage from '@/pages/BusinessesCityPage/BusinessesCityPage'
import BusinessDetailPage from '@/pages/BusinessDetailPage/BusinessDetailPage'
import AlertManagePage from '@/pages/AlertManagePage/AlertManagePage'
import AdRequestStatusPage from '@/pages/AdRequestStatusPage/AdRequestStatusPage'
import AdvertisePage from '@/pages/AdvertisePage/AdvertisePage'
import HomeHero from '@/components/HomeHero/HomeHero'
import type { Business, Classified, Job, NewsItem } from '@/types'

const {
  fetchNewsMock,
  fetchJobsMock,
  fetchClassifiedsMock,
  fetchBusinessesMock,
  fetchBusinessItemMock,
  fetchAdsBoardMock,
  fetchSavedAlertMock,
  unsubscribeSavedAlertMock,
  fetchAdRequestStatusMock,
} = vi.hoisted(() => ({
  fetchNewsMock: vi.fn(),
  fetchJobsMock: vi.fn(),
  fetchClassifiedsMock: vi.fn(),
  fetchBusinessesMock: vi.fn(),
  fetchBusinessItemMock: vi.fn(),
  fetchAdsBoardMock: vi.fn(),
  fetchSavedAlertMock: vi.fn(),
  unsubscribeSavedAlertMock: vi.fn(),
  fetchAdRequestStatusMock: vi.fn(),
}))

vi.mock('@/services/newsService', () => ({
  fetchNews: fetchNewsMock,
  fetchNewsItem: vi.fn(),
  fetchNewsCategories: vi.fn(async () => []),
}))
vi.mock('@/services/jobsService', () => ({
  fetchJobs: fetchJobsMock,
  fetchJobItem: vi.fn(),
  fetchSimilarJobs: vi.fn(),
}))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: fetchClassifiedsMock,
  fetchClassifiedItem: vi.fn(),
}))
vi.mock('@/services/businessesService', () => ({
  fetchBusinesses: fetchBusinessesMock,
  fetchBusinessItem: fetchBusinessItemMock,
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: fetchAdsBoardMock,
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))
vi.mock('@/services/alertsService', () => ({
  fetchSavedAlert: fetchSavedAlertMock,
  unsubscribeSavedAlert: unsubscribeSavedAlertMock,
}))
vi.mock('@/services/adRequestsService', () => ({
  fetchAdRequestStatus: fetchAdRequestStatusMock,
  createAdRequest: vi.fn(),
}))

const news: NewsItem = {
  id: 'n1',
  slug: 'n1',
  title: 'خبر اصلی',
  excerpt: 'خلاصه خبر',
  category: 'sweden',
  publishedAt: '2026-02-01T00:00:00.000Z',
}
const secondNews: NewsItem = { ...news, id: 'n2', slug: 'n2', title: 'خبر دوم' }
const job: Job = {
  id: 'j1',
  slug: 'j1',
  title: 'شغل تست',
  company: 'شرکت تست',
  category: 'it',
  type: 'full-time',
  publishedAt: '2026-02-01T00:00:00.000Z',
}
const classified: Classified = {
  id: 'c1',
  slug: 'c1',
  title: 'آگهی تست',
  category: 'market',
  publishedAt: '2026-02-01T00:00:00.000Z',
}

const business: Business = {
  id: 'b1',
  slug: 'demo-business',
  name: 'کسب‌وکار نمونه',
  category: 'services',
  categoryLabel: 'خدمات',
  cityLabel: 'استکهلم',
  tagline: 'شعار کوتاه',
  description: ['پاراگراف اول', 'پاراگراف دوم'],
  isVerified: true,
  websiteUrl: 'https://example.se',
  contactEmail: 'info@example.se',
  contactPhone: '070123',
  logoUrl: '/logo.png',
  publishedAt: '2026-01-01T00:00:00.000Z',
}

type Page = { items: unknown[]; limit: number; hasMore: boolean; nextCursor: string | null; total?: number }
const page = (items: unknown[], extra: Partial<Page> = {}): Page => ({
  items,
  limit: 20,
  hasMore: false,
  nextCursor: null,
  ...extra,
})

function renderAt(path: string, ui: React.ReactNode) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

const savedAlert = {
  kind: 'job' as const,
  categorySlug: 'it',
  categoryLabel: 'فناوری اطلاعات',
  q: 'برنامه‌نویس',
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
  lastNotifiedAt: null,
}

const adRequest = {
  advertiserName: 'تبلیغ‌دهنده',
  title: 'بنر صفحه اصلی',
  message: 'پیام',
  status: 'pending' as const,
  reviewNote: '',
  rejectionReason: '',
  placementLabel: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  reviewedAt: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  fetchAdsBoardMock.mockResolvedValue({})
  fetchNewsMock.mockResolvedValue(page([news, secondNews]))
  fetchJobsMock.mockResolvedValue(page([job]))
  fetchClassifiedsMock.mockResolvedValue(page([classified]))
  fetchBusinessesMock.mockResolvedValue(page([business]))
  fetchBusinessItemMock.mockResolvedValue(business)
  fetchSavedAlertMock.mockResolvedValue(savedAlert)
  unsubscribeSavedAlertMock.mockResolvedValue(undefined)
  fetchAdRequestStatusMock.mockResolvedValue(adRequest)
})

describe('HomePage', () => {
  it('خبر ویژه، بقیه اخبار و کارت‌های کار، متفرقه و کسب‌وکار را نشان می‌دهد', async () => {
    renderAt('/', <HomePage />)
    expect(await screen.findByText('خبر اصلی')).toBeInTheDocument()
    expect(screen.getByText('خبر دوم')).toBeInTheDocument()
    expect(screen.getByText('شغل تست')).toBeInTheDocument()
    expect(screen.getByText('آگهی تست')).toBeInTheDocument()
    expect(screen.getByText('کسب‌وکار نمونه')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /کسب‌وکار ایرانیان سوئد/ })).toBeInTheDocument()
    // متن معرفی هر چهار بخش سایت را نام می‌برد: اخبار، کسب‌وکار، آگهی کاری و متفرقه.
    expect(screen.getByText(/معرفی کسب‌وکارها و خرید و فروش/)).toBeInTheDocument()
    expect(fetchBusinessesMock).toHaveBeenCalledWith({ limit: 4 }, expect.anything())
  })

  it('حالت لودینگ هر چهار بخش را نشان می‌دهد', () => {
    fetchNewsMock.mockReturnValue(new Promise(() => {}))
    fetchJobsMock.mockReturnValue(new Promise(() => {}))
    fetchClassifiedsMock.mockReturnValue(new Promise(() => {}))
    fetchBusinessesMock.mockReturnValue(new Promise(() => {}))
    renderAt('/', <HomePage />)
    expect(screen.getByText('در حال دریافت اخبار…')).toBeInTheDocument()
    expect(screen.getByText('در حال دریافت آگهی‌های کاری…')).toBeInTheDocument()
    expect(screen.getByText('در حال دریافت آگهی‌ها…')).toBeInTheDocument()
    expect(screen.getByText('در حال دریافت کسب‌وکارها…')).toBeInTheDocument()
  })

  it('فهرست‌های خالی پیام جایگزین دارند', async () => {
    fetchNewsMock.mockResolvedValue(page([]))
    fetchJobsMock.mockResolvedValue(page([]))
    fetchClassifiedsMock.mockResolvedValue(page([]))
    fetchBusinessesMock.mockResolvedValue(page([]))
    renderAt('/', <HomePage />)
    expect(await screen.findByText('خبری برای نمایش نیست')).toBeInTheDocument()
    expect(screen.getByText('آگهی کاری فعالی نیست')).toBeInTheDocument()
    expect(screen.getByText('آگهی‌ای ثبت نشده')).toBeInTheDocument()
    expect(screen.getByText('کسب‌وکاری برای نمایش نیست')).toBeInTheDocument()
  })
})

describe('JobsCityPage', () => {
  const route = '/jobs/stockholm/it'
  const element = (
    <Routes>
      <Route path="/jobs/:city/:category" element={<JobsCityPage />} />
    </Routes>
  )

  it('آگهی‌های شهر×دسته، شمارش و صفحه‌بندی را نشان می‌دهد', async () => {
    fetchJobsMock.mockResolvedValue(page([job], { total: 3, hasMore: true, nextCursor: 'next' }))
    renderAt(route, element)
    expect(await screen.findByText('شغل تست')).toBeInTheDocument()
    expect(document.title).toContain('استکهلم')
    expect(fetchJobsMock).toHaveBeenCalledWith(
      expect.objectContaining({ city: 'stockholm', category: 'it', includeTotal: true }),
      expect.anything(),
    )
  })

  it('نتیجهٔ خالی صفحهٔ ۴۰۴ و noindex دارد', async () => {
    fetchJobsMock.mockResolvedValue(page([], { total: 0 }))
    renderAt(route, element)
    expect(await screen.findByText('این صفحه پیدا نشد')).toBeInTheDocument()
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain(
      'noindex',
    )
  })

  it('در حال دریافت، اسکلت فهرست را نشان می‌دهد', () => {
    fetchJobsMock.mockReturnValue(new Promise(() => {}))
    renderAt(route, element)
    expect(screen.getByText('در حال دریافت آگهی‌ها…')).toBeInTheDocument()
  })
})

describe('BusinessesCityPage', () => {
  const route = '/businesses/stockholm/accounting'
  const element = (
    <Routes>
      <Route path="/businesses/:city/:category" element={<BusinessesCityPage />} />
    </Routes>
  )

  it('کسب‌وکارهای شهر×دسته و شمارش را نشان می‌دهد', async () => {
    fetchBusinessesMock.mockResolvedValue(page([business], { total: 1 }))
    renderAt(route, element)
    expect(await screen.findByText('کسب‌وکار نمونه')).toBeInTheDocument()
  })

  it('نتیجهٔ خالی صفحهٔ ۴۰۴ نمایش می‌دهد', async () => {
    fetchBusinessesMock.mockResolvedValue(page([], { total: 0 }))
    renderAt(route, element)
    expect(await screen.findByText('این صفحه پیدا نشد')).toBeInTheDocument()
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain(
      'noindex',
    )
  })

  it('در حال دریافت، اسکلت فهرست را نشان می‌دهد', () => {
    fetchBusinessesMock.mockReturnValue(new Promise(() => {}))
    renderAt(route, element)
    expect(screen.getByText('در حال دریافت کسب‌وکارها…')).toBeInTheDocument()
  })
})

describe('BusinessDetailPage', () => {
  const route = '/businesses/demo-business'
  const element = (
    <Routes>
      <Route path="/businesses/:slug" element={<BusinessDetailPage />} />
    </Routes>
  )

  it('پروفایل کامل با لوگو، تماس، وب‌سایت و متن معرفی', async () => {
    renderAt(route, element)
    expect(await screen.findByRole('heading', { name: 'کسب‌وکار نمونه' })).toBeInTheDocument()
    expect(screen.getByText('تأییدشده')).toBeInTheDocument()
    expect(screen.getByText('پاراگراف اول')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /وب‌سایت کسب‌وکار/ })).toHaveAttribute(
      'href',
      'https://example.se',
    )
    expect(screen.getByRole('link', { name: '070123' })).toHaveAttribute('href', 'tel:070123')
    expect(screen.getByRole('link', { name: 'info@example.se' })).toHaveAttribute(
      'href',
      'mailto:info%40example.se',
    )
  })

  it('websiteUrl با پروتکل ناامن لینک نمی‌شود', async () => {
    // eslint-disable-next-line no-script-url
    fetchBusinessItemMock.mockResolvedValue({ ...business, websiteUrl: 'javascript:alert(1)' })
    renderAt(route, element)
    expect(await screen.findByRole('heading', { name: 'کسب‌وکار نمونه' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /وب‌سایت کسب‌وکار/ })).not.toBeInTheDocument()
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull()
  })

  it('پروفایل بدون لوگو/تماس/متن، حالت‌های جایگزین را نشان می‌دهد', async () => {
    fetchBusinessItemMock.mockResolvedValue({
      id: 'b2',
      slug: 'plain',
      name: 'کسب‌وکار ساده',
      category: 'services',
      categoryLabel: '',
      tagline: '',
      description: [],
    })
    renderAt(route, element)
    expect(await screen.findByRole('heading', { name: 'کسب‌وکار ساده' })).toBeInTheDocument()
    expect(screen.getByText('این کسب‌وکار هنوز متن معرفی کامل منتشر نکرده است.')).toBeInTheDocument()
    expect(screen.getByText('راه تماس مستقیمی برای این پروفایل ثبت نشده است.')).toBeInTheDocument()
  })

  it('توضیح متا از تگ‌لاین، سپس پاراگراف اول و در نهایت متن سایت می‌آید', async () => {
    fetchBusinessItemMock.mockResolvedValue({ ...business, tagline: undefined })
    const first = renderAt(route, element)
    expect(await screen.findByRole('heading', { name: 'کسب‌وکار نمونه' })).toBeInTheDocument()
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      'پاراگراف اول',
    )
    first.unmount()

    fetchBusinessItemMock.mockResolvedValue({ ...business, tagline: undefined, description: [] })
    renderAt(route, element)
    expect(await screen.findByRole('heading', { name: 'کسب‌وکار نمونه' })).toBeInTheDocument()
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBeTruthy()
  })

  it('کسب‌وکار ناموجود پیام ۴۰۴ و لینک بازگشت دارد', async () => {
    fetchBusinessItemMock.mockResolvedValue(null)
    renderAt(route, element)
    expect(await screen.findByText('این کسب‌وکار پیدا نشد')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'بازگشت به فهرست کسب‌وکارها' })).toBeInTheDocument()
  })

  it('در حال دریافت لودر نشان می‌دهد', () => {
    fetchBusinessItemMock.mockReturnValue(new Promise(() => {}))
    renderAt(route, element)
    expect(screen.getByText('در حال دریافت پروفایل کسب‌وکار…')).toBeInTheDocument()
  })
})

describe('AlertManagePage', () => {
  const route = '/alerts/tok-1'
  const element = (
    <Routes>
      <Route path="/alerts/:token" element={<AlertManagePage />} />
    </Routes>
  )

  it('هشدار فعال را با فیلترها نشان می‌دهد و لغو می‌کند', async () => {
    let resolve: () => void = () => {}
    unsubscribeSavedAlertMock.mockImplementation(() => new Promise<void>((res) => { resolve = res }))
    renderAt(route, element)
    expect(await screen.findByText('هشدار جست‌وجوی شما')).toBeInTheDocument()
    expect(screen.getByText(/فناوری اطلاعات/)).toBeInTheDocument()
    expect(screen.getByText(/برنامه‌نویس/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'لغو این هشدار' }))
    expect(screen.getByRole('button', { name: 'در حال لغو…' })).toBeDisabled()
    resolve()
    expect(await screen.findByText('این هشدار غیرفعال است و ایمیلی برای آن فرستاده نمی‌شود.')).toBeInTheDocument()
    expect(unsubscribeSavedAlertMock).toHaveBeenCalledWith('tok-1')
  })

  it('هشدار بدون دسته/عبارت فقط نوع را نشان می‌دهد', async () => {
    fetchSavedAlertMock.mockResolvedValue({ ...savedAlert, categoryLabel: '', q: '' })
    renderAt(route, element)
    expect(await screen.findByText('هشدار جست‌وجوی شما')).toBeInTheDocument()
    expect(screen.getByText('آگهی‌های کاری')).toBeInTheDocument()
  })

  it('خطای لغو‌شده پیام خطا نشان نمی‌دهد و لودر می‌ماند', () => {
    fetchSavedAlertMock.mockRejectedValue({ name: 'CanceledError' })
    renderAt(route, element)
    expect(screen.getByText('در حال دریافت هشدار…')).toBeInTheDocument()
  })

  it('وضعیت از قبل لغو‌شده پیام غیرفعال دارد', async () => {
    fetchSavedAlertMock.mockResolvedValue({ ...savedAlert, status: 'unsubscribed' })
    renderAt(route, element)
    expect(await screen.findByText('لغو‌شده')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('خطای دریافت پیام خطا و لینک بازگشت می‌دهد', async () => {
    fetchSavedAlertMock.mockRejectedValue(new Error('404'))
    renderAt(route, element)
    expect(await screen.findByText(/این هشدار پیدا نشد/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'بازگشت به فهرست آگهی‌ها' })).toBeInTheDocument()
  })

  it('لغو ناموفق پیام خطا می‌دهد', async () => {
    unsubscribeSavedAlertMock.mockRejectedValue(new Error('boom'))
    renderAt(route, element)
    fireEvent.click(await screen.findByRole('button', { name: 'لغو این هشدار' }))
    expect(await screen.findByText(/لغو هشدار انجام نشد/)).toBeInTheDocument()
  })

  it('در حال دریافت لودر نشان می‌دهد', () => {
    fetchSavedAlertMock.mockReturnValue(new Promise(() => {}))
    renderAt(route, element)
    expect(screen.getByText('در حال دریافت هشدار…')).toBeInTheDocument()
  })
})

describe('AdRequestStatusPage', () => {
  const route = '/advertise/status/tok-1'
  const element = (
    <Routes>
      <Route path="/advertise/status/:token" element={<AdRequestStatusPage />} />
    </Routes>
  )

  it('وضعیت در انتظار را نشان می‌دهد', async () => {
    renderAt(route, element)
    expect(await screen.findByText('در انتظار بررسی')).toBeInTheDocument()
    expect(screen.getByText(/در صف بازبینی/)).toBeInTheDocument()
  })

  it('نیازمند اطلاعات بیشتر با جایگاه و یادداشت', async () => {
    fetchAdRequestStatusMock.mockResolvedValue({
      ...adRequest,
      status: 'needs_info',
      placementLabel: 'صفحه اصلی',
      reviewNote: 'لطفاً لوگو بفرستید',
    })
    renderAt(route, element)
    expect(await screen.findByText('نیازمند اطلاعات بیشتر')).toBeInTheDocument()
    expect(screen.getByText(/جایگاه صفحه اصلی/)).toBeInTheDocument()
    expect(screen.getByText('لطفاً لوگو بفرستید')).toBeInTheDocument()
  })

  it('نیازمند اطلاعات بدون یادداشت، متن پیش‌فرض دارد', async () => {
    fetchAdRequestStatusMock.mockResolvedValue({ ...adRequest, status: 'needs_info' })
    renderAt(route, element)
    expect(await screen.findByText(/با پشتیبانی تماس بگیرید/)).toBeInTheDocument()
  })

  it('ردشده با دلیل شناخته‌شده و ناشناخته', async () => {
    fetchAdRequestStatusMock.mockResolvedValue({
      ...adRequest,
      title: '',
      status: 'rejected',
      rejectionReason: 'incompatible',
      reviewNote: 'جایگاه پر است',
    })
    const { unmount } = renderAt(route, element)
    expect(await screen.findByText('ناسازگار با جایگاه')).toBeInTheDocument()
    // عنوان خالی ← نام تبلیغ‌دهنده.
    expect(screen.getByRole('heading', { name: 'تبلیغ‌دهنده' })).toBeInTheDocument()
    expect(screen.getByText('جایگاه پر است')).toBeInTheDocument()
    unmount()

    fetchAdRequestStatusMock.mockResolvedValue({
      ...adRequest,
      status: 'rejected',
      rejectionReason: 'unknown_reason',
    })
    renderAt(route, element)
    expect(await screen.findByText('unknown_reason')).toBeInTheDocument()
  })

  it('دلیل رد خالی «سایر» و دلیل ناشناخته خودش را نشان می‌دهد', async () => {
    fetchAdRequestStatusMock.mockResolvedValue({ ...adRequest, status: 'rejected', rejectionReason: '' })
    const first = renderAt(route, element)
    expect(await screen.findByText('سایر')).toBeInTheDocument()
    first.unmount()

    fetchAdRequestStatusMock.mockResolvedValue({
      ...adRequest,
      status: 'rejected',
      rejectionReason: 'weird',
    })
    renderAt(route, element)
    expect(await screen.findByText('weird')).toBeInTheDocument()
  })

  it('خطای لغو‌شده پیام خطا نشان نمی‌دهد و لودر می‌ماند', () => {
    fetchAdRequestStatusMock.mockRejectedValue({ name: 'CanceledError' })
    renderAt(route, element)
    expect(screen.getByText('در حال دریافت وضعیت…')).toBeInTheDocument()
  })

  it('تأییدشده پیام انتشار دارد', async () => {
    fetchAdRequestStatusMock.mockResolvedValue({ ...adRequest, status: 'approved' })
    renderAt(route, element)
    expect(await screen.findByText('تأییدشده و منتشرشده')).toBeInTheDocument()
    expect(screen.getByText(/آگهی در جایگاه توافق‌شده/)).toBeInTheDocument()
  })

  it('خطای دریافت پیام خطا و لینک درخواست جدید دارد', async () => {
    fetchAdRequestStatusMock.mockRejectedValue(new Error('404'))
    renderAt(route, element)
    expect(await screen.findByText(/لینک پیگیری معتبر نیست/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ثبت درخواست جدید' })).toBeInTheDocument()
  })

  it('در حال دریافت لودر نشان می‌دهد', () => {
    fetchAdRequestStatusMock.mockReturnValue(new Promise(() => {}))
    renderAt(route, element)
    expect(screen.getByText('در حال دریافت وضعیت…')).toBeInTheDocument()
  })
})

describe('AdvertisePage و HomeHero', () => {
  it('صفحهٔ تبلیغات فرم و توضیح را دارد', () => {
    renderAt('/advertise', <AdvertisePage />)
    expect(screen.getByRole('heading', { name: 'درخواست تبلیغات' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ارسال درخواست' })).toBeInTheDocument()
  })

  it('هیرو دکمهٔ اخبار و نشان پلتفرم ندارد', () => {
    renderAt('/', <HomeHero />)
    expect(screen.queryByRole('link', { name: 'خواندن اخبار' })).not.toBeInTheDocument()
    expect(screen.queryByText('پلتفرم فارسی‌زبانان سوئد')).not.toBeInTheDocument()
  })

  it('ویدیوی تعاملی هِرو در دسکتاپ جهت نگاه را با حرکت نشانگر تنظیم می‌کند', () => {
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb) => {
        cb(0)
        return 1
      })
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const matchMediaOrig = window.matchMedia
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    try {
      const { container } = renderAt('/', <HomeHero />)
      const wrapper = container.querySelector('.home-hero__media')
      const video = container.querySelector('.home-hero__media video') as HTMLVideoElement | null
      expect(wrapper).toHaveAttribute('aria-hidden', 'true')
      expect(video).not.toBeNull()
      expect(video).toHaveAttribute('src', '/hero-scrub.mp4')
      expect(video).toHaveAttribute('poster', '/hero-poster.webp')
      expect(video).toHaveAttribute('preload', 'none')
      expect(video).not.toHaveAttribute('controls')
      expect(video!.muted).toBe(true)

      Object.defineProperty(video!, 'readyState', { value: 4, configurable: true })
      Object.defineProperty(video!, 'duration', { value: 7.041667, configurable: true })
      Object.defineProperty(video!, 'seeking', { value: false, configurable: true })
      vi.spyOn(video!, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        right: 1920,
        bottom: 1080,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      })
      const pauseMock = vi.spyOn(video!, 'pause').mockImplementation(() => {})

      fireEvent(video!, new Event('loadeddata'))
      expect(pauseMock).toHaveBeenCalled()

      // مرکز چشم‌ها در فریم 1920x1080 نقطهٔ (948, 418) است.
      const cases: Array<[string, number, number, number]> = [
        ['راست', 1248, 418, 2.54167 + 1 / 240],
        ['پایین', 948, 718, 0.33333 + 1 / 240],
        ['چپ', 648, 418, 1.0 + 1 / 240],
        ['بالا', 948, 118, 1.70833 + 1 / 240],
      ]

      for (const [, x, y, expectedTime] of cases) {
        const ev = new Event('pointermove') as PointerEvent
        Object.defineProperty(ev, 'clientX', { value: x })
        Object.defineProperty(ev, 'clientY', { value: y })
        window.dispatchEvent(ev)
        expect(video!.currentTime).toBeCloseTo(expectedTime, 2)
      }
    } finally {
      window.matchMedia = matchMediaOrig
      rafSpy.mockRestore()
      cancelSpy.mockRestore()
    }
  })

  it('در موبایل پخش حلقه فعال می‌شود و با prefers-reduced-motion متوقف می‌ماند', () => {
    const matchMediaOrig = window.matchMedia
    let reduced = false
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 700px') ? true : query.includes('reduced-motion') ? reduced : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    try {
      const { container, unmount } = renderAt('/', <HomeHero />)
      const video = container.querySelector('.home-hero__media video') as HTMLVideoElement
      Object.defineProperty(video, 'readyState', { value: 4, configurable: true })
      const playMock = vi.spyOn(video, 'play').mockResolvedValue()

      fireEvent(video, new Event('loadeddata'))
      expect(video.loop).toBe(true)
      expect(playMock).toHaveBeenCalled()
      unmount()

      reduced = true
      const second = renderAt('/', <HomeHero />)
      const video2 = second.container.querySelector('.home-hero__media video') as HTMLVideoElement
      Object.defineProperty(video2, 'readyState', { value: 4, configurable: true })
      const playMock2 = vi.spyOn(video2, 'play').mockResolvedValue()
      const pauseMock2 = vi.spyOn(video2, 'pause').mockImplementation(() => {})
      fireEvent(video2, new Event('loadeddata'))
      expect(playMock2).not.toHaveBeenCalled()
      expect(pauseMock2).toHaveBeenCalled()
    } finally {
      window.matchMedia = matchMediaOrig
    }
  })
})
