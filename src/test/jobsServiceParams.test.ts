import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn(async (..._args: unknown[]) => ({ items: [] })) }))

vi.mock('@/services/apiClient', () => ({
  apiClient: { get: getMock },
  ApiError: class extends Error {},
  isCanceledError: () => false,
}))

import { fetchJobs } from '@/services/jobsService'

beforeEach(() => getMock.mockClear())

describe('fetchJobs params', () => {
  it('includeTotal=true را به ۱ تبدیل می‌کند', async () => {
    await fetchJobs({ city: 'stockholm', category: 'it', includeTotal: true })
    expect(getMock).toHaveBeenCalledWith(
      '/jobs',
      expect.objectContaining({
        params: expect.objectContaining({ includeTotal: '1' }),
      }),
    )
  })

  it('بدون includeTotal مقدار undefined می‌فرستد', async () => {
    await fetchJobs({})
    expect((getMock.mock.calls[0]![1] as { params: Record<string, unknown> }).params.includeTotal).toBeUndefined()
  })
})
