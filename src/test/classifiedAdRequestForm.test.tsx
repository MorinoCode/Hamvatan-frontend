import { fireEvent, render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'

const authState = vi.hoisted(() => ({
  user: { id: 'u-1', email: 'u@example.se', displayName: 'کاربر', role: 'user', emailVerified: true, createdAt: '2026-01-01' } as Record<string, unknown> | null,
  isLoading: false,
}))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => authState }))
vi.mock('@/services/listingsService', () => ({ createClassifiedAd: vi.fn() }))

import { createClassifiedAd } from '@/services/listingsService'
import { ApiError } from '@/services/apiClient'
import ClassifiedAdRequestForm from '@/components/ClassifiedAdRequestForm/ClassifiedAdRequestForm'

let client: QueryClient

function LocationProbe() {
  const loc = useLocation()
  return <div data-testid="location">{loc.pathname}</div>
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/classifieds']}>
        <Routes>
          <Route path="/classifieds" element={children} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

function renderForm() {
  return render(<ClassifiedAdRequestForm />, { wrapper })
}

async function openDialog() {
  renderForm()
  await userEvent.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
  return screen.getByRole('dialog')
}

async function fillValid() {
  await userEvent.type(screen.getByLabelText(/عنوان آگهی/), 'آپارتمان دو اتاقه')
  await userEvent.type(screen.getByLabelText(/توضیحات آگهی/), 'آپارتمان روشن در سولنا با دسترسی خوب')
  await userEvent.type(screen.getByLabelText(/نام تماس/), 'علی')
  await userEvent.type(screen.getByLabelText(/ایمیل تماس/), 'a@b.se')
}

const receipt = { message: 'ثبت شد', statusToken: 'tok-1', duplicate: false }

beforeEach(() => {
  vi.clearAllMocks()
  authState.user = { id: 'u-1', email: 'u@example.se', displayName: 'کاربر', role: 'user', emailVerified: true, createdAt: '2026-01-01' }
  authState.isLoading = false
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.mocked(createClassifiedAd).mockResolvedValue(receipt as never)
})

describe('auth gate', () => {
  it('redirects guests to /login instead of opening the dialog', async () => {
    authState.user = null
    renderForm()
    await userEvent.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
  })
})

describe('open and close', () => {
  it('دیالوگ را باز می‌کند و Escape آن را می‌بندد', async () => {
    renderForm()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(document.body.style.overflow).toBe('hidden')
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.body.style.overflow).not.toBe('hidden')
  })

  it('کلیک روی پس‌زمینه می‌بندد ولی کلیک داخل دیالوگ نه', async () => {
    const dialog = await openDialog()
    await userEvent.click(dialog)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.click(dialog.parentElement!)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('دکمهٔ ضربدر و انصراف می‌بندند', async () => {
    await openDialog()
    await userEvent.click(screen.getByRole('button', { name: 'بستن' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
    await userEvent.click(screen.getByRole('button', { name: 'انصراف' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('validation', () => {
  it('فرم خالی را با خطای هر فیلد برمی‌گرداند و درخواست نمی‌فرستد', async () => {
    await openDialog()
    await userEvent.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    expect(await screen.findByText('عنوان باید حداقل ۳ نویسه باشد')).toBeInTheDocument()
    expect(screen.getByText('توضیحات باید حداقل ۱۰ نویسه باشد')).toBeInTheDocument()
    expect(screen.getByText('نام تماس را وارد کنید')).toBeInTheDocument()
    expect(screen.getByText('ایمیل معتبر نیست')).toBeInTheDocument()
    expect(createClassifiedAd).not.toHaveBeenCalled()
  })

  it('خطای فیلد را با تایپ پاک می‌کند و خطای دسته را با انتخاب', async () => {
    await openDialog()
    await userEvent.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    await userEvent.type(screen.getByLabelText(/عنوان آگهی/), 'عنوان تازه')
    expect(screen.queryByText('عنوان باید حداقل ۳ نویسه باشد')).not.toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText(/دسته‌بندی/), 'market')
    expect(screen.queryByText('دسته‌بندی را انتخاب کنید')).not.toBeInTheDocument()
  })

  it('مبلغ را با نوع قیمت هم‌گام می‌کند و خطایش را پاک می‌کند', async () => {
    await openDialog()
    const price = screen.getByLabelText('مبلغ (کرون)') as HTMLInputElement
    expect(price).toBeDisabled()
    expect(screen.getByText('برای این نوع قیمت، مبلغ لازم نیست.')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('نوع قیمت'), 'fixed')
    expect(price).not.toBeDisabled()
    await userEvent.type(screen.getByLabelText('شهر'), 'stockholm')
    expect(screen.queryByText(/برای قیمت ثابت یا ماهانه/)).not.toBeInTheDocument()
    expect((screen.getByLabelText('مبلغ (کرون)') as HTMLInputElement).value).toBe('')
    await userEvent.selectOptions(screen.getByLabelText('نوع قیمت'), 'negotiable')
    expect(screen.queryByText(/برای این نوع قیمت، مبلغ لازم نیست/)).toBeInTheDocument()
    expect((screen.getByLabelText('مبلغ (کرون)') as HTMLInputElement).value).toBe('')
  })
})

describe('submission', () => {
  it('ثبت موفق، رسید و لینک پیگیری را نشان می‌دهد', async () => {
    await openDialog()
    await fillValid()
    fireEvent.submit(document.getElementById('classified-request-form')!)
    expect(await screen.findByText('آگهی شما ثبت شد')).toBeInTheDocument()
    expect(createClassifiedAd).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'آپارتمان دو اتاقه', contactEmail: 'a@b.se' }),
    )
    expect(screen.getByRole('link', { name: 'پیگیری وضعیت آگهی' })).toHaveAttribute(
      'href',
      '/post-ad/status/classified/tok-1',
    )
    expect(screen.getByText('ثبت شد')).toBeInTheDocument()
  })

  it('رسید تکراری هشدار می‌دهد و «ثبت دیگری» فرم را پاک می‌کند', async () => {
    vi.mocked(createClassifiedAd).mockResolvedValue({ ...receipt, duplicate: true } as never)
    await openDialog()
    await fillValid()
    fireEvent.submit(document.getElementById('classified-request-form')!)
    expect(await screen.findByText(/شبیه آگهی قبلی/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'ثبت آگهی دیگر' }))
    expect(screen.getByLabelText(/عنوان آگهی/)).toHaveValue('')
    expect(screen.queryByText('آگهی شما ثبت شد')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
  })

  it('دکمهٔ بستن در رسید دیالوگ را می‌بندد', async () => {
    await openDialog()
    await fillValid()
    fireEvent.submit(document.getElementById('classified-request-form')!)
    await screen.findByText('آگهی شما ثبت شد')
    const closeButtons = screen.getAllByRole('button', { name: 'بستن' })
    await userEvent.click(closeButtons[closeButtons.length - 1])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('خطای ۴۲۹ پیام نرخ و فیلدهای سرور را نشان می‌دهد', async () => {
    vi.mocked(createClassifiedAd).mockRejectedValue(
      new ApiError('زیاد', { status: 429, fields: { title: 'تکراری', categorySlug: 'دستهٔ نامعتبر' } }),
    )
    await openDialog()
    await fillValid()
    fireEvent.submit(document.getElementById('classified-request-form')!)
    expect(await screen.findByText(/تعداد درخواست‌های شما زیاد/)).toBeInTheDocument()
    expect(screen.getByText('تکراری')).toBeInTheDocument()
    expect(screen.getByText('دستهٔ نامعتبر')).toBeInTheDocument()
    expect(screen.getByLabelText(/دسته‌بندی/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('خطای ApiError بدون فیلد و خطای ناشناخته پیام مناسب می‌دهند', async () => {
    vi.mocked(createClassifiedAd).mockRejectedValueOnce(new ApiError('سرویس خطا'))
    await openDialog()
    await fillValid()
    fireEvent.submit(document.getElementById('classified-request-form')!)
    expect(await screen.findByText('سرویس خطا')).toBeInTheDocument()
    vi.mocked(createClassifiedAd).mockRejectedValueOnce(new Error('boom'))
    fireEvent.submit(document.getElementById('classified-request-form')!)
    expect(await screen.findByText(/ثبت آگهی ممکن نشد/)).toBeInTheDocument()
  })

  it('حین ارسال دکمه غیرفعال و متن آن عوض می‌شود', async () => {
    let resolve: (value: unknown) => void = () => {}
    const mockCreate = vi.fn(() => new Promise((res) => { resolve = res }))
    vi.mocked(createClassifiedAd).mockImplementation(mockCreate as never)
    await openDialog()
    await fillValid()
    await act(async () => {
      fireEvent.submit(document.getElementById('classified-request-form')!)
    })
    // Check if createClassifiedAd was called
    expect(mockCreate).toHaveBeenCalled()
    // Allow React to process the state update
    await waitFor(() => {})
    // Debug: check what buttons exist
    const buttons = screen.getAllByRole('button')
    console.log('Buttons:', buttons.map(b => b.textContent))
    const button = await screen.findByRole('button', { name: 'در حال ثبت…' })
    expect(button).toBeDisabled()
    resolve(receipt)
    await waitFor(() => expect(screen.getByText('آگهی شما ثبت شد')).toBeInTheDocument())
  })
})