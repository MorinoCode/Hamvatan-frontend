import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage/ForgotPasswordPage'
import LoginPage from '@/pages/LoginPage/LoginPage'
import ResetPasswordPage from '@/pages/ResetPasswordPage/ResetPasswordPage'
import SignupPage from '@/pages/SignupPage/SignupPage'
import VerifyEmailPage from '@/pages/VerifyEmailPage/VerifyEmailPage'
import { ApiError } from '@/services/apiClient'

const api = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  login: vi.fn(),
  signup: vi.fn(),
  verifyTwoFactor: vi.fn(),
  verifyEmail: vi.fn(),
  resendVerification: vi.fn(),
  resetPassword: vi.fn(),
  forgotPassword: vi.fn(),
  logout: vi.fn(),
  stepUp: vi.fn(),
}))

vi.mock('@/services/authService', () => api)

const lbl = (text: string) => new RegExp(`^${text}\\*?$`)

const USER = {
  id: '1',
  email: 'a@example.test',
  displayName: 'Ali',
  role: 'user',
  emailVerified: false,
  createdAt: '2026-01-01',
}

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname + location.search}</div>
}

function renderAt(entry: string | { pathname: string; state?: unknown }, routes: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          {routes}
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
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
  api.fetchCurrentUser.mockResolvedValue({ user: null })
})

describe('LoginPage edges', () => {
  const loginRoute = <Route path="/login" element={<LoginPage />} />

  it('a signed-in user rendered on the bare page is redirected to state.from', async () => {
    api.fetchCurrentUser.mockResolvedValue({ user: USER })
    renderAt({ pathname: '/login', state: { from: '/jobs' } }, loginRoute)
    expect(await screen.findByTestId('location')).toHaveTextContent(/^\/jobs$/)
  })

  it('empty submit shows required-field errors and does not call the API', async () => {
    const user = userEvent.setup()
    renderAt('/login', loginRoute)
    await user.click(await screen.findByRole('button', { name: 'ورود به سایت' }))
    expect(await screen.findByText('ایمیل را وارد کنید')).toBeInTheDocument()
    expect(screen.getByText('رمز عبور را وارد کنید')).toBeInTheDocument()
    expect(api.login).not.toHaveBeenCalled()
  })

  it('a 2FA response without a challenge token keeps the password form and does not navigate', async () => {
    const user = userEvent.setup()
    api.login.mockResolvedValue({ requires2fa: true })
    renderAt('/login', loginRoute)
    await user.type(await screen.findByLabelText(lbl('ایمیل')), 'a@example.test')
    await user.type(screen.getByLabelText(lbl('رمز عبور')), 'Secret12345')
    await user.click(screen.getByRole('button', { name: 'ورود به سایت' }))
    await waitFor(() => expect(api.login).toHaveBeenCalled())
    expect(screen.queryByLabelText(lbl('کد تأیید دو مرحله‌ای'))).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ورود به سایت' })).toBeInTheDocument()
    expect(screen.queryByTestId('location')).not.toBeInTheDocument()
  })

  it('the back button leaves the 2FA step, clearing the code and the stale verify error', async () => {
    const user = userEvent.setup()
    api.login.mockResolvedValue({ requires2fa: true, challengeToken: 'c'.repeat(40) })
    api.verifyTwoFactor.mockRejectedValue(new ApiError('کد نادرست است', { status: 401 }))
    renderAt('/login', loginRoute)
    await user.type(await screen.findByLabelText(lbl('ایمیل')), 'a@example.test')
    await user.type(screen.getByLabelText(lbl('رمز عبور')), 'Secret12345')
    await user.click(screen.getByRole('button', { name: 'ورود به سایت' }))

    await user.type(await screen.findByLabelText(lbl('کد تأیید دو مرحله‌ای')), '123456')
    await user.click(screen.getByRole('button', { name: 'تأیید و ورود' }))
    expect(await screen.findByText('کد نادرست است')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'بازگشت' }))
    expect(screen.getByRole('button', { name: 'ورود به سایت' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'ورود به سایت' }))
    const code = await screen.findByLabelText(lbl('کد تأیید دو مرحله‌ای'))
    expect(code).toHaveValue('')
    expect(screen.queryByText('کد نادرست است')).not.toBeInTheDocument()
  })
})

