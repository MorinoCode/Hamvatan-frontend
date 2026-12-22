import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/apiClient', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}))

import { apiClient } from '@/services/apiClient'
import {
  disableTwoFactor,
  enableTwoFactor,
  fetchCurrentUser,
  fetchTwoFactorStatus,
  forgotPassword,
  login,
  logout,
  resendVerification,
  resetPassword,
  setupTwoFactor,
  signup,
  stepUp,
  verifyEmail,
  verifyTwoFactor,
} from '@/services/authService'
import { fetchAds, fetchAdsBoard, trackAdClick, trackAdImpression } from '@/services/adsService'
import {
  closeListing,
  createClassifiedAd,
  createJobAd,
  fetchListingStatus,
  renewListing,
  rotateListingToken,
  updateListing,
  uploadClassifiedImage,
} from '@/services/listingsService'
import { fetchAllTaxonomy, fetchTaxonomy } from '@/services/taxonomyService'

const get = vi.mocked(apiClient.get)
const post = vi.mocked(apiClient.post)
const patch = vi.mocked(apiClient.patch)

beforeEach(() => {
  vi.clearAllMocks()
})

describe('authService', () => {
  it('login POSTs credentials to /auth/login and returns the response', async () => {
    const res = { user: { id: '1' } }
    post.mockResolvedValue(res)
    const payload = { email: 'a@b.se', password: 'secret' }
    await expect(login(payload as never)).resolves.toBe(res)
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/login', payload)
  })

  it('signup POSTs the payload to /auth/signup', async () => {
    post.mockResolvedValue({ user: { id: '2' } })
    const payload = { email: 'a@b.se', password: 'x', displayName: 'A' }
    await expect(signup(payload as never)).resolves.toEqual({ user: { id: '2' } })
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/signup', payload)
  })

  it('fetchCurrentUser GETs /auth/me without extra options', async () => {
    get.mockResolvedValue({ user: null })
    await expect(fetchCurrentUser()).resolves.toEqual({ user: null })
    expect(get).toHaveBeenCalledExactlyOnceWith('/auth/me')
  })

  it('logout POSTs /auth/logout with no body', async () => {
    post.mockResolvedValue({ ok: true })
    await expect(logout()).resolves.toEqual({ ok: true })
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/logout')
  })

  it('verifyTwoFactor POSTs challenge token and code to /auth/2fa/verify', async () => {
    post.mockResolvedValue({ user: { id: '1' } })
    const payload = { challengeToken: 'ct', code: '123456' }
    await verifyTwoFactor(payload)
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/2fa/verify', payload)
  })

  it('fetchTwoFactorStatus GETs /auth/2fa/status', async () => {
    get.mockResolvedValue({ enabled: true })
    await expect(fetchTwoFactorStatus()).resolves.toEqual({ enabled: true })
    expect(get).toHaveBeenCalledExactlyOnceWith('/auth/2fa/status')
  })

  it('setupTwoFactor POSTs /auth/2fa/setup and returns the secret bundle', async () => {
    const bundle = { secret: 's', otpauthUrl: 'u', qrDataUrl: 'q', recoveryCodes: ['a'] }
    post.mockResolvedValue(bundle)
    await expect(setupTwoFactor()).resolves.toBe(bundle)
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/2fa/setup')
  })

  it('enableTwoFactor wraps the code in an object body', async () => {
    post.mockResolvedValue({ ok: true })
    await enableTwoFactor('654321')
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/2fa/enable', { code: '654321' })
  })

  it('disableTwoFactor sends password and code', async () => {
    post.mockResolvedValue({ ok: true })
    await disableTwoFactor({ password: 'pw', code: '111111' })
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/2fa/disable', {
      password: 'pw',
      code: '111111',
    })
  })

  it('stepUp POSTs to /auth/step-up and returns the minutes granted', async () => {
    post.mockResolvedValue({ ok: true, stepUpMinutes: 10 })
    await expect(stepUp({ password: 'pw', code: '1' })).resolves.toEqual({
      ok: true,
      stepUpMinutes: 10,
    })
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/step-up', { password: 'pw', code: '1' })
  })

  it('forgotPassword POSTs the email', async () => {
    post.mockResolvedValue({ ok: true })
    await forgotPassword({ email: 'a@b.se' })
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/forgot-password', { email: 'a@b.se' })
  })

  it('resetPassword POSTs token and new password', async () => {
    post.mockResolvedValue({ ok: true })
    await resetPassword({ token: 't', password: 'new' })
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/reset-password', {
      token: 't',
      password: 'new',
    })
  })

  it('verifyEmail POSTs the token and returns emailVerified', async () => {
    post.mockResolvedValue({ ok: true, emailVerified: true })
    await expect(verifyEmail({ token: 't' })).resolves.toEqual({ ok: true, emailVerified: true })
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/verify-email', { token: 't' })
  })

  it('resendVerification POSTs without body', async () => {
    post.mockResolvedValue({ ok: true, alreadyVerified: false })
    await expect(resendVerification()).resolves.toEqual({ ok: true, alreadyVerified: false })
    expect(post).toHaveBeenCalledExactlyOnceWith('/auth/resend-verification')
  })

  it('propagates API rejections to the caller', async () => {
    post.mockRejectedValue(new Error('401'))
    await expect(login({} as never)).rejects.toThrow('401')
  })
})

