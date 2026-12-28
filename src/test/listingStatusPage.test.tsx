import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/lib/queryClient'

vi.mock('@/services/listingsService', () => ({
  fetchListingStatus: vi.fn(),
  updateListing: vi.fn(),
  renewListing: vi.fn(),
  closeListing: vi.fn(),
  uploadClassifiedImage: vi.fn(),
}))
vi.mock('@/components/AdSlot/AdSlot', () => ({ default: () => null }))
vi.mock('@/hooks/useDocumentTitle', () => ({ useDocumentTitle: vi.fn() }))

import {
  closeListing,
  fetchListingStatus,
  renewListing,
  updateListing,
} from '@/services/listingsService'
import { ApiError } from '@/services/apiClient'
import ListingStatusPage from '@/pages/ListingStatusPage/ListingStatusPage'

const baseContent = {
  title: 'آگهی من',
  description: 'توضیح کامل آگهی',
  categorySlug: 'bikes',
  categoryLabel: 'دوچرخه',
  citySlug: 'stockholm',
  cityLabel: 'استکهلم',
  createdAt: '2026-01-01T00:00:00Z',
  expiresAt: '2026-02-01T00:00:00Z',
  priceType: 'fixed',
  priceAmount: 100,
  contactName: 'علی',
  contactEmail: 'a@b.se',
  contactPhone: '0701',
  duplicate: false,
}

const classified = {
  kind: 'classified',
  status: 'active',
  title: 'آگهی من',
  content: baseContent,
  canRenew: true,
  canEdit: true,
  renewalDays: 30,
  closedAt: null,
  duplicate: false,
  categoryLabel: 'دوچرخه',
  cityLabel: 'استکهلم',
  createdAt: '2026-01-01T00:00:00Z',
  expiresAt: '2026-02-01T00:00:00Z',
}

const job = {
  kind: 'job',
  status: 'pending_review',
  title: 'کار من',
  content: {
    ...baseContent,
    employmentType: 'remote',
    companyName: 'شرکت',
    applyUrl: 'https://apply.se',
    salaryMin: 30000,
    salaryMax: 40000,
  },
  canRenew: false,
  canEdit: true,
  renewalDays: 30,
  closedAt: null,
  categoryLabel: 'کار',
  cityLabel: 'استکهلم',
  createdAt: '2026-01-01T00:00:00Z',
}

function renderAt(kind = 'classified', token = 'tok') {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[`/status/${kind}/${token}`]}>
        <Routes>
          <Route path="/status/:kind/:token" element={<ListingStatusPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(fetchListingStatus).mockResolvedValue(classified as never)
  vi.mocked(updateListing).mockResolvedValue(classified as never)
  vi.mocked(renewListing).mockResolvedValue(classified as never)
  vi.mocked(closeListing).mockResolvedValue(classified as never)
})

describe('loading and errors', () => {
  it('نوع نامعتبر را پیام می‌دهد و درخواست نمی‌فرستد', async () => {
    renderAt('weird')
    expect(screen.getByText('نوع آگهی در نشانی معتبر نیست.')).toBeInTheDocument()
    expect(fetchListingStatus).not.toHaveBeenCalled()
  })

  it('در حالت انتظار لودر نشان می‌دهد', () => {
    vi.mocked(fetchListingStatus).mockImplementation(() => new Promise(() => {}))
    renderAt()
    expect(screen.getByRole('status')).toHaveTextContent('در حال دریافت وضعیت…')
  })

  it('خطای غیرلغو را به پیام کاربر تبدیل می‌کند', async () => {
    vi.mocked(fetchListingStatus).mockRejectedValue(new Error('boom'))
    renderAt()
    expect(await screen.findByText(/کد پیگیری معتبر نیست/)).toBeInTheDocument()
  })

  it('خطای لغوشده را نادیده می‌گیرد', async () => {
    vi.mocked(fetchListingStatus).mockRejectedValue({ name: 'AbortError' })
    renderAt()
    await act(async () => {})
    expect(screen.queryByText(/کد پیگیری معتبر نیست/)).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('در حال دریافت وضعیت…')
  })

  it('توکن/نوع را با signal به سرویس می‌دهد', () => {
    renderAt('job', 'abc')
    expect(fetchListingStatus).toHaveBeenCalledWith('job', 'abc', { signal: expect.any(AbortSignal) })
  })
})

