import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BookmarkButton from '@/components/BookmarkButton/BookmarkButton'
import BusinessSubmitForm from '@/components/BusinessSubmitForm/BusinessSubmitForm'
import HomeHero from '@/components/HomeHero/HomeHero'
import NativePushBridge from '@/components/NativePushBridge/NativePushBridge'
import PushChannelFields from '@/components/PushSettingsModal/PushChannelFields'
import ShareActions from '@/components/ShareActions/ShareActions'
import DeleteAccountSection from '@/pages/AccountPage/DeleteAccountSection'
import MyListingEditForm from '@/pages/AccountPage/MyListingEditForm'
import SearchPage from '@/pages/SearchPage/SearchPage'
import * as authHooks from '@/hooks/useAuth'
import * as pushClient from '@/lib/pushClient'
import * as bookmarksService from '@/services/bookmarksService'
import * as businessesService from '@/services/businessesService'
import * as searchService from '@/services/searchService'

function wrap(ui: React.ReactElement, initialPath = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('NativePushBridge', () => {
  it('اعلان فورگراند را نمایش می‌دهد، با کلیک ناوبری می‌کند و با بستن پنهان می‌شود', async () => {
    const cleanup = vi.fn()
    let onForegroundCb: ((n: pushClient.ForegroundNotice) => void) | undefined
    vi.spyOn(pushClient, 'setupNativePushListeners').mockImplementation(
      async (_onTap, onForeground) => {
        onForegroundCb = onForeground
        return cleanup
      },
    )

    const { unmount } = wrap(
      <Routes>
        <Route path="/" element={<NativePushBridge />} />
        <Route path="/news/test-1" element={<div>خبر باز شد</div>} />
      </Routes>,
      '/',
    )

    await waitFor(() => expect(onForegroundCb).toBeDefined())
    onForegroundCb?.({ title: 'خبر فوری', body: 'متن کوتاه', url: '/news/test-1' })

    expect(await screen.findByText('خبر فوری')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'بستن اعلان' }))
    expect(screen.queryByText('خبر فوری')).not.toBeInTheDocument()

    onForegroundCb?.({ title: 'خبر دوم', body: '', url: '/news/test-1' })
    fireEvent.click(await screen.findByText('خبر دوم'))
    expect(await screen.findByText('خبر باز شد')).toBeInTheDocument()

    unmount()
    expect(cleanup).toHaveBeenCalled()
  })
})

describe('HomeHero search form', () => {
  it('با ارسال فرم جست‌وجو به صفحه /search با کوئری هدایت می‌کند', () => {
    wrap(
      <Routes>
        <Route path="/" element={<HomeHero />} />
        <Route path="/search" element={<div>نتایج جست‌وجو باز شد</div>} />
      </Routes>,
      '/',
    )

    const input = screen.getByLabelText('جست‌وجوی سراسری در هم‌وطن')
    fireEvent.change(input, { target: { value: 'استکهلم' } })
    fireEvent.submit(input.closest('form')!)
    expect(screen.getByText('نتایج جست‌وجو باز شد')).toBeInTheDocument()
  })
})

describe('ShareActions fallback & native share', () => {
  it('در نبود clipboard از execCommand استفاده می‌کند و اشتراک بومی را هندل می‌کند', async () => {
    const shareMock = vi.fn().mockRejectedValue(new Error('cancelled'))
    Object.defineProperty(navigator, 'share', { value: shareMock, configurable: true })
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    const execSpy = vi.fn().mockReturnValue(true)
    document.execCommand = execSpy

    render(<ShareActions title="تیتر خبر" />)

    fireEvent.click(screen.getByRole('button', { name: /ارسال/ }))
    await waitFor(() => expect(shareMock).toHaveBeenCalledTimes(1))

    fireEvent.click(screen.getByRole('button', { name: /کپی لینک/ }))
    await waitFor(() => expect(execSpy).toHaveBeenCalledWith('copy'))
    expect(screen.getByText('کپی شد')).toBeInTheDocument()
  })
})

