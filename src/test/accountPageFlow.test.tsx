import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { authKeys } from '@/hooks/useAuth'
import AccountPage from '@/pages/AccountPage/AccountPage'
import { ApiError } from '@/services/apiClient'

const api = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  logout: vi.fn(),
  login: vi.fn(),
  signup: vi.fn(),
  verifyTwoFactor: vi.fn(),
  stepUp: vi.fn(),
  fetchTwoFactorStatus: vi.fn(),
  setupTwoFactor: vi.fn(),
  enableTwoFactor: vi.fn(),
  disableTwoFactor: vi.fn(),
  resendVerification: vi.fn(),
}))

const listingsApi = vi.hoisted(() => ({
  fetchMyListings: vi.fn(),
  updateMyListing: vi.fn(),
  renewMyListing: vi.fn(),
  closeMyListing: vi.fn(),
  uploadClassifiedImage: vi.fn(),
}))

vi.mock('@/services/authService', () => api)
vi.mock('@/services/listingsService', () => listingsApi)
vi.mock('@/services/taxonomyService', () => ({
  fetchTaxonomy: vi.fn().mockRejectedValue(new Error('offline')),
}))

/** برچسب فیلد اجباری با «*» تمام می‌شود. */
const lbl = (text: string) => new RegExp(`^${text}\\*?$`)

const USER = {
  id: '1',
  email: 'ali@example.test',
  displayName: 'Ali',
  role: 'admin',
  emailVerified: true,
  createdAt: '2026-01-01',
}

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

function renderPage(initialEntry = '/account') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const utils = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/account" element={<AccountPage />} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { client, ...utils }
}

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  for (const fn of Object.values(listingsApi)) fn.mockReset()
  api.fetchCurrentUser.mockResolvedValue({ user: USER })
  api.fetchTwoFactorStatus.mockResolvedValue({ enabled: false })
  listingsApi.fetchMyListings.mockResolvedValue({ items: [] })
})

describe('AccountPage — auth states', () => {
  it('shows a loading state while the current user is pending', () => {
    api.fetchCurrentUser.mockReturnValue(new Promise(() => {}))
    renderPage()
    expect(screen.getByText('در حال بارگذاری…')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'خروج از حساب' })).not.toBeInTheDocument()
    expect(api.fetchTwoFactorStatus).not.toHaveBeenCalled()
  })

  it('asks a guest to log in and navigates to the login page', async () => {
    api.fetchCurrentUser.mockResolvedValue({ user: null })
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByRole('heading', { name: 'ورود به حساب کاربری' })).toBeInTheDocument()
    expect(api.fetchTwoFactorStatus).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'ورود به سایت' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
  })

  it('treats a failed /me request as logged out', async () => {
    api.fetchCurrentUser.mockRejectedValue(new ApiError('Unauthorized', { status: 401 }))
    renderPage()
    expect(await screen.findByRole('heading', { name: 'ورود به حساب کاربری' })).toBeInTheDocument()
  })

  it('shows profile details for a verified user without the resend button', async () => {
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Ali' })).toBeInTheDocument()
    expect(screen.getByText('ali@example.test')).toBeInTheDocument()
    expect(screen.getByText(/نقش: مدیر/)).toHaveTextContent(/تایید ایمیل: بله/)
    expect(screen.queryByRole('button', { name: 'ارسال لینک تأیید ایمیل' })).not.toBeInTheDocument()
  })

  it('falls back to the default role label when the user has none', async () => {
    api.fetchCurrentUser.mockResolvedValue({ user: { ...USER, role: null, emailVerified: false } })
    renderPage()
    expect(await screen.findByText(/نقش: کاربر/)).toHaveTextContent(/تایید ایمیل: خیر/)
  })

  it('logs out and returns to the home page', async () => {
    api.logout.mockResolvedValue({ ok: true })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'خروج از حساب' }))
    expect(api.logout).toHaveBeenCalled()
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/))
  })

  it('footer button navigates home', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'بازگشت به صفحه اصلی' }))
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/)
  })
})

