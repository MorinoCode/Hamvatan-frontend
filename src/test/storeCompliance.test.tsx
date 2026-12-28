import { describe, expect, it, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import PrivacyPage from '@/pages/PrivacyPage/PrivacyPage'
import TermsPage from '@/pages/TermsPage/TermsPage'
import AboutPage from '@/pages/AboutPage/AboutPage'
import SupportPage from '@/pages/SupportPage/SupportPage'
import DeleteAccountPage from '@/pages/DeleteAccountPage/DeleteAccountPage'
import HideContentButton from '@/components/HideContentButton/HideContentButton'
import { clearHiddenContent, hideContentItem, hiddenEntryKey } from '@/lib/hiddenContent'
import { organizationNode } from '@/lib/structuredData'
import { prefetchRoute } from '@/lib/ssrPrefetch'

vi.mock('@/services/newsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/newsService')>()
  return {
    ...actual,
    fetchNewsCategories: vi.fn().mockResolvedValue([]),
  }
})

vi.mock('@/services/authService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/authService')>()
  return {
    ...actual,
    fetchCurrentUser: vi.fn().mockResolvedValue({ user: null }),
    deleteAccount: vi.fn().mockResolvedValue({ ok: true }),
  }
})

function wrap(ui: React.ReactElement, initialPath = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Store compliance pages & E-E-A-T trust routes', () => {
  beforeEach(() => {
    clearHiddenContent()
  })

  it('renders Privacy, Terms, About, Support, and DeleteAccount pages cleanly', () => {
    const p = wrap(<PrivacyPage />, '/privacy')
    expect(screen.getByRole('heading', { name: /سیاست حریم خصوصی/ })).toBeInTheDocument()
    p.unmount()

    const t = wrap(<TermsPage />, '/terms')
    expect(screen.getByRole('heading', { name: /قوانین و مقررات استفاده/ })).toBeInTheDocument()
    t.unmount()

    const a = wrap(<AboutPage />, '/about')
    expect(screen.getByRole('heading', { name: /درباره هم‌وطن و شناسنامه رسانه/ })).toBeInTheDocument()
    a.unmount()

    const s = wrap(<SupportPage />, '/support')
    expect(screen.getByRole('heading', { name: /پشتیبانی و تماس با ما/ })).toBeInTheDocument()
    s.unmount()

    const d = wrap(<DeleteAccountPage />, '/delete-account')
    expect(screen.getByRole('heading', { name: /حذف حساب کاربری و داده‌ها/ })).toBeInTheDocument()
    d.unmount()
  })

  it('HideContentButton renders only on native iOS/Android apps and stays hidden on web', async () => {
    const win = window as {
      Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string }
    }
    const prevCap = win.Capacitor
    try {
      delete win.Capacitor
      const webView = wrap(<HideContentButton kind="job" id="42" label="توسعه‌دهنده فرانت‌اند" />)
      expect(screen.queryByRole('button', { name: /پنهان کردن این آگهی/ })).not.toBeInTheDocument()
      webView.unmount()

      win.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' }
      const user = userEvent.setup()
      wrap(<HideContentButton kind="job" id="42" label="توسعه‌دهنده فرانت‌اند" />)

      const btn = screen.getByRole('button', { name: /پنهان کردن این آگهی/ })
      expect(btn).toHaveAttribute('aria-pressed', 'false')

      await user.click(btn)
      expect(screen.getByRole('button', { name: /نمایش دوبارهٔ این آگهی/ })).toHaveAttribute('aria-pressed', 'true')

      await user.click(screen.getByRole('button', { name: /نمایش دوبارهٔ این آگهی/ }))
      expect(screen.getByRole('button', { name: /پنهان کردن این آگهی/ })).toHaveAttribute('aria-pressed', 'false')

      hideContentItem('classified', '99', 'دوچرخه')
      expect(hiddenEntryKey('classified', '99')).toBe('classified:99')
      clearHiddenContent()
    } finally {
      if (prevCap === undefined) delete win.Capacitor
      else win.Capacitor = prevCap
    }
  })

  it('organizationNode includes E-E-A-T publishingPrinciples, termsOfService, and contactPoint', () => {
    const node = organizationNode('https://hamvatan.se')
    expect(node.publishingPrinciples).toBe('https://hamvatan.se/about')
    expect(node.termsOfService).toBe('https://hamvatan.se/terms')
    expect(node.contactPoint).toMatchObject({
      '@type': 'ContactPoint',
      url: 'https://hamvatan.se/support',
    })
  })

  it('prefetchRoute resolves canonical SSR metadata for all 5 trust/store pages', async () => {
    const client = new QueryClient()
    for (const path of ['/privacy', '/terms', '/about', '/support', '/delete-account']) {
      const result = await prefetchRoute(client, path, 'https://hamvatan.se')
      expect(result.status).toBeUndefined()
      expect(result.canonicalPath).toBe(path)
      expect(result.meta.title.length).toBeGreaterThan(3)
    }
    const about = await prefetchRoute(client, '/about', 'https://hamvatan.se')
    expect(about.jsonLd.length).toBe(1)
  })
})