describe('SignupPage edges', () => {
  const route = <Route path="/signup" element={<SignupPage />} />

  it('empty submit flags every field and does not call the API', async () => {
    const user = userEvent.setup()
    renderAt('/signup', route)
    await user.click(screen.getByRole('button', { name: 'ثبت‌نام' }))
    expect(screen.getByLabelText(lbl('نام نمایشی'))).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('ایمیل را وارد کنید')).toBeInTheDocument()
    expect(screen.getByLabelText(lbl('رمز عبور'))).toHaveAttribute('aria-invalid', 'true')
    expect(api.signup).not.toHaveBeenCalled()
  })

  it('rejects a one-letter name and a short password', async () => {
    const user = userEvent.setup()
    renderAt('/signup', route)
    await user.type(screen.getByLabelText(lbl('نام نمایشی')), 'A')
    await user.type(screen.getByLabelText(lbl('ایمیل')), 'a@example.test')
    await user.type(screen.getByLabelText(lbl('رمز عبور')), 'short')
    await user.click(screen.getByRole('button', { name: 'ثبت‌نام' }))
    expect(screen.getByText('نام باید حداقل ۲ نویسه باشد')).toBeInTheDocument()
    expect(screen.getByText('رمز عبور باید حداقل ۱۰ نویسه باشد')).toBeInTheDocument()
    expect(api.signup).not.toHaveBeenCalled()
  })

  it('maps server field errors onto the matching inputs and stays on the page', async () => {
    const user = userEvent.setup()
    api.signup.mockRejectedValue(
      new ApiError('اطلاعات ارسالی معتبر نیست', {
        status: 422,
        fields: { email: 'این ایمیل قبلاً ثبت شده است' },
      }),
    )
    renderAt('/signup', route)
    await user.type(screen.getByLabelText(lbl('نام نمایشی')), '  Ali  ')
    await user.type(screen.getByLabelText(lbl('ایمیل')), ' a@example.test ')
    await user.type(screen.getByLabelText(lbl('رمز عبور')), 'Secret12345')
    await user.click(screen.getByRole('button', { name: 'ثبت‌نام' }))
    expect(await screen.findByText('این ایمیل قبلاً ثبت شده است')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('اطلاعات ارسالی معتبر نیست')
    expect(api.signup).toHaveBeenCalledWith({ displayName: 'Ali', email: 'a@example.test', password: 'Secret12345' })
    expect(screen.queryByTestId('location')).not.toBeInTheDocument()
  })
})