describe('AccountPage — My Listings management', () => {
  const JOB_ITEM = {
    id: '11',
    slug: 'senior-dev',
    kind: 'job' as const,
    title: 'توسعه‌دهنده فرانت‌اند',
    status: 'active' as const,
    createdAt: '2026-12-01T10:00:00.000Z',
    categoryLabel: 'IT و برنامه‌نویسی',
    cityLabel: 'استکهلم',
    companyName: 'Hamvatan AB',
    duplicate: false,
    expiresAt: '2027-01-01T10:00:00.000Z',
    closedAt: null,
    renewedAt: null,
    renewalDays: 30,
    canEdit: true,
    canRenew: true,
    canClose: true,
    content: {
      title: 'توسعه‌دهنده فرانت‌اند',
      description: 'توضیحات کامل موقعیت شغلی فرانت‌اند',
      categorySlug: 'it',
      citySlug: 'stockholm',
      employmentType: 'full-time',
      companyName: 'Hamvatan AB',
      contactEmail: 'ali@example.test',
      contactPhone: '',
      applyUrl: '',
      salaryMin: 40000,
      salaryMax: 55000,
    },
  }

  it('shows empty state when user has no listings', async () => {
    renderPage()
    expect(await screen.findByText('هنوز هیچ آگهی‌ای ثبت نکرده‌اید.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ثبت اولین آگهی' })).toHaveAttribute('href', '/post-ad')
  })

  it('lists, edits, renews, and closes owned listings directly inside profile', async () => {
    listingsApi.fetchMyListings.mockResolvedValue({ items: [JOB_ITEM] })
    listingsApi.updateMyListing.mockResolvedValue({
      ...JOB_ITEM,
      title: 'توسعه‌دهنده ارشد ری‌اکت',
      status: 'pending_review',
      canRenew: false,
      content: { ...JOB_ITEM.content, title: 'توسعه‌دهنده ارشد ری‌اکت' },
    })
    listingsApi.renewMyListing.mockResolvedValue({
      ...JOB_ITEM,
      expiresAt: '2027-02-01T10:00:00.000Z',
    })
    listingsApi.closeMyListing.mockResolvedValue({
      ...JOB_ITEM,
      status: 'expired',
      closedAt: '2026-12-27T12:00:00.000Z',
      canEdit: false,
      canRenew: false,
      canClose: false,
    })

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('توسعه‌دهنده فرانت‌اند')).toBeInTheDocument()

    // تمدید
    await user.click(screen.getByRole('button', { name: 'تمدید ۳۰ روزه' }))
    expect(listingsApi.renewMyListing).toHaveBeenCalledWith('job', '11')
    expect(await screen.findByText(/برای 30 روز دیگر تمدید شد/)).toBeInTheDocument()

    // ویرایش
    await user.click(screen.getByRole('button', { name: 'ویرایش' }))
    const titleInput = screen.getByLabelText(lbl('عنوان آگهی'))
    await user.clear(titleInput)
    await user.type(titleInput, 'توسعه‌دهنده ارشد ری‌اکت')
    await user.click(screen.getByRole('button', { name: 'ذخیره تغییرات' }))

    expect(listingsApi.updateMyListing).toHaveBeenCalledWith(
      'job',
      '11',
      expect.objectContaining({ title: 'توسعه‌دهنده ارشد ری‌اکت' }),
    )
    expect(await screen.findByText('توسعه‌دهنده ارشد ری‌اکت')).toBeInTheDocument()

    // حذف / بستن
    await user.click(screen.getByRole('button', { name: 'حذف آگهی' }))
    expect(confirmSpy).toHaveBeenCalled()
    expect(listingsApi.closeMyListing).toHaveBeenCalledWith('job', '11')
    expect(await screen.findByText('بسته‌شده')).toBeInTheDocument()
    confirmSpy.mockRestore()
  })

  it('switches between the My Listings tab and Security Settings tab', async () => {
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByRole('tab', { name: 'آگهی‌های من' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('هنوز هیچ آگهی‌ای ثبت نکرده‌اید.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'ورود دومرحله‌ای (۲FA)' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'امنیت و تنظیمات حساب' }))
    expect(screen.getByRole('tab', { name: 'امنیت و تنظیمات حساب' })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByRole('heading', { name: 'ورود دومرحله‌ای (۲FA)' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'آگهی‌های من' }))
    expect(screen.getByRole('tab', { name: 'آگهی‌های من' })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByText('هنوز هیچ آگهی‌ای ثبت نکرده‌اید.')).toBeInTheDocument()
  })
})

describe('AccountPage — email verification resend', () => {
  beforeEach(() => {
    api.fetchCurrentUser.mockResolvedValue({ user: { ...USER, emailVerified: false } })
  })

  it('sends a verification link, disabling the button while sending', async () => {
    const d = deferred<{ ok: boolean; alreadyVerified: boolean }>()
    api.resendVerification.mockReturnValue(d.promise)
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'ارسال لینک تأیید ایمیل' }))
    expect(screen.getByRole('button', { name: 'در حال ارسال…' })).toBeDisabled()
    d.resolve({ ok: true, alreadyVerified: false })
    expect(await screen.findByText('لینک تأیید ایمیل ارسال شد.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ارسال لینک تأیید ایمیل' })).toBeEnabled()
  })

  it('tells the user when the email was already verified', async () => {
    api.resendVerification.mockResolvedValue({ ok: true, alreadyVerified: true })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'ارسال لینک تأیید ایمیل' }))
    expect(await screen.findByText('ایمیل شما قبلاً تأیید شده است.')).toBeInTheDocument()
  })

  it('shows the server error message, or a fallback when there is none', async () => {
    api.resendVerification
      .mockRejectedValueOnce(new ApiError('محدودیت ارسال'))
      .mockRejectedValueOnce(undefined)
    const user = userEvent.setup()
    renderPage()
    const button = await screen.findByRole('button', { name: 'ارسال لینک تأیید ایمیل' })
    await user.click(button)
    expect(await screen.findByText('محدودیت ارسال')).toBeInTheDocument()
    await user.click(button)
    expect(await screen.findByText('ارسال لینک تأیید ممکن نشد.')).toBeInTheDocument()
    expect(screen.queryByText('محدودیت ارسال')).not.toBeInTheDocument()
  })
})