describe('BookmarkButton', () => {
  it('برای مهمان به صفحه ورود هدایت می‌کند و برای کاربر واردشده افزودن و حذف را انجام می‌دهد', async () => {
    // خارج از Router
    const { unmount } = render(<BookmarkButton targetType="news" targetId="1" />)
    expect(screen.getByRole('button', { name: 'ذخیره برای بعد' })).toBeInTheDocument()
    unmount()

    // مهمان داخل Router
    vi.spyOn(authHooks, 'useAuth').mockReturnValue({
      user: null,
      isLoading: false,
      isAuthenticated: false,
    } as never)
    const guest = wrap(
      <Routes>
        <Route path="/news/a" element={<BookmarkButton targetType="news" targetId="10" />} />
        <Route path="/login" element={<div>صفحه ورود</div>} />
      </Routes>,
      '/news/a',
    )
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره برای بعد' }))
    expect(screen.getByText('صفحه ورود')).toBeInTheDocument()
    guest.unmount()

    // کاربر واردشده: افزودن و سپس حذف
    vi.spyOn(authHooks, 'useAuth').mockReturnValue({
      user: { id: 'u1', email: 'u@b.se', displayName: 'کاربر' },
      isLoading: false,
      isAuthenticated: true,
    } as never)
    const fetchSpy = vi
      .spyOn(bookmarksService, 'fetchBookmarks')
      .mockResolvedValueOnce({ items: [] } as never)
      .mockResolvedValue({
        items: [{ id: 'b1', targetType: 'news', targetId: '10', createdAt: '2026-01-01' }],
      } as never)
    const addSpy = vi.spyOn(bookmarksService, 'addBookmark').mockResolvedValue({} as never)
    const removeSpy = vi.spyOn(bookmarksService, 'removeBookmark').mockResolvedValue({ ok: true, removed: true })

    wrap(<BookmarkButton targetType="news" targetId="10" />, '/news/a')
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled())

    fireEvent.click(screen.getByRole('button', { name: 'ذخیره برای بعد' }))
    await waitFor(() => expect(addSpy).toHaveBeenCalledWith({ targetType: 'news', targetId: '10' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'ذخیره‌شده' })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره‌شده' }))
    await waitFor(() => expect(removeSpy).toHaveBeenCalledWith('news', '10'))
  })
})

describe('DeleteAccountSection', () => {
  it('اعتبارسنجی رمز، کد 2FA، تیک تأیید، انصراف و ارسال حذف حساب را پوشش می‌دهد', () => {
    const mutate = vi.fn((_payload, opts) => opts?.onSuccess?.())
    vi.spyOn(authHooks, 'useDeleteAccount').mockReturnValue({
      mutate,
      isPending: false,
    } as never)

    wrap(
      <Routes>
        <Route
          path="/account"
          element={<DeleteAccountSection hasPassword twoFactorEnabled />}
        />
        <Route path="/" element={<div>خانه پس از حذف</div>} />
      </Routes>,
      '/account',
    )

    fireEvent.click(screen.getByRole('button', { name: 'حذف حساب کاربری' }))
    fireEvent.click(screen.getByRole('button', { name: 'تأیید حذف دائمی حساب' }))
    expect(screen.getByText('رمز عبور فعلی را وارد کنید')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/رمز عبور فعلی/), { target: { value: 'Secret123!' } })
    fireEvent.click(screen.getByRole('button', { name: 'تأیید حذف دائمی حساب' }))
    expect(screen.getByText('کد تأیید دو مرحله‌ای را وارد کنید')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/کد ۶ رقمی/), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'تأیید حذف دائمی حساب' }))
    expect(screen.getByText('تأیید دائمی بودن حذف حساب الزامی است')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'انصراف' }))
    expect(screen.getByRole('button', { name: 'حذف حساب کاربری' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'حذف حساب کاربری' }))
    fireEvent.change(screen.getByLabelText(/رمز عبور فعلی/), { target: { value: 'Secret123!' } })
    fireEvent.change(screen.getByLabelText(/کد ۶ رقمی/), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'تأیید حذف دائمی حساب' }))

    expect(mutate).toHaveBeenCalledTimes(1)
    expect(screen.getByText('خانه پس از حذف')).toBeInTheDocument()
  })
})

