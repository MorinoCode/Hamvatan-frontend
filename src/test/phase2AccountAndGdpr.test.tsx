import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CookieNotice from '@/components/CookieNotice/CookieNotice'
import DataExportSection from '@/pages/AccountPage/DataExportSection'
import ProfileSettingsSection from '@/pages/AccountPage/ProfileSettingsSection'
import * as authService from '@/services/authService'

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
})

describe('Phase 2: ProfileSettingsSection, DataExportSection, CookieNotice', () => {
  it('تغییر نام نمایشی، تغییر رمز و خروج از سایر دستگاه‌ها را انجام می‌دهد', async () => {
    const updateSpy = vi.spyOn(authService, 'updateProfile').mockResolvedValue({
      user: {
        id: '1',
        email: 'user@example.se',
        displayName: 'علی رضایی',
        role: 'member',
        emailVerified: true,
        hasPassword: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    })
    const pwSpy = vi.spyOn(authService, 'changePassword').mockResolvedValue({
      ok: true,
      revokedOtherSessions: 2,
      user: {
        id: '1',
        email: 'user@example.se',
        displayName: 'علی رضایی',
        role: 'member',
        emailVerified: true,
        hasPassword: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    })
    const logoutSpy = vi.spyOn(authService, 'logoutAllDevices').mockResolvedValue({
      ok: true,
      revokedCount: 1,
    })

    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <ProfileSettingsSection displayName="نام قبلی" hasPassword />
      </QueryClientProvider>,
    )

    fireEvent.change(screen.getByLabelText(/نام نمایشی/), { target: { value: 'علی رضایی' } })
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره نام نمایشی' }))
    await waitFor(() => expect(updateSpy).toHaveBeenCalledWith({ displayName: 'علی رضایی' }))
    expect(screen.getByText('نام نمایشی ذخیره شد.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/رمز فعلی حساب/), { target: { value: 'OldStrong#Pass1' } })
    fireEvent.change(screen.getByLabelText(/^رمز عبور جدید/), { target: { value: 'NewStrong#Pass2' } })
    fireEvent.change(screen.getByLabelText(/تکرار رمز عبور جدید/), { target: { value: 'NewStrong#Pass2' } })
    fireEvent.click(screen.getByRole('button', { name: 'تغییر رمز عبور' }))
    await waitFor(() => expect(pwSpy).toHaveBeenCalledTimes(1))
    expect(screen.getByText(/2 نشست دیگر بسته شد/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'خروج از همهٔ دستگاه‌های دیگر' }))
    await waitFor(() => expect(logoutSpy).toHaveBeenCalledWith(true))
    expect(screen.getByText(/از 1 دستگاه دیگر خارج شدید/)).toBeInTheDocument()
  })

  it('DataExportSection فایل JSON داده‌های شخصی کاربر را دانلود می‌کند', async () => {
    const exportSpy = vi.spyOn(authService, 'exportAccountData').mockResolvedValue({
      exportedAt: '2026-12-28T00:00:00Z',
      account: { email: 'user@example.se' },
    })
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock')
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    render(<DataExportSection />)
    fireEvent.click(screen.getByRole('button', { name: /دانلود داده‌های من/ }))

    await waitFor(() => expect(exportSpy).toHaveBeenCalledTimes(1))
    expect(createUrl).toHaveBeenCalledTimes(1)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(revokeUrl).toHaveBeenCalledWith('blob:mock')
    expect(screen.getByText(/فایل داده‌های حساب شما آماده و دانلود شد/)).toBeInTheDocument()
  })

  it('CookieNotice نمایش داده می‌شود و با تایید کاربر در localStorage ذخیره و بسته می‌شود', async () => {
    render(
      <MemoryRouter>
        <CookieNotice />
      </MemoryRouter>,
    )

    const button = await screen.findByRole('button', { name: 'متوجه شدم' })
    fireEvent.click(button)
    expect(screen.queryByRole('button', { name: 'متوجه شدم' })).not.toBeInTheDocument()
    expect(window.localStorage.getItem('hv_cookie_notice_v1')).toBe('ack')
  })
})
