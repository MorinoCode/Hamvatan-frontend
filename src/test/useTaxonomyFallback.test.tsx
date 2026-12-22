import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/taxonomyService', () => ({
  fetchTaxonomy: vi.fn(),
  fetchAllTaxonomy: vi.fn(),
}))

import { fetchAllTaxonomy, fetchTaxonomy } from '@/services/taxonomyService'
import { useAllTaxonomy, useFindLabel, useTaxonomy } from '@/hooks/useTaxonomy'
import { BUSINESS_CATEGORIES, CITIES, CLASSIFIED_CATEGORIES, JOB_CATEGORIES } from '@/constants/categories'
import { ApiError } from '@/services/apiClient'

let client: QueryClient

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

beforeEach(() => {
  vi.clearAllMocks()
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

const apiTaxonomy = {
  categories: [{ slug: 'cars', name_fa: 'خودرو' }],
  locations: [{ slug: 'lund', name_fa: 'لوند' }],
}

describe('useTaxonomy', () => {
  it.each([
    ['classifieds', CLASSIFIED_CATEGORIES],
    ['jobs', JOB_CATEGORIES],
    ['businesses', BUSINESS_CATEGORIES],
  ] as const)('uses static %s categories for first paint, then replaces them with API data', async (kind, staticCats) => {
    vi.mocked(fetchTaxonomy).mockResolvedValue(apiTaxonomy)
    const { result } = renderHook(() => useTaxonomy(kind), { wrapper })
    expect(result.current.categories).toBe(staticCats)
    expect(result.current.locations).toBe(CITIES)
    expect(result.current.isLoading).toBe(true)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(fetchTaxonomy).toHaveBeenCalledWith(kind)
    expect(result.current.categories).toEqual([{ slug: 'cars', label: 'خودرو' }])
    expect(result.current.locations).toEqual([{ slug: 'lund', label: 'لوند' }])
    expect(result.current.isLoading).toBe(false)
  })

  it('keeps the static fallback and exposes the error when the API fails', async () => {
    const error = new ApiError('down', { status: 503 })
    vi.mocked(fetchTaxonomy).mockRejectedValue(error)
    const { result } = renderHook(() => useTaxonomy('jobs'), { wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toBe(error)
    expect(result.current.categories).toBe(JOB_CATEGORIES)
    expect(result.current.isLoading).toBe(false)
  })
})

describe('useAllTaxonomy', () => {
  it('serves a static fallback until the combined taxonomy request resolves', async () => {
    const all = {
      classifieds: { categories: [] },
      jobs: { categories: [] },
      businesses: { categories: [] },
      locations: [{ slug: 'lund', name_fa: 'لوند' }],
    }
    vi.mocked(fetchAllTaxonomy).mockResolvedValue(all)
    const { result } = renderHook(() => useAllTaxonomy(), { wrapper })
    expect(result.current.data).toEqual({
      classifieds: { categories: CLASSIFIED_CATEGORIES },
      jobs: { categories: JOB_CATEGORIES },
      businesses: { categories: BUSINESS_CATEGORIES },
      locations: CITIES,
    })
    expect(result.current.isLoading).toBe(true)
    await waitFor(() => expect(result.current.data).toBe(all))
    expect(fetchAllTaxonomy).toHaveBeenCalledTimes(1)
    expect(result.current.isLoading).toBe(false)
    expect(result.current.isError).toBe(false)
    expect(result.current.error).toBeNull()
  })
})

describe('useFindLabel', () => {
  it('resolves labels from API data, then the caller fallback, then the slug itself', async () => {
    vi.mocked(fetchTaxonomy).mockResolvedValue(apiTaxonomy)
    const { result } = renderHook(() => useFindLabel('classifieds'), { wrapper })
    // پیش از پاسخ API برچسب از ثوابت استاتیک خوانده می‌شود
    expect(result.current('housing')).toBe('مسکن')
    await waitFor(() => expect(result.current('cars')).toBe('خودرو'))
    expect(result.current('housing', 'برچسب پیش‌فرض')).toBe('برچسب پیش‌فرض')
    expect(result.current('unknown-slug')).toBe('unknown-slug')
  })
})