describe('PushChannelFields', () => {
  it('تغییر همه فیلدهای اخبار، کاریابی و آگهی‌های متفرقه را گزارش می‌کند', () => {
    const callbacks = {
      onNewsEnabledChange: vi.fn(),
      onNewsCategoryChange: vi.fn(),
      onJobsEnabledChange: vi.fn(),
      onJobCategoryChange: vi.fn(),
      onJobCityChange: vi.fn(),
      onJobQueryChange: vi.fn(),
      onClassifiedsEnabledChange: vi.fn(),
      onClassifiedCategoryChange: vi.fn(),
      onClassifiedCityChange: vi.fn(),
      onClassifiedQueryChange: vi.fn(),
    }

    render(
      <PushChannelFields
        newsEnabled
        newsCategory=""
        jobsEnabled
        jobCategory=""
        jobCity=""
        jobQuery=""
        classifiedsEnabled
        classifiedCategory=""
        classifiedCity=""
        classifiedQuery=""
        {...callbacks}
      />,
    )

    fireEvent.click(screen.getByLabelText('اخبار سوئد و خبرهای فوری'))
    fireEvent.change(screen.getByLabelText('دسته‌بندی خبر'), { target: { value: 'sweden' } })
    fireEvent.click(screen.getByLabelText('آگهی‌های کاری جدید'))
    fireEvent.change(screen.getByLabelText('دستهٔ شغلی'), { target: { value: 'it' } })
    fireEvent.change(screen.getAllByLabelText('شهر (اختیاری)')[0], { target: { value: 'stockholm' } })
    fireEvent.change(screen.getAllByLabelText('کلیدواژه (اختیاری)')[0], { target: { value: 'ری‌اکت' } })
    fireEvent.click(screen.getByLabelText('آگهی‌های متفرقه جدید'))
    fireEvent.change(screen.getByLabelText('دستهٔ آگهی'), { target: { value: 'housing' } })
    fireEvent.change(screen.getAllByLabelText('شهر (اختیاری)')[1], { target: { value: 'gothenburg' } })
    fireEvent.change(screen.getAllByLabelText('کلیدواژه (اختیاری)')[1], { target: { value: 'آپارتمان' } })

    expect(callbacks.onNewsEnabledChange).toHaveBeenCalledWith(false)
    expect(callbacks.onJobQueryChange).toHaveBeenCalledWith('ری‌اکت')
    expect(callbacks.onClassifiedQueryChange).toHaveBeenCalledWith('آپارتمان')
  })
})

describe('BusinessSubmitForm optional fields', () => {
  it('فیلدهای اختیاری آدرس، ساعات کاری، مپ، وب‌سایت، اینستاگرام و تلگرام را ارسال می‌کند', async () => {
    vi.spyOn(authHooks, 'useAuth').mockReturnValue({
      user: { id: 'u1', email: 'owner@pars.se', displayName: 'صاحب کسب‌وکار' },
      isLoading: false,
      isAuthenticated: true,
    } as never)
    const submitSpy = vi.spyOn(businessesService, 'submitBusiness').mockResolvedValue({
      id: 'b1',
      name: 'رستوران پارس',
      status: 'pending_review',
    } as never)

    wrap(<BusinessSubmitForm />)

    fireEvent.click(screen.getByRole('button', { name: /ثبت کسب‌وکار شما/ }))
    fireEvent.change(screen.getByLabelText(/نام کسب‌وکار/), { target: { value: 'رستوران پارس' } })
    fireEvent.change(screen.getByLabelText(/معرفی یک‌خطی/), { target: { value: 'غذای اصیل ایرانی' } })
    fireEvent.change(screen.getByLabelText(/توضیحات/), {
      target: { value: 'رستوران ایرانی در مرکز استکهلم با منوی کامل' },
    })
    fireEvent.change(screen.getByLabelText(/ایمیل تماس/), { target: { value: 'info@pars.se' } })
    fireEvent.change(screen.getByLabelText(/شماره تماس/), { target: { value: '+46701112233' } })
    fireEvent.change(screen.getByLabelText(/آدرس/), { target: { value: 'Sveavägen 10' } })
    fireEvent.change(screen.getByLabelText(/ساعات کاری/), { target: { value: '11-22' } })
    fireEvent.change(screen.getByLabelText(/Google Maps/), {
      target: { value: 'https://maps.google.com/?q=pars' },
    })
    fireEvent.change(screen.getByLabelText(/وب‌سایت/), { target: { value: 'https://pars.se' } })
    fireEvent.change(screen.getByLabelText(/اینستاگرام/), {
      target: { value: 'https://instagram.com/pars' },
    })
    fireEvent.change(screen.getByLabelText(/تلگرام/), { target: { value: 'https://t.me/pars' } })

    fireEvent.click(screen.getByRole('button', { name: 'ارسال برای بررسی و انتشار' }))
    await waitFor(() => expect(submitSpy).toHaveBeenCalledTimes(1))
    expect(submitSpy.mock.calls[0][0]).toMatchObject({
      address: 'Sveavägen 10',
      openingHours: '11-22',
      mapsUrl: 'https://maps.google.com/?q=pars',
      websiteUrl: 'https://pars.se',
      instagramUrl: 'https://instagram.com/pars',
      telegramUrl: 'https://t.me/pars',
    })
  })
})