describe('adsService', () => {
  it('fetchAdsBoard without placements sends empty params', async () => {
    get.mockResolvedValue({})
    await fetchAdsBoard()
    expect(get).toHaveBeenCalledExactlyOnceWith('/ads', { params: {}, signal: undefined })
  })

  it('fetchAdsBoard with a single placement sends it as placements', async () => {
    const signal = new AbortController().signal
    get.mockResolvedValue({ 'news-top': [] })
    await expect(fetchAdsBoard({ placements: 'news-top' as never, signal })).resolves.toEqual({
      'news-top': [],
    })
    expect(get).toHaveBeenCalledExactlyOnceWith('/ads', { params: { placements: 'news-top' }, signal })
  })

  it('fetchAdsBoard joins several placements with commas', async () => {
    get.mockResolvedValue({})
    await fetchAdsBoard({ placements: ['news-top', 'jobs-top'] as never })
    expect(get).toHaveBeenCalledExactlyOnceWith('/ads', {
      params: { placements: 'news-top,jobs-top' },
      signal: undefined,
    })
  })

  it('fetchAds GETs a single placement with limit and signal', async () => {
    const signal = new AbortController().signal
    get.mockResolvedValue([{ id: 1 }])
    await expect(fetchAds({ placement: 'news-top' as never, limit: 2 }, { signal })).resolves.toEqual([
      { id: 1 },
    ])
    expect(get).toHaveBeenCalledExactlyOnceWith('/ads', {
      params: { placement: 'news-top', limit: 2 },
      signal,
    })
  })

  it('fetchAds works without request options', async () => {
    get.mockResolvedValue([])
    await fetchAds({ placement: 'news-top' as never })
    expect(get).toHaveBeenCalledExactlyOnceWith('/ads', {
      params: { placement: 'news-top', limit: undefined },
      signal: undefined,
    })
  })

  it('trackAdImpression POSTs adId and placement', async () => {
    post.mockResolvedValue({ ok: true })
    await expect(trackAdImpression(5 as never, 'news-top' as never)).resolves.toEqual({ ok: true })
    expect(post).toHaveBeenCalledExactlyOnceWith('/ads/impressions', {
      adId: 5,
      placement: 'news-top',
    })
  })

  it('trackAdImpression swallows failures and resolves null', async () => {
    post.mockRejectedValue(new Error('down'))
    await expect(trackAdImpression(5 as never)).resolves.toBeNull()
  })

  it('trackAdClick POSTs to /ads/clicks and swallows failures', async () => {
    post.mockResolvedValueOnce({ ok: true })
    await trackAdClick(7 as never, 'jobs-top' as never)
    expect(post).toHaveBeenCalledWith('/ads/clicks', { adId: 7, placement: 'jobs-top' })
    post.mockRejectedValueOnce(new Error('down'))
    await expect(trackAdClick(7 as never)).resolves.toBeNull()
  })
})

