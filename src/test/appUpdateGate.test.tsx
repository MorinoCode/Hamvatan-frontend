import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extractDeepLinkPath, isSafeStoreUrl } from '@/lib/appVersion'

vi.mock('@/lib/appVersion', async () => {
  const actual = await vi.importActual<typeof import('@/lib/appVersion')>('@/lib/appVersion')
  return {
    ...actual,
    readNativeAppInfo: vi.fn(),
    fetchAppConfig: vi.fn(),
  }
})

import { fetchAppConfig, readNativeAppInfo } from '@/lib/appVersion'
import AppUpdateGate from '@/components/AppUpdateGate/AppUpdateGate'

const mockedReadInfo = vi.mocked(readNativeAppInfo)
const mockedFetchConfig = vi.mocked(fetchAppConfig)

afterEach(() => {
  window.sessionStorage.clear()
  vi.clearAllMocks()
})

describe('appVersion helpers', () => {
  it('فقط نشانی‌های HTTPS بدون credential را برای لینک فروشگاه مجاز می‌داند', () => {
    expect(isSafeStoreUrl('https://apps.apple.com/app/id123')).toBe(true)
    expect(isSafeStoreUrl('http://apps.apple.com/app/id123')).toBe(false)
    expect(isSafeStoreUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeStoreUrl('https://user:pass@apps.apple.com/app/id123')).toBe(false)
  })

  it('فقط لینک‌های مجاز hamvatan.se را به مسیر داخلی تبدیل می‌کند', () => {
    expect(extractDeepLinkPath('https://hamvatan.se/news/test-slug?ref=push')).toBe(
      '/news/test-slug?ref=push',
    )
    expect(extractDeepLinkPath('https://evil.example.com/news/test')).toBeNull()
    expect(extractDeepLinkPath('not-a-url')).toBeNull()
  })
})

describe('AppUpdateGate', () => {
  it('در حالت force صفحهٔ مسدودکننده با لینک فروشگاه نشان می‌دهد', async () => {
    mockedReadInfo.mockResolvedValue({ platform: 'ios', version: '1.0.0' })
    mockedFetchConfig.mockResolvedValue({
      platform: 'ios',
      clientVersion: '1.0.0',
      minSupportedVersion: '1.2.0',
      latestVersion: '1.5.0',
      updateStatus: 'force',
      storeUrl: 'https://apps.apple.com/app/hamvatan/id123',
      updateMessage: 'لطفاً آپدیت کنید.',
      maintenance: false,
      maintenanceMessage: null,
      updatedAt: null,
    })

    render(
      <MemoryRouter>
        <AppUpdateGate />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByText('به‌روزرسانی اپلیکیشن لازم است')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'دریافت نسخهٔ جدید' })).toHaveAttribute(
      'href',
      'https://apps.apple.com/app/hamvatan/id123',
    )
  })

  it('در حالت soft بنر قابل بستن نشان می‌دهد و بسته شدن را در sessionStorage ثبت می‌کند', async () => {
    mockedReadInfo.mockResolvedValue({ platform: 'android', version: '1.3.0' })
    mockedFetchConfig.mockResolvedValue({
      platform: 'android',
      clientVersion: '1.3.0',
      minSupportedVersion: '1.2.0',
      latestVersion: '1.5.0',
      updateStatus: 'soft',
      storeUrl: 'https://play.google.com/store/apps/details?id=se.hamvatan.app',
      updateMessage: 'امکانات جدید اضافه شده است.',
      maintenance: false,
      maintenanceMessage: null,
      updatedAt: null,
    })

    render(
      <MemoryRouter>
        <AppUpdateGate />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('status')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'بستن پیام آپدیت' }))
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
    expect(window.sessionStorage.getItem('hamvatan_dismissed_update_v')).toBe('1.5.0')
  })
})
