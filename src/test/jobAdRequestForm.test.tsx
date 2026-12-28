import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const authState = vi.hoisted(() => ({
  user: { id: 'u-1', email: 'u@example.se', displayName: 'کاربر', role: 'user', emailVerified: true, createdAt: '2026-01-01' } as Record<string, unknown> | null,
  isLoading: false,
}))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => authState }))
vi.mock('@/services/listingsService', () => ({ createJobAd: vi.fn() }))

import { createJobAd } from '@/services/listingsService'
import { ApiError } from '@/services/apiClient'
import JobAdRequestForm from '@/components/JobAdRequestForm/JobAdRequestForm'

function LocationProbe() {
  const loc = useLocation()
  return <div data-testid="location">{loc.pathname}</div>
}

function renderForm() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/jobs']}>
        <Routes>
          <Route path="/jobs" element={<JobAdRequestForm />} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

async function openDialog() {
  renderForm()
  fireEvent.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
  return screen.getByRole('dialog')
}

function fillValid() {
  fireEvent.change(screen.getByLabelText(/عنوان آگهی/), { target: { value: 'برنامه‌نویس ارشد' } })
  fireEvent.change(screen.getByLabelText(/نام کارفرما/), { target: { value: 'شرکت نمونه' } })
  fireEvent.change(screen.getByLabelText(/شرح موقعیت شغلی/), {
    target: { value: 'کار تمام‌وقت با تیم فارسی‌زبان و دورکاری نسبی' },
  })
  fireEvent.change(screen.getByLabelText(/ایمیل تماس/), { target: { value: 'jobs@example.se' } })
}

const receipt = { message: 'ثبت شد', statusToken: 'job-tok', duplicate: false }

beforeEach(() => {
  vi.clearAllMocks()
  authState.user = { id: 'u-1', email: 'u@example.se', displayName: 'کاربر', role: 'user', emailVerified: true, createdAt: '2026-01-01' }
  authState.isLoading = false
  vi.mocked(createJobAd).mockResolvedValue(receipt as never)
})

describe('open and close', () => {
  it('redirects guests to /login instead of opening the dialog', () => {
    authState.user = null
    renderForm()
    fireEvent.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
  })
  it('باز می‌شود و با Escape بسته می‌شود', () => {
    renderForm()
    fireEvent.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Enter' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('پس‌زمینه می‌بندد و دکمهٔ بستن هم', async () => {
    const dialog = await openDialog()
    fireEvent.mouseDown(dialog)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.mouseDown(dialog.parentElement!)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('validation and submission', () => {
  it('فرم خالی خطا می‌دهد و درخواست نمی‌فرستد', async () => {
    await openDialog()
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText('نام کارفرما را وارد کنید')).toBeInTheDocument()
    expect(screen.getByText('عنوان باید حداقل ۳ نویسه باشد')).toBeInTheDocument()
    expect(createJobAd).not.toHaveBeenCalled()
  })

  it('خطای فیلد را با تایپ پاک می‌کند', async () => {
    await openDialog()
    fireEvent.submit(document.querySelector('form')!)
    fireEvent.change(screen.getByLabelText(/نام کارفرما/), { target: { value: 'شرکت' } })
    expect(screen.queryByText('نام کارفرما را وارد کنید')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/دسته‌بندی/), { target: { value: 'it' } })
    expect(screen.getByLabelText(/دسته‌بندی/)).toHaveValue('it')
  })

  it('ثبت موفق رسید، لینک و هشدار تکراری را نشان می‌دهد', async () => {
    vi.mocked(createJobAd).mockResolvedValue({ ...receipt, duplicate: true } as never)
    await openDialog()
    fillValid()
    fireEvent.change(screen.getByLabelText('شهر'), { target: { value: 'stockholm' } })
    fireEvent.change(screen.getByLabelText('نوع همکاری'), { target: { value: 'part-time' } })
    fireEvent.change(screen.getByLabelText('نشانی درخواست (اختیاری)'), {
      target: { value: 'https://example.se/apply' },
    })
    fireEvent.change(screen.getByLabelText('حداقل حقوق (اختیاری)'), { target: { value: '30000' } })
    fireEvent.change(screen.getByLabelText('حداکثر حقوق (اختیاری)'), { target: { value: '40000' } })
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText('آگهی شما ثبت شد')).toBeInTheDocument()
    expect(createJobAd).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'برنامه‌نویس ارشد',
        companyName: 'شرکت نمونه',
        citySlug: 'stockholm',
        employmentType: 'part-time',
        salaryMin: 30000,
        salaryMax: 40000,
        applyUrl: 'https://example.se/apply',
      }),
    )
    expect(screen.getByRole('link', { name: 'پیگیری وضعیت آگهی' })).toHaveAttribute(
      'href',
      '/post-ad/status/job/job-tok',
    )
    expect(screen.getByText(/شبیه آگهی قبلی/)).toBeInTheDocument()
  })

  it('«ثبت آگهی دیگر» فرم خالی برمی‌گرداند', async () => {
    await openDialog()
    fillValid()
    fireEvent.submit(document.querySelector('form')!)
    await screen.findByText('آگهی شما ثبت شد')
    fireEvent.click(screen.getByRole('button', { name: 'ثبت آگهی دیگر' }))
    expect(screen.getByLabelText(/عنوان آگهی/)).toHaveValue('')
    expect(screen.getByLabelText('شهر')).toHaveValue('')
  })

  it('خطای ۴۲۹ و فیلدهای سرور و خطای ناشناخته را نشان می‌دهد', async () => {
    vi.mocked(createJobAd).mockRejectedValueOnce(
      new ApiError('زیاد', {
        status: 429,
        fields: { companyName: 'تکراری', categorySlug: 'دستهٔ نامعتبر', employmentType: 'نوع نامعتبر' },
      }),
    )
    await openDialog()
    fillValid()
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/تعداد درخواست‌های شما زیاد/)).toBeInTheDocument()
    expect(screen.getByText('تکراری')).toBeInTheDocument()
    expect(screen.getByText('دستهٔ نامعتبر')).toBeInTheDocument()
    expect(screen.getByText('نوع نامعتبر')).toBeInTheDocument()
    expect(screen.getByLabelText(/دسته‌بندی/)).toHaveAttribute('aria-invalid', 'true')
    vi.mocked(createJobAd).mockRejectedValueOnce(new Error('boom'))
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText(/ثبت آگهی ممکن نشد/)).toBeInTheDocument()
  })

  it('خطای ApiError ساده پیام خودش را نشان می‌دهد', async () => {
    vi.mocked(createJobAd).mockRejectedValue(new ApiError('سرویس خطا'))
    await openDialog()
    fillValid()
    fireEvent.submit(document.querySelector('form')!)
    expect(await screen.findByText('سرویس خطا')).toBeInTheDocument()
  })
})
