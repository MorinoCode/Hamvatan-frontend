import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RequireAuth from '@/components/RequireAuth/RequireAuth'
import RequireGuest from '@/components/RequireGuest/RequireGuest'
import { authKeys } from '@/hooks/useAuth'
import { safeRedirectTarget } from '@/lib/safeRedirect'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage/ForgotPasswordPage'
import LoginPage from '@/pages/LoginPage/LoginPage'
import ResetPasswordPage from '@/pages/ResetPasswordPage/ResetPasswordPage'
import SignupPage from '@/pages/SignupPage/SignupPage'
import VerifyEmailPage from '@/pages/VerifyEmailPage/VerifyEmailPage'
import { ApiError } from '@/services/apiClient'
import { headTagsHtml } from '../../server/head.mjs'

const api = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  fetchAuthProviders: vi.fn(),
  login: vi.fn(),
  loginWithGoogle: vi.fn(),
  loginWithApple: vi.fn(),
  signup: vi.fn(),
  verifyTwoFactor: vi.fn(),
  verifyEmail: vi.fn(),
  resendVerification: vi.fn(),
  resetPassword: vi.fn(),
  forgotPassword: vi.fn(),
  logout: vi.fn(),
  stepUp: vi.fn(),
}))

const socialClient = vi.hoisted(() => ({
  requestGoogleIdToken: vi.fn(),
  requestAppleIdToken: vi.fn(),
}))

vi.mock('@/services/authService', () => api)
vi.mock('@/lib/socialAuthClient', () => socialClient)

/** برچسب فیلد اجباری با «*» تمام می‌شود. */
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

function renderAt(
  entry: string | { pathname: string; state?: unknown },
  routes: ReactNode,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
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

const guestLogin = (
  <Route
    path="/login"
    element={
      <RequireGuest>
        <LoginPage />
      </RequireGuest>
    }
  />
)

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  for (const fn of Object.values(socialClient)) fn.mockReset()
  api.fetchCurrentUser.mockResolvedValue({ user: null })
  api.fetchAuthProviders.mockResolvedValue({
    google: { enabled: true, clientId: 'google-cid' },
    apple: { enabled: true, clientId: 'se.hamvatan.web', redirectUri: 'https://hamvatan.se/login' },
  })
})

afterEach(() => {
  document.head.querySelectorAll('meta[name="robots"], meta[name="referrer"]').forEach((el) => el.remove())
})

describe('safeRedirectTarget', () => {
  it('فقط مسیر داخلی را می‌پذیرد و بقیه به /account برمی‌گردند', () => {
    expect(safeRedirectTarget('/post-ad?x=1')).toBe('/post-ad?x=1')
    for (const bad of ['//evil.test', '/\\evil.test', 'https://evil.test', 'javascript:alert(1)', '/a\nb', 42, null]) {
      expect(safeRedirectTarget(bad)).toBe('/account')
    }
  })
})

