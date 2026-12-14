import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/apiClient', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}))

import { apiClient } from '@/services/apiClient'
import { fetchAdRequestStatus, submitAdRequest } from '@/services/adRequestsService'
import {
  fetchAds,
  fetchAdsBoard,
  trackAdClick,
  trackAdImpression,
} from '@/services/adsService'
import {
  fetchSavedAlert,
  subscribeSavedAlert,
  unsubscribeSavedAlert,
} from '@/services/alertsService'
import { fetchBusinessItem, fetchBusinesses } from '@/services/businessesService'
import { sendChatMessage } from '@/services/chatService'
import {
  fetchClassifiedItem,
  fetchClassifieds,
  fetchSimilarClassifieds,
} from '@/services/classifiedsService'
import { fetchJobItem, fetchJobs, fetchSimilarJobs } from '@/services/jobsService'
import {
  closeListing,
  createClassifiedAd,
  createJobAd,
  fetchListingStatus,
  renewListing,
  updateListing,
} from '@/services/listingsService'
import {
  fetchNews,
  fetchNewsCategories,
  fetchNewsItem,
} from '@/services/newsService'
import { submitContentReport } from '@/services/reportsService'

const get = vi.mocked(apiClient.get)
const post = vi.mocked(apiClient.post)
const patch = vi.mocked(apiClient.patch)

beforeEach(() => {
  vi.clearAllMocks()
  get.mockResolvedValue({} as never)
  post.mockResolvedValue({} as never)
  patch.mockResolvedValue({} as never)
})

describe('adRequestsService', () => {
  it('درخواست را POST و وضعیت را با توکن کدگذاری‌شده GET می‌کند', async () => {
    const payload = { advertiserName: 'x', contactName: 'y', contactEmail: null, contactPhone: null, message: null }
    await submitAdRequest(payload)
    expect(post).toHaveBeenCalledWith('/ad-requests', payload)
    const signal = new AbortController().signal
    await fetchAdRequestStatus('a/b', { signal })
    expect(get).toHaveBeenCalledWith('/ad-requests/status/a%2Fb', { signal })
  })
})

describe('adsService', () => {
  it('برد آگهی‌ها و تک‌جایگاه را می‌خواند', async () => {
    const signal = new AbortController().signal
    await fetchAdsBoard({ signal })
    expect(get).toHaveBeenCalledWith('/ads', { params: {}, signal })
    await fetchAds({ placement: 'news-top', limit: 2 }, { signal })
    expect(get).toHaveBeenCalledWith('/ads', {
      params: { placement: 'news-top', limit: 2 },
      signal,
    })
  })

  it('ردیابی کلیک/نمایش خطا را بی‌صدا null می‌کند', async () => {
    await trackAdImpression(1)
    expect(post).toHaveBeenCalledWith('/ads/impressions', { adId: 1 })
    await trackAdClick('x')
    expect(post).toHaveBeenCalledWith('/ads/clicks', { adId: 'x' })
    post.mockRejectedValueOnce(new Error('network'))
    await expect(trackAdImpression(2)).resolves.toBeNull()
    post.mockRejectedValueOnce(new Error('network'))
    await expect(trackAdClick('y')).resolves.toBeNull()
  })
})

describe('alertsService', () => {
  it('ثبت، خواندن و لغو هشدار را صدا می‌زند', async () => {
    const payload = { email: 'a@b.se', kind: 'job' as const, categorySlug: 'it', q: 'x' }
    await subscribeSavedAlert(payload)
    expect(post).toHaveBeenCalledWith('/alerts', payload)
    await fetchSavedAlert('t/1', {})
    expect(get).toHaveBeenCalledWith('/alerts/t%2F1', { signal: undefined })
    await unsubscribeSavedAlert('t 1')
    expect(post).toHaveBeenCalledWith('/alerts/t%201/unsubscribe')
  })
})

describe('businessesService', () => {
  it('پارامترهای فهرست را با includeTotal درست می‌فرستد', async () => {
    await fetchBusinesses()
    expect(get).toHaveBeenCalledWith('/businesses', {
      params: { category: undefined, city: undefined, limit: undefined, cursor: undefined, q: undefined, includeTotal: undefined },
      signal: undefined,
    })
    await fetchBusinesses({ city: 'stockholm', includeTotal: true })
    expect(get).toHaveBeenLastCalledWith('/businesses', {
      params: { category: undefined, city: 'stockholm', limit: undefined, cursor: undefined, q: undefined, includeTotal: '1' },
      signal: undefined,
    })
    await fetchBusinessItem('a/b')
    expect(get).toHaveBeenLastCalledWith('/businesses/a%2Fb', { signal: undefined })
  })
})

