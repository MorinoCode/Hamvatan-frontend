import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ShareActions from '@/components/ShareActions/ShareActions'
import PushSettingsModal from '@/components/PushSettingsModal/PushSettingsModal'
import BusinessesPage from '@/pages/BusinessesPage/BusinessesPage'
import { useUiStore } from '@/store/uiStore'
import * as pushClient from '@/lib/pushClient'
import * as pushService from '@/services/pushService'
import { apiClient } from '@/services/apiClient'

afterEach(() => {
  vi.restoreAllMocks()
  useUiStore.getState().closePushModal()
})

describe('ShareActions', () => {
  it('کپی لینک، لینک‌های تلگرام و واتساپ و اشتراک‌گذاری بومی را درست اجرا می‌کند', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const nativeShare = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: nativeShare,
    })

    render(<ShareActions title="خبر مهم سوئد" path="/news/sweden-update" />)

    const tg = screen.getByRole('link', { name: 'اشتراک‌گذاری در تلگرام' })
    expect(tg.getAttribute('href')).toContain('t.me/share/url')
    expect(tg.getAttribute('href')).toContain(encodeURIComponent('/news/sweden-update'))

    const wa = screen.getByRole('link', { name: 'اشتراک‌گذاری در واتساپ' })
    expect(wa.getAttribute('href')).toContain('wa.me/?text=')

    fireEvent.click(screen.getByRole('button', { name: /کپی لینک/ }))
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    expect(screen.getByText('کپی شد')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'ارسال' }))
    await waitFor(() => expect(nativeShare).toHaveBeenCalledTimes(1))
  })
})

describe('فیلتر شهر در BusinessesPage و PushSettingsModal', () => {
  it('BusinessesPage پارامتر ?city= را به API کسب‌وکارها می‌فرستد', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.startsWith('/businesses')) {
        return { items: [], hasMore: false, nextCursor: null, limit: 20 }
      }
      if (path.startsWith('/taxonomy/businesses')) {
        return { categories: [], locations: [] }
      }
      return { items: [] }
    })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/businesses?city=gothenburg']}>
          <BusinessesPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      const bizCall = getSpy.mock.calls.find(([p]) => String(p).startsWith('/businesses'))
      expect(bizCall).toBeTruthy()
      expect(bizCall?.[1]).toMatchObject({ params: expect.objectContaining({ city: 'gothenburg' }) })
    })
  })

  it('PushSettingsModal شهر انتخاب‌شده را به‌صورت citySlug به subscribePush می‌فرستد', async () => {
    vi.spyOn(pushClient, 'loadStoredPushState').mockReturnValue(null)
    vi.spyOn(pushClient, 'isNativeCapacitor').mockReturnValue(false)
    vi.spyOn(pushClient, 'isWebPushSupported').mockReturnValue(true)
    vi.spyOn(pushClient, 'needsIosHomeScreenInstall').mockReturnValue(false)
    vi.spyOn(pushClient, 'saveStoredPushState').mockImplementation(() => {})
    vi.spyOn(pushClient, 'requestDevicePushCredentials').mockResolvedValue({
      platform: 'web',
      webSubscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/test', keys: { p256dh: 'k'.repeat(24), auth: 'a'.repeat(16) } },
    })
    vi.spyOn(pushService, 'fetchPushConfig').mockResolvedValue({
      enabled: true,
      webEnabled: true,
      mobileEnabled: false,
      vapidPublicKey: 'VAPID_PUB',
    })
    const subSpy = vi.spyOn(pushService, 'subscribePush').mockResolvedValue({
      subscriptionId: '42',
      manageSecret: 'secret-1234567890abcdef',
      preferences: [{ channel: 'job', categorySlug: null, citySlug: 'malmo', q: null, isEnabled: true }],
    })

    useUiStore.getState().openPushModal({ channel: 'job' })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={qc}>
        <PushSettingsModal />
      </QueryClientProvider>,
    )

    await waitFor(() => expect(screen.getByLabelText('شهر (اختیاری)')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('شهر (اختیاری)'), { target: { value: 'malmo' } })
    fireEvent.click(screen.getByRole('button', { name: 'فعال‌سازی اعلان' }))

    await waitFor(() => expect(subSpy).toHaveBeenCalledTimes(1))
    const sentPrefs = subSpy.mock.calls[0][0].preferences
    const jobPref = sentPrefs.find((p) => p.channel === 'job')
    expect(jobPref?.citySlug).toBe('malmo')
  })
})
