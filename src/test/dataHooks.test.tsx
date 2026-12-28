import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/adsService', () => ({ fetchAdsBoard: vi.fn() }))
vi.mock('@/services/newsService', () => ({
  fetchNews: vi.fn(),
  fetchNewsItem: vi.fn(),
  fetchNewsCategories: vi.fn(),
}))
vi.mock('@/services/jobsService', () => ({
  fetchJobs: vi.fn(),
  fetchJobItem: vi.fn(),
  fetchSimilarJobs: vi.fn(),
}))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: vi.fn(),
  fetchClassifiedItem: vi.fn(),
  fetchSimilarClassifieds: vi.fn(),
}))
vi.mock('@/services/businessesService', () => ({
  fetchBusinesses: vi.fn(),
  fetchBusinessItem: vi.fn(),
}))

import { fetchAdsBoard } from '@/services/adsService'
import { fetchNews, fetchNewsCategories, fetchNewsItem } from '@/services/newsService'
import { fetchJobItem, fetchJobs, fetchSimilarJobs } from '@/services/jobsService'
import {
  fetchClassifiedItem,
  fetchClassifieds,
  fetchSimilarClassifieds,
} from '@/services/classifiedsService'
import { fetchBusinesses, fetchBusinessItem } from '@/services/businessesService'
import { useAds } from '@/hooks/useAds'
import { useNewsCategories, useNewsItem, useNewsList } from '@/hooks/useNews'
import { useJobItem, useJobsList, useSimilarJobs } from '@/hooks/useJobs'
import {
  useClassifiedItem,
  useClassifiedsList,
  useSimilarClassifieds,
} from '@/hooks/useClassifieds'
import { useBusinessItem, useBusinessesList } from '@/hooks/useBusinesses'

let client: QueryClient

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

