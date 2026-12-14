import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RequestOptions } from '@/services/apiClient'

// سرویس‌ها باید signal را دست‌نخورده به لایهٔ axios بدهند؛ همین‌جا گرفته می‌شود.
const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }))

vi.mock('@/services/apiClient', () => ({
  apiClient: { get: getMock, post: vi.fn() },
}))

const { fetchNews, fetchNewsItem } = await import('@/services/newsService')
const { fetchJobs, fetchJobItem } = await import('@/services/jobsService')
const { fetchClassifieds, fetchClassifiedItem } = await import('@/services/classifiedsService')
const { fetchBusinesses, fetchBusinessItem } = await import('@/services/businessesService')
const { fetchAdsBoard } = await import('@/services/adsService')

beforeEach(() => {
  getMock.mockReset()
  getMock.mockResolvedValue({})
})

describe('AbortSignal تا axios', () => {
  it('فهرست‌ها signal را در config می‌فرستند', async () => {
    const { signal } = new AbortController()
    const options: RequestOptions = { signal }

    await fetchNews({ limit: 5 }, options)
    await fetchJobs({ category: 'it', limit: 10 }, options)
    await fetchClassifieds({ limit: 3 }, options)
    await fetchBusinesses({ limit: 20 }, options)

    const configs = getMock.mock.calls.map(([, config]) => config as { signal?: AbortSignal })
    expect(configs).toHaveLength(4)
    for (const config of configs) expect(config.signal).toBe(signal)
  })

  it('مسیرهای جزئیات هم signal را پاس می‌دهند', async () => {
    const { signal } = new AbortController()

    await fetchNewsItem('news-1', { signal })
    await fetchJobItem('job-1', { signal })
    await fetchClassifiedItem('classified-1', { signal })
    await fetchBusinessItem('business-1', { signal })
    await fetchAdsBoard({ signal })

    const configs = getMock.mock.calls.map(([, config]) => config as { signal?: AbortSignal })
    for (const config of configs) expect(config.signal).toBe(signal)
  })

  it('بدون گزینه، signal تعریف‌نشده می‌ماند (سازگاری با فراخوانی‌های قدیمی/SSR)', async () => {
    await fetchJobs({ limit: 10 })
    const config = getMock.mock.calls[0][1] as { signal?: AbortSignal }
    expect(config.signal).toBeUndefined()
  })
})