describe('chatService', () => {
  it('پیام را POST می‌کند', async () => {
    await sendChatMessage('سلام')
    expect(post).toHaveBeenCalledWith('/chat', { message: 'سلام' })
  })
})

describe('classifiedsService', () => {
  it('فهرست، آیتم و مشابه‌ها را می‌خواند', async () => {
    await fetchClassifieds({ category: 'bikes' })
    expect(get).toHaveBeenCalledWith('/classifieds', {
      params: { category: 'bikes', limit: undefined, cursor: undefined, q: undefined },
      signal: undefined,
    })
    await fetchClassifiedItem('a b')
    expect(get).toHaveBeenLastCalledWith('/classifieds/a%20b', { signal: undefined })
    get.mockResolvedValueOnce({ items: [{ id: 1 }] } as never)
    await expect(fetchSimilarClassifieds('x')).resolves.toEqual([{ id: 1 }])
    expect(get).toHaveBeenLastCalledWith('/classifieds/x/similar', { signal: undefined })
  })
})

describe('jobsService', () => {
  it('فهرست، آیتم و مشابه‌ها را می‌خواند', async () => {
    await fetchJobs({ city: 'uppsala', includeTotal: false })
    expect(get).toHaveBeenCalledWith('/jobs', {
      params: { category: undefined, city: 'uppsala', limit: undefined, cursor: undefined, q: undefined, includeTotal: undefined },
      signal: undefined,
    })
    await fetchJobItem('a/b')
    expect(get).toHaveBeenLastCalledWith('/jobs/a%2Fb', { signal: undefined })
    get.mockResolvedValueOnce({ items: [{ id: 2 }] } as never)
    await expect(fetchSimilarJobs('y')).resolves.toEqual([{ id: 2 }])
  })
})

describe('listingsService', () => {
  it('ثبت هر دو نوع آگهی را POST می‌کند', async () => {
    await createClassifiedAd({} as never)
    expect(post).toHaveBeenCalledWith('/classifieds', {})
    await createJobAd({} as never)
    expect(post).toHaveBeenLastCalledWith('/jobs', {})
  })

  it('وضعیت، ویرایش، تمدید و بستن را با مجموعهٔ درست صدا می‌زند', async () => {
    const signal = new AbortController().signal
    await fetchListingStatus('job', 't/1', { signal })
    expect(get).toHaveBeenCalledWith('/jobs/status/t%2F1', { signal })
    await fetchListingStatus('classified', 't')
    expect(get).toHaveBeenLastCalledWith('/classifieds/status/t', { signal: undefined })
    await updateListing('job', 't', {} as never)
    expect(patch).toHaveBeenCalledWith('/jobs/status/t', {})
    await renewListing('classified', 't')
    expect(post).toHaveBeenCalledWith('/classifieds/status/t/renew')
    await closeListing('job', 't')
    expect(post).toHaveBeenLastCalledWith('/jobs/status/t/close')
  })
})

describe('newsService', () => {
  it('فهرست و آیتم خبر را می‌خواند', async () => {
    await fetchNews({ q: 'اقتصاد' })
    expect(get).toHaveBeenCalledWith('/news', {
      params: { category: undefined, limit: undefined, cursor: undefined, q: 'اقتصاد' },
      signal: undefined,
    })
    await fetchNewsItem('a/b')
    expect(get).toHaveBeenLastCalledWith('/news/a%2Fb', { signal: undefined })
  })

  it('دسته‌ها را فیلتر و نام‌دار می‌کند', async () => {
    get.mockResolvedValueOnce({
      items: [
        { slug: 'a', name: 'الف' },
        { slug: 'b', name: null },
        { slug: 'c' },
      ],
    } as never)
    await expect(fetchNewsCategories()).resolves.toEqual([{ slug: 'a', name: 'الف' }])
  })
})

describe('reportsService', () => {
  it('گزارش تخلف را POST می‌کند', async () => {
    const payload = { targetType: 'news' as const, targetId: '1', reason: 'spam' as const }
    await submitContentReport(payload)
    expect(post).toHaveBeenCalledWith('/reports', payload)
  })
})