beforeEach(() => {
  vi.clearAllMocks()
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('useAds', () => {
  it('آگهی‌های جایگاه را برمی‌گرداند و limit را اعمال می‌کند', async () => {
    vi.mocked(fetchAdsBoard).mockResolvedValue({
      'news-top': [{ id: 1 }, { id: 2 }],
    } as never)
    const { result } = renderHook(() => useAds('news-top', { limit: 1 }), { wrapper })
    await waitFor(() => expect(result.current.data).toEqual([{ id: 1 }]))
    expect(fetchAdsBoard).toHaveBeenCalledWith({ placements: 'news-top', signal: expect.any(AbortSignal) })
  })

  it('جایگاه خاموش (null از API) را با isPlacementOff علامت می‌زند', async () => {
    vi.mocked(fetchAdsBoard).mockResolvedValue({ 'news-top': null } as never)
    const { result } = renderHook(() => useAds('news-top'), { wrapper })
    await waitFor(() => expect(result.current.isPlacementOff).toBe(true))
    expect(result.current.data).toEqual([])
  })

  it('جایگاه خالی را با آرایهٔ خالی و بدون درخواست می‌دهد', () => {
    const { result } = renderHook(() => useAds('' as never), { wrapper })
    expect(result.current.data).toEqual([])
    expect(fetchAdsBoard).not.toHaveBeenCalled()
  })
})

describe('news hooks', () => {
  it('فهرست، آیتم و دسته‌ها را می‌خواند', async () => {
    vi.mocked(fetchNews).mockResolvedValue({ items: [1] } as never)
    vi.mocked(fetchNewsItem).mockResolvedValue({ id: 2 } as never)
    vi.mocked(fetchNewsCategories).mockResolvedValue([{ slug: 'a', name: 'الف' }])

    const list = renderHook(() => useNewsList({ q: 'x' }), { wrapper })
    await waitFor(() => expect(list.result.current.data).toEqual({ items: [1] }))

    const item = renderHook(() => useNewsItem('slug'), { wrapper })
    await waitFor(() => expect(item.result.current.data).toEqual({ id: 2 }))

    const categories = renderHook(() => useNewsCategories(), { wrapper })
    await waitFor(() => expect(categories.result.current.data).toHaveLength(1))
  })

  it('با enabled=false درخواست نمی‌فرستد و برای slug خالی queryFn خطا می‌دهد', async () => {
    const list = renderHook(() => useNewsList({}, { enabled: false }), { wrapper })
    expect(list.result.current.fetchStatus).toBe('idle')
    expect(fetchNews).not.toHaveBeenCalled()

    renderHook(() => useNewsItem(undefined), { wrapper })
    const options = client.getQueryCache().find({ queryKey: ['news', 'item', ''] })?.options
    const queryFn = options?.queryFn as ((ctx: { signal: AbortSignal }) => Promise<unknown>) | undefined
    await expect(
      Promise.resolve().then(() => {
        if (!queryFn) throw new Error('missing queryFn')
        return queryFn({
          signal: new AbortController().signal,
        })
      }),
    ).rejects.toThrow('نشانی خبر مشخص نیست')
  })
})

describe('jobs hooks', () => {
  it('فهرست، آیتم و مشابه را می‌خواند', async () => {
    vi.mocked(fetchJobs).mockResolvedValue({ items: [] } as never)
    vi.mocked(fetchJobItem).mockResolvedValue({ id: 1 } as never)
    vi.mocked(fetchSimilarJobs).mockResolvedValue([{ id: 2 }] as never)

    const list = renderHook(() => useJobsList(), { wrapper })
    await waitFor(() => expect(list.result.current.isSuccess).toBe(true))
    expect(fetchJobs).toHaveBeenCalledWith({}, { signal: expect.any(AbortSignal) })

    const item = renderHook(() => useJobItem('a'), { wrapper })
    await waitFor(() => expect(item.result.current.data).toEqual({ id: 1 }))

    const similar = renderHook(() => useSimilarJobs('a'), { wrapper })
    await waitFor(() => expect(similar.result.current.data).toEqual([{ id: 2 }]))
  })

  it('برای شناسهٔ خالی خطا می‌دهد', async () => {
    renderHook(() => useJobItem(undefined), { wrapper })
    renderHook(() => useSimilarJobs(undefined), { wrapper })
    for (const key of [['jobs', 'item', ''], ['jobs', 'similar', '']]) {
      const fn = client.getQueryCache().find({ queryKey: key })?.options.queryFn
      await expect(
        Promise.resolve().then(() =>
          (fn as (ctx: { signal: AbortSignal }) => Promise<unknown>)({
            signal: new AbortController().signal,
          }),
        ),
      ).rejects.toThrow('شناسه آگهی مشخص نیست')
    }
  })
})

describe('classifieds hooks', () => {
  it('فهرست، آیتم و مشابه را می‌خواند', async () => {
    vi.mocked(fetchClassifieds).mockResolvedValue({ items: [] } as never)
    vi.mocked(fetchClassifiedItem).mockResolvedValue({ id: 1 } as never)
    vi.mocked(fetchSimilarClassifieds).mockResolvedValue([{ id: 2 }] as never)

    const list = renderHook(() => useClassifiedsList(), { wrapper })
    await waitFor(() => expect(list.result.current.isSuccess).toBe(true))
    const item = renderHook(() => useClassifiedItem('a'), { wrapper })
    await waitFor(() => expect(item.result.current.data).toEqual({ id: 1 }))
    const similar = renderHook(() => useSimilarClassifieds('a'), { wrapper })
    await waitFor(() => expect(similar.result.current.data).toEqual([{ id: 2 }]))
  })

  it('برای شناسهٔ خالی خطا می‌دهد', async () => {
    renderHook(() => useClassifiedItem(undefined), { wrapper })
    renderHook(() => useSimilarClassifieds(undefined), { wrapper })
    for (const key of [['classifieds', 'item', ''], ['classifieds', 'similar', '']]) {
      const fn = client.getQueryCache().find({ queryKey: key })?.options.queryFn
      await expect(
        Promise.resolve().then(() =>
          (fn as (ctx: { signal: AbortSignal }) => Promise<unknown>)({
            signal: new AbortController().signal,
          }),
        ),
      ).rejects.toThrow('شناسه آگهی مشخص نیست')
    }
  })
})

describe('business hooks', () => {
  it('فهرست و آیتم را می‌خواند', async () => {
    vi.mocked(fetchBusinesses).mockResolvedValue({ items: [] } as never)
    vi.mocked(fetchBusinessItem).mockResolvedValue({ id: 1 } as never)
    const list = renderHook(() => useBusinessesList({ city: 'x' }), { wrapper })
    await waitFor(() => expect(list.result.current.isSuccess).toBe(true))
    expect(fetchBusinesses).toHaveBeenCalledWith({ city: 'x' }, { signal: expect.any(AbortSignal) })
    const item = renderHook(() => useBusinessItem('b'), { wrapper })
    await waitFor(() => expect(item.result.current.data).toEqual({ id: 1 }))
  })

  it('برای slug خالی درخواست نمی‌فرستد و queryFn خطا می‌دهد', async () => {
    renderHook(() => useBusinessItem(undefined), { wrapper })
    const fn = client.getQueryCache().find({ queryKey: ['businesses', 'item', ''] })?.options.queryFn
    await expect(
      Promise.resolve().then(() =>
        (fn as (ctx: { signal: AbortSignal }) => Promise<unknown>)({
          signal: new AbortController().signal,
        }),
      ),
    ).rejects.toThrow('نشانی کسب‌وکار مشخص نیست')
  })
})