describe('AccountPage — two-factor status', () => {
  it('shows a checking state until the 2FA status arrives', async () => {
    api.fetchTwoFactorStatus.mockReturnValue(new Promise(() => {}))
    renderPage('/account?tab=security')
    expect(await screen.findByText('در حال بررسی وضعیت ۲FA…')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'تنظیم ورود دومرحله‌ای' })).not.toBeInTheDocument()
  })

  it('fails closed with an alert when the status request fails', async () => {
    api.fetchTwoFactorStatus.mockRejectedValue(new Error('down'))
    renderPage('/account?tab=security')
    expect(await screen.findByText('دریافت وضعیت ورود دومرحله‌ای ممکن نشد؛ صفحه را تازه کنید.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'تنظیم ورود دومرحله‌ای' })).not.toBeInTheDocument()
  })

  it('ignores a stale status response once the user changed and a newer status arrived', async () => {
    const stale = deferred<{ enabled: boolean }>()
    api.fetchTwoFactorStatus.mockReturnValueOnce(stale.promise).mockResolvedValueOnce({ enabled: false })
    const { client } = renderPage('/account?tab=security')
    await screen.findByText('در حال بررسی وضعیت ۲FA…')

    act(() => client.setQueryData(authKeys.me, { user: { ...USER, displayName: 'Ali R' } }))
    expect(await screen.findByRole('button', { name: 'تنظیم ورود دومرحله‌ای' })).toBeInTheDocument()
    expect(api.fetchTwoFactorStatus).toHaveBeenCalledTimes(2)

    await act(async () => stale.resolve({ enabled: true }))
    expect(screen.queryByText('ورود دومرحله‌ای فعال است')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'تنظیم ورود دومرحله‌ای' })).toBeInTheDocument()
  })

  it('ignores a stale status failure once the user changed and a newer status arrived', async () => {
    const stale = deferred<{ enabled: boolean }>()
    api.fetchTwoFactorStatus.mockReturnValueOnce(stale.promise).mockResolvedValueOnce({ enabled: true })
    const { client } = renderPage('/account?tab=security')
    await screen.findByText('در حال بررسی وضعیت ۲FA…')

    act(() => client.setQueryData(authKeys.me, { user: { ...USER, displayName: 'Ali R' } }))
    expect(await screen.findByText('ورود دومرحله‌ای فعال است')).toBeInTheDocument()

    await act(async () => stale.reject(new Error('late')))
    expect(screen.getByText('ورود دومرحله‌ای فعال است')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'تنظیم ورود دومرحله‌ای' })).not.toBeInTheDocument()
  })
})