describe('RequireGuest / RequireAuth', () => {
  it('کاربر واردشده روی /login به state.from داخلی می‌رود', async () => {
    api.fetchCurrentUser.mockResolvedValue({ user: USER })
    renderAt({ pathname: '/login', state: { from: '/post-ad' } }, guestLogin)
    expect(await screen.findByTestId('location')).toHaveTextContent('/post-ad')
  })

  it('state.from خارجی نادیده گرفته می‌شود و به /account می‌رود', async () => {
    api.fetchCurrentUser.mockResolvedValue({ user: USER })
    renderAt({ pathname: '/login', state: { from: '//evil.test/x' } }, guestLogin)
    expect(await screen.findByTestId('location')).toHaveTextContent(/^\/account$/)
  })

  it('مهمان روی /account به /login با state.from هدایت می‌شود و بعد از ورود برمی‌گردد', async () => {
    api.login.mockResolvedValue({ user: USER })
    renderAt(
      '/account',
      <>
        {guestLogin}
        <Route
          path="/account"
          element={
            <RequireAuth>
              <p>صفحهٔ حساب</p>
            </RequireAuth>
          }
        />
      </>,
    )
    fireEvent.change(await screen.findByLabelText(lbl('ایمیل')), { target: { value: 'a@example.test' } })
    fireEvent.change(screen.getByLabelText(lbl('رمز عبور')), { target: { value: 'Secret12345' } })
    api.fetchCurrentUser.mockResolvedValue({ user: USER })
    fireEvent.click(screen.getByRole('button', { name: 'ورود به سایت' }))
    expect(await screen.findByText('صفحهٔ حساب')).toBeInTheDocument()
  })

  it('ثبت‌نام با state.from پس از موفقیت کاربر را به همان مسیر (مثلاً /post-ad) برمی‌گرداند', async () => {
    api.signup.mockResolvedValue({ user: USER })
    renderAt(
      { pathname: '/signup', state: { from: '/post-ad' } },
      <Route path="/signup" element={<SignupPage />} />,
    )
    fireEvent.change(await screen.findByLabelText(lbl('ایمیل')), { target: { value: 'sara@example.se' } })
    fireEvent.change(screen.getByLabelText(lbl('رمز عبور')), { target: { value: 'StrongPass123!' } })
    api.fetchCurrentUser.mockResolvedValue({ user: USER })
    fireEvent.click(screen.getByRole('button', { name: 'ثبت‌نام' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/post-ad')
  })
})

describe('LoginPage', () => {
  it('پاسخ 202 فرم کد ۲FA را نشان می‌دهد و بعد از تأیید به مقصد می‌رود', async () => {
    api.login.mockResolvedValue({ requires2fa: true, challengeToken: 'c'.repeat(40), expiresIn: 300 })
    api.verifyTwoFactor.mockResolvedValue({ user: USER })
    renderAt({ pathname: '/login', state: { from: '/jobs' } }, guestLogin)

    fireEvent.change(await screen.findByLabelText(lbl('ایمیل')), { target: { value: 'a@example.test' } })
    fireEvent.change(screen.getByLabelText(lbl('رمز عبور')), { target: { value: 'Secret12345' } })
    fireEvent.click(screen.getByRole('button', { name: 'ورود به سایت' }))

    const codeInput = await screen.findByLabelText(lbl('کد تأیید دو مرحله‌ای'))
    fireEvent.change(codeInput, { target: { value: '12345' } })
    fireEvent.click(screen.getByRole('button', { name: 'تأیید و ورود' }))
    expect(await screen.findByText('کد ۶ رقمی یا کد بازیابی را وارد کنید')).toBeInTheDocument()
    expect(api.verifyTwoFactor).not.toHaveBeenCalled()

    fireEvent.change(codeInput, { target: { value: 'ABCD-EFGH' } })
    fireEvent.click(screen.getByRole('button', { name: 'تأیید و ورود' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/jobs')
    expect(api.verifyTwoFactor).toHaveBeenCalledWith({ challengeToken: 'c'.repeat(40), code: 'ABCD-EFGH' })
  })

  it('401 invalid_credentials پیام یکسان سرور را نشان می‌دهد', async () => {
    api.login.mockRejectedValue(new ApiError('ایمیل یا رمز عبور نادرست است', { status: 401, code: 'invalid_credentials' }))
    renderAt('/login', guestLogin)
    fireEvent.change(await screen.findByLabelText(lbl('ایمیل')), { target: { value: 'a@example.test' } })
    fireEvent.change(screen.getByLabelText(lbl('رمز عبور')), { target: { value: 'wrong' } })
    fireEvent.click(screen.getByRole('button', { name: 'ورود به سایت' }))
    expect(await screen.findByText('ایمیل یا رمز عبور نادرست است')).toBeInTheDocument()
  })
})

describe('SignupPage', () => {
  it('ثبت‌نام موفق فقط با ایمیل و رمز عبور به /account می‌رود', async () => {
    api.signup.mockResolvedValue({ user: USER })
    renderAt(
      '/signup',
      <Route
        path="/signup"
        element={
          <RequireGuest>
            <SignupPage />
          </RequireGuest>
        }
      />,
    )
    expect(screen.queryByLabelText(lbl('نام نمایشی'))).not.toBeInTheDocument()
    fireEvent.change(await screen.findByLabelText(lbl('ایمیل')), { target: { value: 'a@example.test' } })
    fireEvent.change(screen.getByLabelText(lbl('رمز عبور')), { target: { value: 'Secret12345' } })
    fireEvent.click(screen.getByRole('button', { name: 'ثبت‌نام' }))
    expect(await screen.findByTestId('location')).toHaveTextContent(/^\/account$/)
  })

  it('دکمه‌های ورود با اپل و گوگل جریان OAuth را اجرا و کاربر را هدایت می‌کنند', async () => {
    socialClient.requestGoogleIdToken.mockResolvedValue({ idToken: 'g-tok', nonce: 'g-nonce' })
    api.loginWithGoogle.mockResolvedValue({ user: USER })
    renderAt({ pathname: '/login', state: { from: '/post-ad' } }, guestLogin)

    const googleBtn = await screen.findByRole('button', { name: 'ورود با گوگل' })
    expect(screen.getByRole('button', { name: 'ورود با اپل' })).toBeInTheDocument()
    await waitFor(() => expect(api.fetchAuthProviders).toHaveBeenCalled())
    fireEvent.click(googleBtn)

    await waitFor(() =>
      expect(api.loginWithGoogle).toHaveBeenCalledWith({ idToken: 'g-tok', nonce: 'g-nonce' }),
    )
    expect(await screen.findByTestId('location')).toHaveTextContent('/post-ad')
  })

  it('ورود با اپل نام اولین ورود و nonce را می‌فرستد و کاربر را هدایت می‌کند', async () => {
    socialClient.requestAppleIdToken.mockResolvedValue({
      idToken: 'a-tok',
      nonce: 'a-nonce',
      user: { firstName: 'مرتضی', lastName: 'رضایی' },
    })
    api.loginWithApple.mockResolvedValue({ user: USER })
    renderAt(
      { pathname: '/signup', state: { from: '/post-ad' } },
      <Route path="/signup" element={<SignupPage />} />,
    )

    const appleBtn = await screen.findByRole('button', { name: 'ثبت‌نام با اپل' })
    await waitFor(() => expect(api.fetchAuthProviders).toHaveBeenCalled())
    fireEvent.click(appleBtn)

    await waitFor(() =>
      expect(api.loginWithApple).toHaveBeenCalledWith({
        idToken: 'a-tok',
        nonce: 'a-nonce',
        user: { firstName: 'مرتضی', lastName: 'رضایی' },
      }),
    )
    expect(await screen.findByTestId('location')).toHaveTextContent('/post-ad')
  })
})

describe('ForgotPasswordPage', () => {
  it('درخواست را با ایمیل می‌فرستد', async () => {
    api.forgotPassword.mockResolvedValue({ ok: true })
    renderAt('/forgot-password', <Route path="/forgot-password" element={<ForgotPasswordPage />} />)
    fireEvent.change(screen.getByLabelText(lbl('ایمیل')), { target: { value: ' a@example.test ' } })
    fireEvent.submit(screen.getByLabelText(lbl('ایمیل')).closest('form')!)
    await waitFor(() => expect(api.forgotPassword).toHaveBeenCalledWith({ email: 'a@example.test' }))
  })
})

describe('صفحه‌های توکن‌دار', () => {
  it.each(['/reset-password?token=abc', '/reset-password/abc', '/verify-email?token=abc', '/verify-email/abc'])(
    'SSR برای %s robots را می‌بندد',
    (url) => {
      const html = headTagsHtml({ meta: { title: 't', description: 'd', type: 'website' } } as never, { url })
      expect(html).toContain('<meta name="robots" content="noindex, nofollow">')
    },
  )

  it('SSR مسیر هم‌پیشوند ولی متفاوت را خصوصی نمی‌داند', () => {
    const html = headTagsHtml({ meta: { title: 't', description: 'd', type: 'website' } } as never, { url: '/reset-passwords' })
    expect(html).not.toContain('nofollow')
  })

  const verifyRoutes = (
    <>
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/verify-email/:token" element={<VerifyEmailPage />} />
    </>
  )

  it.each(['/verify-email?token=tok-query-0123456789', '/verify-email/tok-path-0123456789'])(
    'تأیید ایمیل هر دو شکل URL را مصرف می‌کند (%s)',
    async (url) => {
      api.verifyEmail.mockResolvedValue({ ok: true, emailVerified: true })
      renderAt(url, verifyRoutes)
      expect(await screen.findByText('ایمیل تأیید شد')).toBeInTheDocument()
      expect(api.verifyEmail).toHaveBeenCalledWith({ token: url.includes('query') ? 'tok-query-0123456789' : 'tok-path-0123456789' })
    },
  )

  it('تأیید ایمیل noindex و no-referrer دارد و کش /me را تازه می‌کند', async () => {
    api.verifyEmail.mockResolvedValue({ ok: true, emailVerified: true })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    renderAt('/verify-email/tok-path-0123456789', verifyRoutes, client)
    await screen.findByText('ایمیل تأیید شد')
    expect(document.head.querySelector('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer')
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(/noindex/)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: authKeys.me })
  })

  it('بازیابی رمز: noindex/no-referrer و نمایش خطای سیاست رمز از fields', async () => {
    api.resetPassword.mockRejectedValue(
      new ApiError('اطلاعات ارسالی معتبر نیست', {
        status: 422,
        code: 'validation_failed',
        fields: { password: 'این رمز عبور بسیار رایج است؛ رمز دیگری انتخاب کنید' },
      }),
    )
    renderAt('/reset-password?token=tok-reset-0123456789', <Route path="/reset-password" element={<ResetPasswordPage />} />)
    expect(document.head.querySelector('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer')

    fireEvent.change(screen.getByLabelText(lbl('رمز عبور جدید')), { target: { value: 'password123' } })
    fireEvent.change(screen.getByLabelText(lbl('تأیید رمز عبور جدید')), { target: { value: 'password123' } })
    fireEvent.click(screen.getByRole('button', { name: 'تغییر رمز عبور' }))

    expect((await screen.findAllByText('این رمز عبور بسیار رایج است؛ رمز دیگری انتخاب کنید')).length).toBeGreaterThan(0)
    expect(api.resetPassword).toHaveBeenCalledWith({ token: 'tok-reset-0123456789', password: 'password123' })
  })
})