describe('MyListingEditForm & SearchPage', () => {
  it('MyListingEditForm فیلدهای آگهی کاری و متفرقه را ویرایش می‌کند', () => {
    const onChangeDraft = vi.fn()
    const onSubmit = vi.fn((e) => e.preventDefault())
    const onCancel = vi.fn()
    const baseDraft = {
      title: 'عنوان',
      description: 'توضیحات کامل آگهی برای ویرایش',
      categorySlug: 'it',
      citySlug: 'stockholm',
      companyName: 'شرکت',
      employmentType: 'full-time' as const,
      isRemote: false,
      salaryMin: '30000',
      salaryMax: '40000',
      priceType: 'fixed' as const,
      priceAmount: '1500',
      contactEmail: 'a@b.se',
      contactPhone: '+46700000000',
      contactName: 'نام تماس',
      applyUrl: 'https://example.se',
      imageUrl: '',
      imageWidth: null,
      imageHeight: null,
      imageDirty: false,
      images: [],
    }

    const { rerender } = render(
      <MyListingEditForm
        item={{ kind: 'job', id: 'j1' } as never}
        itemKey="job-1"
        draft={baseDraft}
        categories={[{ slug: 'it', label: 'فناوری' }]}
        cities={[{ slug: 'stockholm', label: 'استکهلم' }]}
        fieldErrors={{}}
        isBusy={false}
        imageUploading={false}
        onChangeDraft={onChangeDraft}
        onImageChange={vi.fn()}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    )

    fireEvent.change(screen.getByLabelText(/عنوان آگهی/), { target: { value: 'عنوان جدید' } })
    fireEvent.change(screen.getByLabelText(/نام شرکت \/ کارفرما/), { target: { value: 'شرکت جدید' } })
    fireEvent.click(screen.getByRole('button', { name: 'انصراف' }))
    expect(onChangeDraft).toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalled()

    rerender(
      <MyListingEditForm
        item={{ kind: 'classified', id: 'c1' } as never}
        itemKey="cls-1"
        draft={baseDraft}
        categories={[{ slug: 'housing', label: 'مسکن' }]}
        cities={[{ slug: 'stockholm', label: 'استکهلم' }]}
        fieldErrors={{}}
        isBusy={false}
        imageUploading={false}
        onChangeDraft={onChangeDraft}
        onImageChange={vi.fn()}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    )
    fireEvent.change(screen.getByLabelText('توضیحات'), { target: { value: 'توضیح متفرقه جدید' } })
    expect(onChangeDraft).toHaveBeenCalled()
  })

  it('SearchPage نتایج همه بخش‌ها، تب‌ها و ارسال عبارت خالی را مدیریت می‌کند', async () => {
    vi.spyOn(searchService, 'fetchGlobalSearch').mockResolvedValue({
      query: 'استکهلم',
      total: 4,
      news: [
        {
          id: 'n1',
          slug: 'news-1',
          title: 'خبر استکهلم',
          summary: 'خلاصه خبر',
          category: 'sweden',
          categoryLabel: 'سوئد',
          publishedAt: '2026-01-01T10:00:00Z',
          readingTimeMinutes: 2,
          imageUrl: null,
        },
      ],
      jobs: [
        {
          id: 'j1',
          slug: 'job-1',
          title: 'برنامه‌نویس استکهلم',
          companyName: 'هم‌وطن',
          category: 'it',
          categoryLabel: 'فناوری',
          city: 'stockholm',
          cityLabel: 'استکهلم',
          employmentType: 'full-time',
          isRemote: true,
          publishedAt: '2026-01-01T10:00:00Z',
        },
      ],
      classifieds: [
        {
          id: 'c1',
          slug: 'cls-1',
          title: 'دوچرخه استکهلم',
          category: 'for-sale',
          categoryLabel: 'خرید و فروش',
          city: 'stockholm',
          cityLabel: 'استکهلم',
          priceType: 'fixed',
          priceAmount: 1200,
          currency: 'SEK',
          publishedAt: '2026-01-01T10:00:00Z',
        },
      ],
      businesses: [
        {
          id: 'b1',
          slug: 'biz-1',
          name: 'کافه استکهلم',
          category: 'restaurant',
          categoryLabel: 'رستوران',
          city: 'stockholm',
          cityLabel: 'استکهلم',
          tagline: 'قهوه تازه',
        },
      ],
    } as never)

    wrap(<SearchPage />, '/search?q=استکهلم')
    expect(await screen.findByRole('link', { name: /خبر استکهلم/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /برنامه‌نویس استکهلم/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /دوچرخه استکهلم/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /کافه استکهلم/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /کسب‌وکارها/ }))
    expect(screen.getByRole('link', { name: /کافه استکهلم/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /خبر استکهلم/ })).not.toBeInTheDocument()

    const input = screen.getByLabelText('عبارت جست‌وجو')
    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.submit(input.closest('form')!)
    expect(await screen.findByText('عبارت مورد نظرتان را وارد کنید')).toBeInTheDocument()
  })
})