describe('AccountPage — enabling 2FA', () => {
  it('sets up 2FA, shows the QR and recovery codes, then enables with the trimmed code', async () => {
    const setup = deferred<{ qrDataUrl: string; recoveryCodes: string[] }>()
    api.setupTwoFactor.mockReturnValue(setup.promise)
    const enable = deferred<{ ok: boolean }>()
    api.enableTwoFactor.mockReturnValue(enable.promise)
    const user = userEvent.setup()
    renderPage('/account?tab=security')

    await user.click(await screen.findByRole('button', { name: 'تنظیم ورود دومرحله‌ای' }))
    expect(screen.getByRole('button', { name: 'در حال تنظیم…' })).toBeDisabled()
    setup.resolve({ qrDataUrl: 'data:image/png;base64,QR', recoveryCodes: ['aaa-111', 'bbb-222'] })

    expect(await screen.findByRole('img', { name: 'QR Code برای برنامه احراز هویت' })).toHaveAttribute(
      'src',
      'data:image/png;base64,QR',
    )
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['aaa-111', 'bbb-222'])
    expect(screen.queryByRole('button', { name: 'تنظیم ورود دومرحله‌ای' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(lbl('کد ۶ رقمی از برنامه احراز هویت')), ' 123456 ')
    await user.click(screen.getByRole('button', { name: 'تأیید و فعال‌سازی' }))
    expect(api.enableTwoFactor).toHaveBeenCalledWith('123456')
    expect(screen.getByRole('button', { name: 'در حال تأیید…' })).toBeDisabled()

    enable.resolve({ ok: true })
    expect(await screen.findByText('ورود دومرحله‌ای فعال است')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByText('aaa-111')).not.toBeInTheDocument()
  })

  it('renders the setup panel even when the server sends no recovery codes', async () => {
    api.setupTwoFactor.mockResolvedValue({ qrDataUrl: 'data:image/png;base64,QR' })
    const user = userEvent.setup()
    renderPage('/account?tab=security')
    await user.click(await screen.findByRole('button', { name: 'تنظیم ورود دومرحله‌ای' }))
    expect(await screen.findByRole('img', { name: 'QR Code برای برنامه احراز هویت' })).toBeInTheDocument()
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })

  it('shows the enable error on the code field, with a fallback when the error has no message', async () => {
    api.setupTwoFactor.mockResolvedValue({ qrDataUrl: 'data:x', recoveryCodes: [] })
    api.enableTwoFactor
      .mockRejectedValueOnce(new ApiError('کد منقضی شده'))
      .mockRejectedValueOnce(new ApiError(''))
    const user = userEvent.setup()
    renderPage('/account?tab=security')
    await user.click(await screen.findByRole('button', { name: 'تنظیم ورود دومرحله‌ای' }))
    const code = await screen.findByLabelText(lbl('کد ۶ رقمی از برنامه احراز هویت'))
    await user.type(code, '000000')
    const confirm = screen.getByRole('button', { name: 'تأیید و فعال‌سازی' })

    await user.click(confirm)
    expect(await screen.findByText('کد منقضی شده')).toBeInTheDocument()
    expect(code).toHaveAttribute('aria-invalid', 'true')
    expect(confirm).toBeEnabled()

    await user.click(confirm)
    expect(await screen.findByText('کد تأیید نادرست است')).toBeInTheDocument()
    expect(screen.getByRole('img')).toBeInTheDocument()
  })

  it('shows the setup error, with a fallback when the error has no message', async () => {
    api.setupTwoFactor
      .mockRejectedValueOnce(new ApiError('سرویس در دسترس نیست'))
      .mockRejectedValueOnce(new ApiError(''))
    const user = userEvent.setup()
    renderPage('/account?tab=security')
    const button = await screen.findByRole('button', { name: 'تنظیم ورود دومرحله‌ای' })
    await user.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent('سرویس در دسترس نیست')
    expect(button).toBeEnabled()
    await user.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent('خطا در تنظیم ۲FA')
  })
})

describe('AccountPage — disabling 2FA', () => {
  beforeEach(() => {
    api.fetchTwoFactorStatus.mockResolvedValue({ enabled: true })
  })

  it('requires both password and a 6+ character code before calling the API', async () => {
    const user = userEvent.setup()
    renderPage('/account?tab=security')
    const disable = await screen.findByRole('button', { name: 'غیرفعال‌سازی ورود دومرحله‌ای' })
    await user.click(disable)
    expect(screen.getByRole('alert')).toHaveTextContent('رمز عبور و کد تأیید را وارد کنید')

    await user.type(screen.getByLabelText(lbl('رمز عبور فعلی')), 'secret')
    await user.type(screen.getByLabelText(lbl('کد ۶ رقمی یا کد بازیابی')), ' 12345 ')
    await user.click(disable)
    expect(screen.getByRole('alert')).toHaveTextContent('رمز عبور و کد تأیید را وارد کنید')
    expect(api.disableTwoFactor).not.toHaveBeenCalled()
  })

  it('disables 2FA with trimmed code and returns to the setup offer', async () => {
    const d = deferred<{ ok: boolean }>()
    api.disableTwoFactor.mockReturnValue(d.promise)
    const user = userEvent.setup()
    renderPage('/account?tab=security')
    await user.type(await screen.findByLabelText(lbl('رمز عبور فعلی')), 'secret')
    await user.type(screen.getByLabelText(lbl('کد ۶ رقمی یا کد بازیابی')), ' 123456 ')
    await user.click(screen.getByRole('button', { name: 'غیرفعال‌سازی ورود دومرحله‌ای' }))

    expect(api.disableTwoFactor).toHaveBeenCalledWith({ password: 'secret', code: '123456' })
    expect(screen.getByRole('button', { name: 'در حال غیرفعال‌سازی…' })).toBeDisabled()
    d.resolve({ ok: true })
    expect(await screen.findByRole('button', { name: 'تنظیم ورود دومرحله‌ای' })).toBeInTheDocument()
    expect(screen.queryByText('ورود دومرحله‌ای فعال است')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the disable error, with a fallback when the error has no message', async () => {
    api.disableTwoFactor
      .mockRejectedValueOnce(new ApiError('رمز اشتباه است'))
      .mockRejectedValueOnce(new ApiError(''))
    const user = userEvent.setup()
    renderPage('/account?tab=security')
    await user.type(await screen.findByLabelText(lbl('رمز عبور فعلی')), 'wrong')
    await user.type(screen.getByLabelText(lbl('کد ۶ رقمی یا کد بازیابی')), '123456')
    const disable = screen.getByRole('button', { name: 'غیرفعال‌سازی ورود دومرحله‌ای' })

    await user.click(disable)
    expect(await screen.findByRole('alert')).toHaveTextContent('رمز اشتباه است')
    expect(disable).toBeEnabled()
    expect(screen.getByText('ورود دومرحله‌ای فعال است')).toBeInTheDocument()

    await user.click(disable)
    expect(await screen.findByRole('alert')).toHaveTextContent('خطا در غیرفعال‌سازی')
  })
})
