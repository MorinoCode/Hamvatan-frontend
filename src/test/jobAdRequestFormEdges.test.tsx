import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'u-1', email: 'u@example.se', displayName: 'کاربر', role: 'user', emailVerified: true, createdAt: '2026-01-01' },
    isLoading: false,
  }),
}))
vi.mock('@/services/listingsService', () => ({ createJobAd: vi.fn() }))
vi.mock('@/services/taxonomyService', () => ({ fetchTaxonomy: vi.fn() }))

import { createJobAd } from '@/services/listingsService'
import { fetchTaxonomy } from '@/services/taxonomyService'
import { jobKeys } from '@/hooks/useJobs'
import JobAdRequestForm from '@/components/JobAdRequestForm/JobAdRequestForm'

let client: QueryClient

const taxonomy = {
  categories: [{ slug: 'tech', name_fa: 'فناوری' }],
  locations: [{ slug: 'lund', name_fa: 'لوند' }],
}
const receipt = { message: 'ثبت شد', statusToken: 'job-tok', duplicate: false }

async function openDialog() {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <JobAdRequestForm />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await user.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
  return user
}

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/عنوان آگهی/), 'طراح محصول')
  await user.type(screen.getByLabelText(/نام کارفرما/), 'استودیو نمونه')
  await user.type(screen.getByLabelText(/شرح موقعیت شغلی/), 'همکاری تمام‌وقت در تیم محصول')
  await user.type(screen.getByLabelText(/ایمیل تماس/), 'hr@ex.se')
}

beforeEach(() => {
  vi.clearAllMocks()
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  vi.mocked(fetchTaxonomy).mockResolvedValue(taxonomy as never)
  vi.mocked(createJobAd).mockResolvedValue(receipt as never)
})

describe('JobAdRequestForm with server taxonomy', () => {
  it('preselects the first server category and sends the optional phone number', async () => {
    client.setQueryData(jobKeys.taxonomy, taxonomy)
    const user = await openDialog()
    expect(screen.getByLabelText(/دسته‌بندی/)).toHaveValue('tech')
    expect(within(screen.getByLabelText('شهر')).getByRole('option', { name: 'لوند' })).toBeInTheDocument()

    await fillValid(user)
    await user.type(screen.getByLabelText('شماره تماس (اختیاری)'), '070-123 45 67')
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))

    await screen.findByText('آگهی شما ثبت شد')
    expect(createJobAd).toHaveBeenCalledWith(
      expect.objectContaining({ categorySlug: 'tech', contactPhone: '070-123 45 67' }),
    )
  })

  it('leaves the category empty when the server has none and refuses to submit', async () => {
    client.setQueryData(jobKeys.taxonomy, { categories: [], locations: [] })
    const user = await openDialog()
    expect(screen.getByLabelText(/دسته‌بندی/)).toHaveValue('')
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    expect(await screen.findByText('دسته‌بندی را انتخاب کنید')).toBeInTheDocument()
    expect(createJobAd).not.toHaveBeenCalled()
  })

  it('«ثبت آگهی دیگر» resets the category from the current taxonomy, even if it became empty', async () => {
    client.setQueryData(jobKeys.taxonomy, taxonomy)
    const user = await openDialog()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    await screen.findByText('آگهی شما ثبت شد')

    act(() => {
      client.setQueryData(jobKeys.taxonomy, { categories: [], locations: [] })
    })
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی دیگر' }))
    expect(screen.getByLabelText(/دسته‌بندی/)).toHaveValue('')
    expect(screen.getByLabelText(/عنوان آگهی/)).toHaveValue('')

    // the stale slug must not be resubmitted silently
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    expect(await screen.findByText('دسته‌بندی را انتخاب کنید')).toBeInTheDocument()
    expect(createJobAd).toHaveBeenCalledTimes(1)
  })

  it('shows a server phone error and clears it when the phone is edited', async () => {
    const { ApiError } = await import('@/services/apiClient')
    vi.mocked(createJobAd).mockRejectedValueOnce(
      new ApiError('نامعتبر', { status: 422, fields: { contactPhone: 'شماره نامعتبر است' } }),
    )
    const user = await openDialog()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    expect(await screen.findByText('شماره نامعتبر است')).toBeInTheDocument()
    await user.type(screen.getByLabelText('شماره تماس (اختیاری)'), '0')
    expect(screen.queryByText('شماره نامعتبر است')).not.toBeInTheDocument()
  })
})

describe('JobAdRequestForm while submitting', () => {
  it('ignores Escape and backdrop clicks until the request settles', async () => {
    let finish: (value: unknown) => void = () => {}
    vi.mocked(createJobAd).mockImplementation(() => new Promise((resolve) => (finish = resolve)) as never)
    const user = await openDialog()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    expect(screen.getByRole('button', { name: 'در حال ثبت…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'بستن' })).toBeDisabled()

    await user.keyboard('{Escape}')
    await user.pointer({ keys: '[MouseLeft]', target: screen.getByRole('dialog').parentElement! })
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await act(async () => finish(receipt))
    expect(await screen.findByText('آگهی شما ثبت شد')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
