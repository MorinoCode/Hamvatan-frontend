import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MyListingsSection from '@/pages/AccountPage/MyListingsSection'
import AdvertisePage from '@/pages/AdvertisePage/AdvertisePage'
import { useListingView } from '@/hooks/useListingView'
import type { AdPackagesResponse, OwnedListingsResponse } from '@/types'

const fetchMyListingsMock = vi.fn()
const recordListingViewMock = vi.fn()
const fetchAdPackagesMock = vi.fn()
const submitAdRequestMock = vi.fn()

vi.mock('@/services/listingsService', () => ({
  fetchMyListings: (...args: unknown[]) => fetchMyListingsMock(...args),
  recordListingView: (...args: unknown[]) => recordListingViewMock(...args),
  updateMyListing: vi.fn(),
  renewMyListing: vi.fn(),
  closeMyListing: vi.fn(),
  uploadClassifiedImage: vi.fn(),
}))

vi.mock('@/services/adRequestsService', () => ({
  fetchAdPackages: (...args: unknown[]) => fetchAdPackagesMock(...args),
  submitAdRequest: (...args: unknown[]) => submitAdRequestMock(...args),
}))

vi.mock('@/hooks/useTaxonomy', () => ({
  useTaxonomy: () => ({
    categories: [{ slug: 'tech', label: 'فناوری' }],
    locations: [{ slug: 'stockholm', label: 'استکهلم' }],
  }),
}))

vi.mock('@/components/AdSlot/AdSlot', () => ({
  default: () => null,
}))

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

function ViewHookProbe({ slug }: { slug: string }) {
  useListingView('job', slug, true)
  return <div>probe</div>
}

describe('Phase 6 — Listing Views & Advertise Packages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.sessionStorage.clear()
    recordListingViewMock.mockResolvedValue(undefined)
  })

  it('displays viewsCount badge on owned listing cards in MyListingsSection', async () => {
    const owned: OwnedListingsResponse = {
      items: [
        {
          id: '10',
          slug: 'frontend-dev',
          kind: 'job',
          title: 'توسعه‌دهنده فرانت‌اند',
          status: 'active',
          createdAt: '2026-04-01T10:00:00.000Z',
          categoryLabel: 'فناوری',
          cityLabel: 'استکهلم',
          duplicate: false,
          renewalDays: 30,
          canEdit: true,
          canRenew: false,
          canClose: true,
          viewsCount: 42,
          content: {
            title: 'توسعه‌دهنده فرانت‌اند',
            description: 'توضیح شغلی کامل برای نمایش در صفحهٔ حساب کاربری',
            categorySlug: 'tech',
            citySlug: 'stockholm',
            contactEmail: 'jobs@example.se',
          },
        },
      ],
    }
    fetchMyListingsMock.mockResolvedValueOnce(owned)

    renderWithProviders(<MyListingsSection />)

    expect(await screen.findByText('توسعه‌دهنده فرانت‌اند')).toBeInTheDocument()
    expect(screen.getByTitle('تعداد بازدید آگهی')).toHaveTextContent(/۴۲\s*بازدید|42\s*بازدید/)
  })

  it('records listing view once per browser session', async () => {
    const first = renderWithProviders(<ViewHookProbe slug="react-engineer" />)
    await waitFor(() => {
      expect(recordListingViewMock).toHaveBeenCalledTimes(1)
      expect(recordListingViewMock).toHaveBeenCalledWith('job', 'react-engineer')
    })
    first.unmount()

    renderWithProviders(<ViewHookProbe slug="react-engineer" />)
    await new Promise((r) => setTimeout(r, 30))
    expect(recordListingViewMock).toHaveBeenCalledTimes(1)
  })

  it('renders live ad packages on /advertise and includes selected placement in ad request submission', async () => {
    const user = userEvent.setup()
    const packages: AdPackagesResponse = {
      currency: 'SEK',
      items: [
        {
          code: 'home-hero',
          label: 'بنر ویژه صفحه اول',
          tier: 'premium',
          weeklyPriceSek: 1490,
          monthlyPriceSek: 5215,
          maxItems: 2,
          liveAds: 1,
          availableSlots: 1,
          isAvailable: true,
        },
        {
          code: 'news-top',
          label: 'بالای صفحه اخبار',
          tier: 'featured',
          weeklyPriceSek: 890,
          monthlyPriceSek: 3115,
          maxItems: 1,
          liveAds: 1,
          availableSlots: 0,
          isAvailable: false,
        },
      ],
    }
    fetchAdPackagesMock.mockResolvedValueOnce(packages)
    submitAdRequestMock.mockResolvedValueOnce({
      id: '99',
      status: 'pending',
      placement: null,
      placementLabel: null,
      createdAt: '2026-04-10T10:00:00.000Z',
      statusToken: 'tok-99',
      duplicate: false,
      message: 'درخواست شما ثبت شد.',
    })

    renderWithProviders(<AdvertisePage />)

    // عنوان بخش جایگاه‌ها بدون آیکون اضافه است و جایگاه‌ها بر اساس صفحه در کشویی دسته‌بندی شده‌اند.
    const heading = screen.getByRole('heading', { name: 'جایگاه‌ها و تعرفهٔ تبلیغات' })
    expect(heading.querySelector('svg')).toBeNull()

    // گروه اول (صفحهٔ اصلی) به‌صورت پیش‌فرض باز است و گروه اخبار بسته است تا صفحه شلوغ نشود.
    expect(await screen.findByText('بنر ویژه صفحه اول')).toBeVisible()
    const newsGroupTrigger = screen.getByRole('button', { name: /صفحهٔ اخبار و جزئیات خبر/ })
    expect(newsGroupTrigger).toHaveAttribute('aria-expanded', 'false')

    await user.click(newsGroupTrigger)
    expect(newsGroupTrigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('بالای صفحه اخبار')).toBeVisible()
    expect(screen.getByText(/تکمیل ظرفیت \(.*از.*پر\)/)).toBeVisible()

    // بازگشت به گروه صفحهٔ اصلی و انتخاب جایگاه
    await user.click(screen.getByRole('button', { name: /صفحهٔ اصلی/ }))
    await user.click(screen.getByRole('button', { name: 'انتخاب این جایگاه' }))
    expect(screen.getByText(/جایگاه انتخاب‌شده:/)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/^نام\s*\*?$/), 'سارا رضایی')
    await user.type(screen.getByLabelText(/^نام شرکت/), 'کافه تهران')
    await user.type(screen.getByLabelText(/^ایمیل/), 'sara@cafe.se')
    await user.type(screen.getByLabelText(/پیام/), 'تمایل به رزرو برای دو هفته دارم.')
    await user.click(screen.getByRole('button', { name: 'ارسال درخواست' }))

    await waitFor(() => {
      expect(submitAdRequestMock).toHaveBeenCalledTimes(1)
    })
    const payload = submitAdRequestMock.mock.calls[0][0]
    expect(payload.advertiserName).toBe('کافه تهران')
    expect(payload.message).toContain('بنر ویژه صفحه اول')
    expect(payload.message).toContain('home-hero')
    expect(payload.message).toContain('تمایل به رزرو برای دو هفته دارم.')
  })
})