describe('status rendering', () => {
  it.each([
    ['pending_review', 'در صف بررسی'],
    ['active', 'منتشر شده است'],
    ['paused', 'متوقف شده است'],
    ['rejected', 'تأیید نشد'],
    ['expired', 'مهلت نمایش'],
  ])('وضعیت %s را توضیح می‌دهد', async (status, text) => {
    vi.mocked(fetchListingStatus).mockResolvedValue({ ...classified, status } as never)
    renderAt()
    expect(await screen.findByText(new RegExp(text))).toBeInTheDocument()
  })

  it('بازدید، شهر، تمدید و آگهی تکراری را نشان می‌دهد', async () => {
    vi.mocked(fetchListingStatus).mockResolvedValue({ ...classified, duplicate: true } as never)
    renderAt()
    expect(await screen.findByText(/نمایش تا/)).toBeInTheDocument()
    expect(screen.getByText(/استکهلم/)).toBeInTheDocument()
    expect(screen.getByText(/شبیه آگهی قبلی/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /تمدید ۳۰ روزه/ })).toBeInTheDocument()
  })

  it('آگهی بسته‌شده را با تاریخ و بدون تمدید/بستن نشان می‌دهد', async () => {
    vi.mocked(fetchListingStatus).mockResolvedValue({
      ...classified,
      status: 'expired',
      closedAt: '2026-03-01T00:00:00Z',
    } as never)
    renderAt()
    expect(await screen.findByText(/این آگهی را بسته‌اید/)).toBeInTheDocument()
    expect(screen.queryByText(/نمایش تا/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'بستن آگهی' })).not.toBeInTheDocument()
  })

  it('وضعیت ناشناخته و محتوای بدون ایمیل/تلفن/شهر را هم رندر می‌کند', async () => {
    vi.mocked(fetchListingStatus).mockResolvedValue({
      ...classified,
      status: 'weird',
      canRenew: false,
      canEdit: false,
      expiresAt: null,
      content: {
        ...baseContent,
        contactEmail: null,
        contactPhone: null,
        citySlug: null,
        cityLabel: null,
        priceAmount: null,
        expiresAt: null,
      },
    } as never)
    renderAt()
    expect(await screen.findByText('weird')).toBeInTheDocument()
    expect(screen.queryByText(/نمایش تا/)).not.toBeInTheDocument()
  })

  it('آگهی ردشده دکمهٔ بستن ندارد و بدون شهر هم رندر می‌شود', async () => {
    vi.mocked(fetchListingStatus).mockResolvedValue({
      ...classified,
      status: 'rejected',
      canRenew: false,
      canEdit: false,
      cityLabel: null,
      expiresAt: null,
      content: { ...baseContent, citySlug: null, cityLabel: null, expiresAt: null },
    } as never)
    renderAt()
    expect(await screen.findByText('این آگهی تأیید نشد.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'بستن آگهی' })).not.toBeInTheDocument()
    expect(screen.queryByText(/نمایش تا/)).not.toBeInTheDocument()
  })
})