describe('ResetPasswordPage edges', () => {
  const routes = (
    <>
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
    </>
  )

  it('without a token, a valid password still reports an invalid link and never calls the API', async () => {
    const user = userEvent.setup()
    renderAt('/reset-password', routes)
    await user.type(screen.getByLabelText(lbl('رمز عبور جدید')), 'Secret12345')
    await user.type(screen.getByLabelText(lbl('تأیید رمز عبور جدید')), 'Secret12345')
    await user.click(screen.getByRole('button', { name: 'تغییر رمز عبور' }))
    expect(screen.getByRole('alert')).toHaveTextContent('لینک بازیابی نامعتبر است')
    expect(api.resetPassword).not.toHaveBeenCalled()
  })

  it('validates empty, short and mismatched passwords', async () => {
    const user = userEvent.setup()
    renderAt('/reset-password/tok', routes)
    await user.click(screen.getByRole('button', { name: 'تغییر رمز عبور' }))
    expect(screen.getByRole('alert')).toHaveTextContent('رمز عبور را وارد کنید')

    await user.type(screen.getByLabelText(lbl('رمز عبور جدید')), 'short')
    await user.click(screen.getByRole('button', { name: 'تغییر رمز عبور' }))
    expect(screen.getByRole('alert')).toHaveTextContent('رمز عبور باید حداقل ۱۰ نویسه باشد')

    await user.type(screen.getByLabelText(lbl('رمز عبور جدید')), '-long-enough')
    await user.type(screen.getByLabelText(lbl('تأیید رمز عبور جدید')), 'different-value')
    await user.click(screen.getByRole('button', { name: 'تغییر رمز عبور' }))
    expect(screen.getByRole('alert')).toHaveTextContent('رمزها مطابقت ندارند')
    expect(api.resetPassword).not.toHaveBeenCalled()
  })

  it('shows a busy label while submitting and goes to /login on success', async () => {
    const user = userEvent.setup()
    const d = deferred<unknown>()
    api.resetPassword.mockReturnValue(d.promise)
    renderAt('/reset-password/tok-1', routes)
    await user.type(screen.getByLabelText(lbl('رمز عبور جدید')), 'Secret12345')
    await user.type(screen.getByLabelText(lbl('تأیید رمز عبور جدید')), 'Secret12345')
    await user.click(screen.getByRole('button', { name: 'تغییر رمز عبور' }))
    expect(screen.getByRole('button', { name: 'در حال تغییر…' })).toBeDisabled()
    d.resolve({ ok: true })
    expect(await screen.findByTestId('location')).toHaveTextContent(/^\/login$/)
    expect(api.resetPassword).toHaveBeenCalledWith({ token: 'tok-1', password: 'Secret12345' })
  })

  it.each([
    ['the server message', new Error('توکن منقضی شده است'), 'توکن منقضی شده است'],
    ['a generic fallback', new Error(''), 'لینک بازیابی نامعتبر است'],
  ])('on failure without field errors shows %s', async (_label, err, shown) => {
    const user = userEvent.setup()
    api.resetPassword.mockRejectedValue(err)
    renderAt('/reset-password/tok', routes)
    await user.type(screen.getByLabelText(lbl('رمز عبور جدید')), 'Secret12345')
    await user.type(screen.getByLabelText(lbl('تأیید رمز عبور جدید')), 'Secret12345')
    await user.click(screen.getByRole('button', { name: 'تغییر رمز عبور' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(shown)
    expect(screen.getByRole('button', { name: 'تغییر رمز عبور' })).toBeEnabled()
  })
})

describe('ForgotPasswordPage edges', () => {
  const routes = <Route path="/forgot-password" element={<ForgotPasswordPage />} />

  it('a blank email is rejected client-side', async () => {
    const user = userEvent.setup()
    renderAt('/forgot-password', routes)
    await user.type(screen.getByLabelText(lbl('ایمیل')), '   ')
    await user.click(screen.getByRole('button', { name: 'ارسال لینک بازیابی' }))
    expect(screen.getByRole('alert')).toHaveTextContent('ایمیل را وارد کنید')
    expect(api.forgotPassword).not.toHaveBeenCalled()
  })

  it.each([
    ['the server message', new Error('تعداد درخواست‌ها زیاد است'), 'تعداد درخواست‌ها زیاد است'],
    ['a generic fallback', new Error(''), 'خطا در ارسال درخواست'],
  ])('on failure shows %s', async (_label, err, shown) => {
    const user = userEvent.setup()
    api.forgotPassword.mockRejectedValue(err)
    renderAt('/forgot-password', routes)
    await user.type(screen.getByLabelText(lbl('ایمیل')), 'a@example.test')
    await user.click(screen.getByRole('button', { name: 'ارسال لینک بازیابی' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(shown)
    expect(screen.getByRole('button', { name: 'ارسال لینک بازیابی' })).toBeEnabled()
  })

  it('after a successful request the confirmation offers a way to /login', async () => {
    const user = userEvent.setup()
    api.forgotPassword.mockResolvedValue({ ok: true })
    renderAt('/forgot-password', routes)
    await user.type(screen.getByLabelText(lbl('ایمیل')), 'a@example.test')
    await user.click(screen.getByRole('button', { name: 'ارسال لینک بازیابی' }))
    expect(await screen.findByRole('heading', { name: 'ایمیل بازیابی ارسال شد' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'ورود به سایت' }))
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/login$/)
  })
})

describe('VerifyEmailPage edges', () => {
  const routes = (
    <>
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/verify-email/:token" element={<VerifyEmailPage />} />
    </>
  )

  it('without a token reports an invalid token and never calls the API', async () => {
    renderAt('/verify-email', routes)
    expect(await screen.findByRole('alert')).toHaveTextContent('توکن تأیید نامعتبر است')
    expect(screen.getByText('نتیجهٔ تأیید ایمیل')).toBeInTheDocument()
    expect(api.verifyEmail).not.toHaveBeenCalled()
  })

  it('shows a progress message while verifying', async () => {
    api.verifyEmail.mockReturnValue(new Promise(() => {}))
    renderAt('/verify-email/tok', routes)
    expect(await screen.findByText('در حال تأیید…')).toBeInTheDocument()
  })

  it.each([
    ['the server message', new Error('توکن منقضی شده است'), 'توکن منقضی شده است'],
    ['a generic fallback', new Error(''), 'تأیید ایمیل با خطا مواجه شد'],
  ])('a failed verification shows %s; guests get no resend button', async (_l, err, shown) => {
    api.verifyEmail.mockRejectedValue(err)
    renderAt('/verify-email/tok', routes)
    expect(await screen.findByRole('alert')).toHaveTextContent(shown)
    await waitFor(() => expect(api.fetchCurrentUser).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'ارسال دوباره لینک تأیید' })).not.toBeInTheDocument()
  })

  it.each([
    [{ alreadyVerified: false }, 'لینک تأیید دوباره ارسال شد.'],
    [{ alreadyVerified: true }, 'ایمیل شما قبلاً تأیید شده است.'],
  ])('a signed-in user can resend the link (%o)', async (res, shown) => {
    const user = userEvent.setup()
    api.fetchCurrentUser.mockResolvedValue({ user: USER })
    api.verifyEmail.mockRejectedValue(new Error('توکن منقضی شده است'))
    const d = deferred<unknown>()
    api.resendVerification.mockReturnValue(d.promise)
    renderAt('/verify-email/tok', routes)
    await user.click(await screen.findByRole('button', { name: 'ارسال دوباره لینک تأیید' }))
    expect(screen.getByRole('button', { name: 'در حال ارسال…' })).toBeDisabled()
    d.resolve(res)
    expect(await screen.findByText(shown)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ارسال دوباره لینک تأیید' })).toBeEnabled()
    expect(api.resendVerification).toHaveBeenCalledTimes(1)
  })

  it.each([
    [new Error('محدودیت ارسال'), 'محدودیت ارسال'],
    [undefined, 'برای ارسال دوباره باید وارد حساب کاربری شده باشید.'],
  ])('a failed resend shows its reason (%s)', async (err, shown) => {
    const user = userEvent.setup()
    api.fetchCurrentUser.mockResolvedValue({ user: USER })
    api.verifyEmail.mockRejectedValue(new Error('توکن منقضی شده است'))
    api.resendVerification.mockRejectedValue(err)
    renderAt('/verify-email/tok', routes)
    await user.click(await screen.findByRole('button', { name: 'ارسال دوباره لینک تأیید' }))
    expect(await screen.findByText(shown)).toBeInTheDocument()
  })

  it.each([
    [null, 'ورود به سایت', '/login'],
    [USER, 'رفتن به حساب کاربری', '/account'],
  ])('after verifying, user=%o is sent on via "%s" to %s', async (me, label, path) => {
    const user = userEvent.setup()
    api.fetchCurrentUser.mockResolvedValue({ user: me })
    api.verifyEmail.mockResolvedValue({ ok: true, emailVerified: true })
    renderAt('/verify-email/tok', routes)
    await user.click(await screen.findByRole('button', { name: label }))
    expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^${path}$`))
  })
})