describe('listingsService', () => {
  it('createClassifiedAd POSTs to /classifieds and returns the receipt', async () => {
    const receipt = { token: 't' }
    post.mockResolvedValue(receipt)
    const payload = { title: 'x' }
    await expect(createClassifiedAd(payload as never)).resolves.toBe(receipt)
    expect(post).toHaveBeenCalledExactlyOnceWith('/classifieds', payload)
  })

  it('createJobAd POSTs to /jobs', async () => {
    post.mockResolvedValue({ token: 't' })
    const payload = { title: 'job' }
    await createJobAd(payload as never)
    expect(post).toHaveBeenCalledExactlyOnceWith('/jobs', payload)
  })

  it('uploadClassifiedImage sends the file in multipart FormData', async () => {
    post.mockResolvedValue({ url: '/u.jpg' })
    const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' })
    await expect(uploadClassifiedImage(file)).resolves.toEqual({ url: '/u.jpg' })
    const [url, body, options] = post.mock.calls[0]
    expect(url).toBe('/classifieds/images')
    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).get('file')).toBe(file)
    expect(options).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } })
  })

  it.each([
    ['job', 'jobs'],
    ['classified', 'classifieds'],
  ] as const)('fetchListingStatus for %s uses /%s/status/<encoded token>', async (kind, base) => {
    const signal = new AbortController().signal
    get.mockResolvedValue({ status: 'pending' })
    await expect(fetchListingStatus(kind as never, 'a b/c', { signal })).resolves.toEqual({
      status: 'pending',
    })
    expect(get).toHaveBeenCalledExactlyOnceWith(`/${base}/status/a%20b%2Fc`, { signal })
  })

  it('fetchListingStatus works without options', async () => {
    get.mockResolvedValue({})
    await fetchListingStatus('job' as never, 'tok')
    expect(get).toHaveBeenCalledExactlyOnceWith('/jobs/status/tok', { signal: undefined })
  })

  it('updateListing PATCHes the status URL with the payload', async () => {
    patch.mockResolvedValue({ status: 'pending' })
    const payload = { title: 'new' }
    await updateListing('classified' as never, 'tok', payload as never)
    expect(patch).toHaveBeenCalledExactlyOnceWith('/classifieds/status/tok', payload)
  })

  it('renewListing and closeListing POST to their sub-resources', async () => {
    post.mockResolvedValue({})
    await renewListing('job' as never, 'tok')
    expect(post).toHaveBeenLastCalledWith('/jobs/status/tok/renew')
    await closeListing('classified' as never, 'to/k')
    expect(post).toHaveBeenLastCalledWith('/classifieds/status/to%2Fk/close')
  })

  it('rotateListingToken POSTs /rotate and returns the new token', async () => {
    post.mockResolvedValue({ token: 'n', expiresAt: 'z' })
    await expect(rotateListingToken('job' as never, 'tok')).resolves.toEqual({
      token: 'n',
      expiresAt: 'z',
    })
    expect(post).toHaveBeenCalledExactlyOnceWith('/jobs/status/tok/rotate')
  })
})

describe('taxonomyService', () => {
  it('fetchTaxonomy GETs /taxonomy/<kind> with the abort signal', async () => {
    const signal = new AbortController().signal
    const data = { categories: [], locations: [] }
    get.mockResolvedValue(data)
    await expect(fetchTaxonomy('jobs', { signal })).resolves.toBe(data)
    expect(get).toHaveBeenCalledExactlyOnceWith('/taxonomy/jobs', { signal })
  })

  it('fetchTaxonomy works without options', async () => {
    get.mockResolvedValue({})
    await fetchTaxonomy('businesses')
    expect(get).toHaveBeenCalledExactlyOnceWith('/taxonomy/businesses', { signal: undefined })
  })

  it('fetchAllTaxonomy GETs /taxonomy', async () => {
    const signal = new AbortController().signal
    get.mockResolvedValue({ locations: [] })
    await expect(fetchAllTaxonomy({ signal })).resolves.toEqual({ locations: [] })
    expect(get).toHaveBeenCalledExactlyOnceWith('/taxonomy', { signal })
  })

  it('fetchAllTaxonomy works without options', async () => {
    get.mockResolvedValue({})
    await fetchAllTaxonomy()
    expect(get).toHaveBeenCalledExactlyOnceWith('/taxonomy', { signal: undefined })
  })
})