describe('actions', () => {
  it('تمدید موفق پیام می‌دهد و داده را تازه می‌کند', async () => {
    renderAt()
    fireEvent.click(await screen.findByRole('button', { name: /تمدید/ }))
    expect(renewListing).toHaveBeenCalledWith('classified', 'tok')
    expect(await screen.findByText(/تمدید شد/)).toBeInTheDocument()
  })

  it('تمدید ناموفق پیام ApiError را نشان می‌دهد', async () => {
    vi.mocked(renewListing).mockRejectedValue(new ApiError('سرویس در دسترس نیست'))
    renderAt()
    fireEvent.click(await screen.findByRole('button', { name: /تمدید/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('سرویس در دسترس نیست')
  })

  it('خطای غیر ApiError پیام عمومی می‌دهد و دکمه حین کار غیرفعال است', async () => {
    let reject: (error: unknown) => void = () => {}
    vi.mocked(renewListing).mockImplementation(
      () => new Promise((_resolve, rej) => { reject = rej }) as never,
    )
    renderAt()
    const button = await screen.findByRole('button', { name: /تمدید/ })
    fireEvent.click(button)
    expect(button).toBeDisabled()
    expect(button).toHaveTextContent('در حال انجام…')
    reject(new Error('boom'))
    expect(await screen.findByText(/کمی بعد دوباره تلاش کنید/)).toBeInTheDocument()
  })

  it('بستن آگهی فقط با تأیید انجام می‌شود', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    renderAt()
    fireEvent.click(await screen.findByRole('button', { name: 'بستن آگهی' }))
    expect(closeListing).not.toHaveBeenCalled()
    confirm.mockReturnValueOnce(true)
    fireEvent.click(screen.getByRole('button', { name: 'بستن آگهی' }))
    await waitFor(() => expect(closeListing).toHaveBeenCalledWith('classified', 'tok'))
    expect(await screen.findByText(/آگهی بسته شد/)).toBeInTheDocument()
  })
})

describe('edit form', () => {
  it('باز و بسته می‌شود و همهٔ ورودی‌ها را به روز می‌کند', async () => {
    renderAt()
    fireEvent.click(await screen.findByRole('button', { name: 'ویرایش آگهی' }))
    expect(document.querySelector('.listing-status__form')).not.toBeNull()
    fireEvent.change(screen.getByLabelText('عنوان'), { target: { value: 'تازه' } })
    fireEvent.change(screen.getByLabelText('توضیحات'), { target: { value: 'متن تازه' } })
    fireEvent.change(screen.getByLabelText('دسته'), { target: { value: 'bikes' } })
    fireEvent.change(screen.getByLabelText('شهر'), { target: { value: 'uppsala' } })
    fireEvent.change(screen.getByLabelText('نام تماس'), { target: { value: 'رضا' } })
    fireEvent.change(screen.getByLabelText('ایمیل تماس'), { target: { value: 'r@e.se' } })
    fireEvent.change(screen.getByLabelText('شماره تماس (اختیاری)'), { target: { value: '0702' } })
    fireEvent.change(screen.getByLabelText('نوع قیمت'), { target: { value: 'free' } })
    fireEvent.change(screen.getByLabelText('مبلغ (کرون)'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'انصراف' }))
    expect(document.querySelector('.listing-status__form')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'ویرایش آگهی' }))
    fireEvent.click(screen.getByRole('button', { name: 'بستن فرم ویرایش' }))
    expect(document.querySelector('.listing-status__form')).toBeNull()
  })

  it('مبلغ نامعتبر را رد می‌کند و درخواست نمی‌فرستد', async () => {
    renderAt()
    fireEvent.click(await screen.findByRole('button', { name: 'ویرایش آگهی' }))
    fireEvent.change(screen.getByLabelText('مبلغ (کرون)'), { target: { value: 'abc' } })
    fireEvent.submit(document.querySelector('.listing-status__form')!)
    expect(await screen.findByText('مبلغ معتبر نیست')).toBeInTheDocument()
    expect(updateListing).not.toHaveBeenCalled()
  })

  it('ذخیرهٔ موفق متفرقه payload درست می‌فرستد', async () => {
    renderAt()
    fireEvent.click(await screen.findByRole('button', { name: 'ویرایش آگهی' }))
    fireEvent.change(screen.getByLabelText('عنوان'), { target: { value: '  تازه  ' } })
    fireEvent.change(screen.getByLabelText('شهر'), { target: { value: 'uppsala' } })
    fireEvent.change(screen.getByLabelText('شماره تماس (اختیاری)'), { target: { value: '  ' } })
    fireEvent.submit(document.querySelector('.listing-status__form')!)
    await waitFor(() => expect(updateListing).toHaveBeenCalled())
    expect(updateListing).toHaveBeenCalledWith(
      'classified',
      'tok',
      expect.objectContaining({
        title: '  تازه  ',
        citySlug: 'uppsala',
        contactPhone: null,
        priceAmount: 100,
      }),
    )
    expect(await screen.findByText(/تغییرات ذخیره شد/)).toBeInTheDocument()
  })

  it('مبلغ خالی با قیمت توافقی null می‌شود', async () => {
    renderAt()
    fireEvent.click(await screen.findByRole('button', { name: 'ویرایش آگهی' }))
    fireEvent.change(screen.getByLabelText('نوع قیمت'), { target: { value: 'negotiable' } })
    fireEvent.change(screen.getByLabelText('مبلغ (کرون)'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('شهر'), { target: { value: '' } })
    fireEvent.submit(document.querySelector('.listing-status__form')!)
    await waitFor(() => expect(updateListing).toHaveBeenCalled())
    expect(updateListing).toHaveBeenCalledWith(
      'classified',
      'tok',
      expect.objectContaining({ priceType: 'negotiable', priceAmount: null, citySlug: null }),
    )
  })

  it('فرم کاری حقوق نامعتبر و بازهٔ برعکس را رد می‌کند', async () => {
    vi.mocked(fetchListingStatus).mockResolvedValue(job as never)
    renderAt('job')
    fireEvent.click(await screen.findByRole('button', { name: 'ویرایش آگهی' }))
    fireEvent.change(screen.getByLabelText('حداقل حقوق (کرون)'), { target: { value: 'x' } })
    fireEvent.submit(document.querySelector('.listing-status__form')!)
    expect(await screen.findByText('حداقل حقوق معتبر نیست')).toBeInTheDocument()
    expect(updateListing).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText(/حداقل حقوق/), { target: { value: '30000' } })
    fireEvent.change(screen.getByLabelText(/حداکثر حقوق/), { target: { value: 'x' } })
    fireEvent.submit(document.querySelector('.listing-status__form')!)
    expect(await screen.findByText('حداکثر حقوق معتبر نیست')).toBeInTheDocument()
    expect(updateListing).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText(/حداقل حقوق/), { target: { value: '9' } })
    fireEvent.change(screen.getByLabelText(/حداکثر حقوق/), { target: { value: '1' } })
    fireEvent.submit(document.querySelector('.listing-status__form')!)
    expect(await screen.findByText(/نباید بیشتر از حداکثر/)).toBeInTheDocument()
    expect(updateListing).not.toHaveBeenCalled()
  })

  it('ذخیرهٔ موفق کاری payload درست می‌فرستد و همهٔ ورودی‌ها را به روز می‌کند', async () => {
    vi.mocked(fetchListingStatus).mockResolvedValue(job as never)
    renderAt('job')
    fireEvent.click(await screen.findByRole('button', { name: 'ویرایش آگهی' }))
    fireEvent.change(screen.getByLabelText('نام کارفرما'), { target: { value: 'شرکت تازه' } })
    fireEvent.change(screen.getByLabelText('نوع همکاری'), { target: { value: 'part-time' } })
    fireEvent.change(screen.getByLabelText('ایمیل تماس'), { target: { value: 'new@e.se' } })
    fireEvent.change(screen.getByLabelText('شهر'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('نشانی درخواست (اختیاری)'), { target: { value: ' ' } })
    fireEvent.change(screen.getByLabelText('حداکثر حقوق (کرون)'), { target: { value: '' } })
    fireEvent.submit(document.querySelector('.listing-status__form')!)
    await waitFor(() => expect(updateListing).toHaveBeenCalled())
    expect(updateListing).toHaveBeenCalledWith(
      'job',
      'tok',
      expect.objectContaining({
        companyName: 'شرکت تازه',
        employmentType: 'part-time',
        citySlug: null,
        applyUrl: null,
        salaryMax: null,
        salaryMin: 30000,
      }),
    )
  })

  it('امکان حذف تصویر آگهی متفرقه در فرم ویرایش وجود دارد', async () => {
    vi.mocked(fetchListingStatus).mockResolvedValue({
      ...classified,
      content: { ...baseContent, imageUrl: '/uploads/old.webp' },
    } as never)
    renderAt('classified')
    fireEvent.click(await screen.findByRole('button', { name: 'ویرایش آگهی' }))
    expect(screen.getByAltText('تصویر فعلی آگهی')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'حذف تصویر' }))
    fireEvent.submit(document.querySelector('.listing-status__form')!)
    await waitFor(() => expect(updateListing).toHaveBeenCalled())
    expect(updateListing).toHaveBeenCalledWith(
      'classified',
      'tok',
      expect.objectContaining({
        imageUrl: null,
        imageWidth: null,
        imageHeight: null,
      }),
    )
  })
})
