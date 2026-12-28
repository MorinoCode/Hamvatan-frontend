import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AboutPage from '@/pages/AboutPage/AboutPage'
import DeleteAccountPage from '@/pages/DeleteAccountPage/DeleteAccountPage'

const useAuthMock = vi.fn()
const mutateMock = vi.fn()
const fetchTwoFactorStatusMock = vi.fn()

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => useAuthMock(),
  useDeleteAccount: () => ({ mutate: mutateMock, isPending: false }),
}))

vi.mock('@/services/authService', () => ({
  fetchTwoFactorStatus: () => fetchTwoFactorStatusMock(),
}))

describe('DeleteAccountPage and AboutPage Stage 2 regressions', () => {
  beforeEach(() => {
    useAuthMock.mockReset()
    mutateMock.mockReset()
    fetchTwoFactorStatusMock.mockReset()
  })

  it('allows OAuth passwordless users to delete their account with confirm: true without asking for password', async () => {
    const user = userEvent.setup()
    fetchTwoFactorStatusMock.mockResolvedValue({ enabled: false })
    useAuthMock.mockReturnValue({
      user: {
        id: '10',
        email: 'oauth@example.com',
        hasPassword: false,
      },
    })
    mutateMock.mockImplementation((_payload, opts) => opts?.onSuccess?.())

    render(
      <MemoryRouter>
        <DeleteAccountPage />
      </MemoryRouter>,
    )

    expect(screen.queryByLabelText('رمز عبور فعلی')).toBeNull()
    expect(screen.queryByLabelText(/۲FA/)).toBeNull()

    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'حذف دائمی حساب کاربری' }))

    expect(mutateMock).toHaveBeenCalledWith({ confirm: true }, expect.any(Object))
    await waitFor(() => {
      expect(screen.getByText('حساب کاربری شما با موفقیت حذف شد')).toBeInTheDocument()
    })
  })

  it('requires password and 2FA code when both are enabled on the account', async () => {
    const user = userEvent.setup()
    fetchTwoFactorStatusMock.mockResolvedValue({ enabled: true })
    useAuthMock.mockReturnValue({
      user: {
        id: '11',
        email: 'secure@example.com',
        hasPassword: true,
      },
    })

    render(
      <MemoryRouter>
        <DeleteAccountPage />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByLabelText(/۲FA/)).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText(/رمز عبور فعلی/), 'SecretPass123!')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'حذف دائمی حساب کاربری' }))

    expect(screen.getByRole('alert')).toHaveTextContent('کد تأیید دو مرحله‌ای را وارد کنید')
    expect(mutateMock).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/۲FA/), '123456')
    await user.click(screen.getByRole('button', { name: 'حذف دائمی حساب کاربری' }))

    expect(mutateMock).toHaveBeenCalledWith(
      { password: 'SecretPass123!', code: '123456' },
      expect.any(Object),
    )
  })

  it('AboutPage attaches Organization JSON-LD on client navigation', () => {
    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>,
    )
    const scripts = Array.from(document.head.querySelectorAll('script[type="application/ld+json"]'))
    expect(scripts.some((s) => s.textContent?.includes('NewsMediaOrganization'))).toBe(true)
  })

  it('does not leak 2FA requirement when switching from a 2FA account to a non-2FA account', async () => {
    fetchTwoFactorStatusMock.mockResolvedValueOnce({ enabled: true }).mockResolvedValueOnce({ enabled: false })
    useAuthMock.mockReturnValue({
      user: { id: '11', email: 'u1@example.com', hasPassword: true },
    })

    const { rerender } = render(
      <MemoryRouter>
        <DeleteAccountPage />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByLabelText(/۲FA/)).toBeInTheDocument()
    })

    useAuthMock.mockReturnValue({
      user: { id: '12', email: 'u2@example.com', hasPassword: true },
    })
    rerender(
      <MemoryRouter>
        <DeleteAccountPage />
      </MemoryRouter>,
    )

    expect(screen.queryByLabelText(/۲FA/)).toBeNull()
  })
})
