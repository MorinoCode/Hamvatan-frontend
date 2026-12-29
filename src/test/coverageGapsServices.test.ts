import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/services/apiClient'
import { fetchAdPackages, fetchAdRequestStatus, submitAdRequest } from '@/services/adRequestsService'
import * as authService from '@/services/authService'
import { addBookmark, fetchBookmarks, removeBookmark } from '@/services/bookmarksService'
import { fetchBusinesses, fetchBusinessItem, submitBusiness } from '@/services/businessesService'
import * as listingsService from '@/services/listingsService'
import { fetchGlobalSearch } from '@/services/searchService'
import {
  clearHiddenContent,
  hideContentItem,
  isNativeMobileApp,
  unhideContentItem,
  useHiddenContent,
  useIsContentHidden,
} from '@/lib/hiddenContent'

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
  clearHiddenContent()
  delete (window as { Capacitor?: unknown }).Capacitor
})

describe('Frontend services coverage', () => {
  it('searchService و bookmarksService و adRequestsService و businessesService مسیر درست را صدا می‌زنند', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ ok: true } as never)
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ ok: true } as never)
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ ok: true } as never)

    await fetchGlobalSearch('استکهلم', 8)
    expect(getSpy).toHaveBeenCalledWith('/search', { params: { q: 'استکهلم', limit: 8 }, signal: undefined })

    await fetchBookmarks()
    await addBookmark({ targetType: 'news', targetId: 42 })
    await removeBookmark('news', 42)
    expect(getSpy).toHaveBeenCalledWith('/bookmarks', { signal: undefined })
    expect(postSpy).toHaveBeenCalledWith('/bookmarks', { targetType: 'news', targetId: '42' })
    expect(deleteSpy).toHaveBeenCalledWith('/bookmarks/news/42')

    await submitAdRequest({} as never)
    await fetchAdRequestStatus('tok 1')
    await fetchAdPackages()
    expect(getSpy).toHaveBeenCalledWith('/ads/packages', { signal: undefined })
    expect(getSpy).toHaveBeenCalledWith('/ad-requests/status/tok%201', { signal: undefined })

    await fetchBusinesses({ city: 'stockholm', includeTotal: true })
    await fetchBusinessItem('cafe-test')
    await submitBusiness({} as never)
    expect(postSpy).toHaveBeenCalledWith('/businesses', {})
  })

  it('authService همه مسیرهای احراز هویت و حساب کاربری را صدا می‌زند', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ ok: true } as never)
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ ok: true } as never)
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({ ok: true } as never)
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ ok: true } as never)

    await authService.login({ email: 'a@b.se', password: 'pw' })
    await authService.signup({ email: 'a@b.se', password: 'pw', displayName: 'کاربر' })
    await authService.fetchAuthProviders()
    await authService.loginWithGoogle({ idToken: 'tok' })
    await authService.loginWithApple({ idToken: 'tok' })
    await authService.fetchCurrentUser()
    await authService.logout()
    await authService.verifyTwoFactor({ challengeToken: 'c', code: '123456' })
    await authService.fetchTwoFactorStatus()
    await authService.setupTwoFactor()
    await authService.enableTwoFactor('123456')
    await authService.disableTwoFactor({ code: '123456' })
    await authService.stepUp({ password: 'pw', code: '123456' })
    await authService.forgotPassword({ email: 'a@b.se' })
    await authService.resetPassword({ token: 't', password: 'pw' })
    await authService.verifyEmail({ token: 't' })
    await authService.resendVerification()
    await authService.deleteAccount({ confirm: true })
    await authService.updateProfile({ displayName: 'نام جدید' })
    await authService.changePassword({ currentPassword: 'old', newPassword: 'new' })
    await authService.logoutAllDevices(false)
    await authService.exportAccountData()

    expect(postSpy).toHaveBeenCalledWith('/auth/oauth/google', { idToken: 'tok' })
    expect(postSpy).toHaveBeenCalledWith('/auth/oauth/apple', { idToken: 'tok' })
    expect(patchSpy).toHaveBeenCalledWith('/auth/profile', { displayName: 'نام جدید' })
    expect(deleteSpy).toHaveBeenCalledWith('/auth/account', { data: { confirm: true } })
    expect(getSpy).toHaveBeenCalledWith('/auth/export')
    expect(postSpy).toHaveBeenCalledWith('/auth/logout-all', { keepCurrent: false })
  })

  it('listingsService مسیرهای مدیریت آگهی‌های کاربر و ثبت بازدید را صدا می‌زند', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ ok: true } as never)
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ ok: true } as never)
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({ ok: true } as never)

    await listingsService.fetchMyListings()
    await listingsService.updateMyListing('job', '12', {} as never)
    await listingsService.renewMyListing('classified', '34')
    await listingsService.closeMyListing('job', '12')
    await listingsService.recordListingView('classified', 'bike-1')
    await listingsService.recordListingView('job', 'dev-1')

    expect(getSpy).toHaveBeenCalledWith('/my/listings', { signal: undefined })
    expect(patchSpy).toHaveBeenCalledWith('/my/listings/job/12', {})
    expect(postSpy).toHaveBeenCalledWith('/my/listings/classified/34/renew')
    expect(postSpy).toHaveBeenCalledWith('/my/listings/job/12/close')
    expect(postSpy).toHaveBeenCalledWith('/classifieds/bike-1/view')
    expect(postSpy).toHaveBeenCalledWith('/jobs/dev-1/view')
  })
})

describe('hiddenContent helpers & hooks', () => {
  it('تشخیص اپلیکیشن بومی، پنهان‌سازی، بازگردانی، پاک‌سازی و هوک‌ها را درست مدیریت می‌کند', () => {
    expect(isNativeMobileApp()).toBe(false)
    ;(window as { Capacitor?: unknown }).Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => 'ios',
    }
    expect(isNativeMobileApp()).toBe(true)

    const { result } = renderHook(() => ({
      list: useHiddenContent(),
      isHidden: useIsContentHidden('job', '99'),
      missing: useIsContentHidden('job', undefined),
    }))
    expect(result.current.list).toEqual([])
    expect(result.current.isHidden).toBe(false)
    expect(result.current.missing).toBe(false)

    act(() => {
      hideContentItem('job', '99', '   ')
    })
    expect(result.current.list).toHaveLength(1)
    expect(result.current.list[0].label).toBe('آگهی')
    expect(result.current.isHidden).toBe(true)

    act(() => {
      unhideContentItem('job:99')
    })
    expect(result.current.isHidden).toBe(false)

    // داده خراب در localStorage باعث کرش نمی‌شود
    window.localStorage.setItem('hamvatan_hidden_ugc_v1', '{bad-json')
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'hamvatan_hidden_ugc_v1' }))
    })
    expect(result.current.list).toEqual([])
  })
})
