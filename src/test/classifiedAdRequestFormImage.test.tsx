import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'u-1', email: 'u@example.se', displayName: 'کاربر', role: 'user', emailVerified: true, createdAt: '2026-01-01' },
    isLoading: false,
  }),
}))
vi.mock('@/services/listingsService', () => ({
  createClassifiedAd: vi.fn(),
  uploadClassifiedImage: vi.fn(),
}))
vi.mock('@/services/taxonomyService', () => ({ fetchTaxonomy: vi.fn() }))

import { createClassifiedAd, uploadClassifiedImage } from '@/services/listingsService'
import { fetchTaxonomy } from '@/services/taxonomyService'
import ClassifiedAdRequestForm from '@/components/ClassifiedAdRequestForm/ClassifiedAdRequestForm'

let client: QueryClient

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

const taxonomy = {
  categories: [
    { slug: 'rentals', name_fa: 'اجاره' },
    { slug: 'sales', name_fa: 'فروش' },
  ],
  locations: [{ slug: 'malmo', name_fa: 'مالمو' }],
}

const receipt = { message: 'ثبت شد', statusToken: 'tok-9', duplicate: false }

async function openDialog(user = userEvent.setup()) {
  render(<ClassifiedAdRequestForm />, { wrapper })
  await user.click(screen.getByRole('button', { name: 'درخواست ثبت آگهی' }))
  return user
}

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/عنوان آگهی/), 'دوچرخهٔ کوهستان')
  await user.type(screen.getByLabelText(/توضیحات آگهی/), 'دوچرخه سالم با لاستیک نو و قفل')
  await user.type(screen.getByLabelText(/نام تماس/), 'مریم')
  await user.type(screen.getByLabelText(/ایمیل تماس/), 'm@ex.se')
}

function imageInput() {
  return document.getElementById('classifiedImage') as HTMLInputElement
}

function png(name = 'photo.png', size?: number) {
  const file = new File(['x'], name, { type: 'image/png' })
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size })
  return file
}

beforeEach(() => {
  vi.clearAllMocks()
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.mocked(fetchTaxonomy).mockResolvedValue(taxonomy as never)
  vi.mocked(createClassifiedAd).mockResolvedValue(receipt as never)
})

describe('taxonomy from the API', () => {
  it('lists server categories and cities and submits the selected city', async () => {
    const user = await openDialog()
    const category = screen.getByLabelText(/دسته‌بندی/)
    await within(category).findByRole('option', { name: 'اجاره' })
    expect(within(screen.getByLabelText('شهر')).getByRole('option', { name: 'مالمو' })).toBeInTheDocument()
    expect(fetchTaxonomy).toHaveBeenCalledWith('classifieds')

    await user.selectOptions(category, 'sales')
    await user.selectOptions(screen.getByLabelText('شهر'), 'malmo')
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))

    await screen.findByText('آگهی شما ثبت شد')
    expect(createClassifiedAd).toHaveBeenCalledWith(
      expect.objectContaining({ categorySlug: 'sales', citySlug: 'malmo', priceType: 'negotiable' }),
    )
  })

  it('defaults to no category when the server has none, and requires one on submit', async () => {
    vi.mocked(fetchTaxonomy).mockResolvedValue({ categories: [], locations: [] } as never)
    client.setQueryData(['classifieds', 'taxonomy'], { categories: [], locations: [] })
    const user = await openDialog()
    const category = screen.getByLabelText(/دسته‌بندی/) as HTMLSelectElement
    expect(category.value).toBe('')
    expect(within(category).getAllByRole('option')).toHaveLength(1)
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    expect(await screen.findByText('دسته‌بندی را انتخاب کنید')).toBeInTheDocument()
    expect(category).toHaveAttribute('aria-invalid', 'true')
    expect(createClassifiedAd).not.toHaveBeenCalled()
  })
})

describe('price amount', () => {
  it('sends a fixed price and clears the amount error when the price type changes', async () => {
    const user = await openDialog()
    await fillValid(user)
    await user.selectOptions(screen.getByLabelText('نوع قیمت'), 'fixed')
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    expect(await screen.findByText('برای قیمت ثابت یا ماهانه، مبلغ را وارد کنید')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('نوع قیمت'), 'per_month')
    expect(screen.queryByText(/برای قیمت ثابت یا ماهانه/)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('مبلغ (کرون)'), '4500')
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    await screen.findByText('آگهی شما ثبت شد')
    expect(createClassifiedAd).toHaveBeenCalledWith(
      expect.objectContaining({ priceType: 'per_month', priceAmount: 4500 }),
    )
  })

  it('keeps the typed amount when switching between amount-bearing price types', async () => {
    const user = await openDialog()
    await user.selectOptions(screen.getByLabelText('نوع قیمت'), 'fixed')
    await user.type(screen.getByLabelText('مبلغ (کرون)'), '900')
    await user.selectOptions(screen.getByLabelText('نوع قیمت'), 'per_month')
    expect(screen.getByLabelText('مبلغ (کرون)')).toHaveValue(900)
    await user.selectOptions(screen.getByLabelText('نوع قیمت'), 'free')
    expect(screen.getByLabelText('مبلغ (کرون)')).toHaveValue(null)
    expect(screen.getByLabelText('مبلغ (کرون)')).toBeDisabled()
  })

  it('shows server-side phone errors and clears them when the phone is edited', async () => {
    const { ApiError } = await import('@/services/apiClient')
    vi.mocked(createClassifiedAd).mockRejectedValueOnce(
      new ApiError('نامعتبر', { status: 422, fields: { contactPhone: 'شماره نامعتبر است' } }),
    )
    const user = await openDialog()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    expect(await screen.findByText('شماره نامعتبر است')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/شماره تماس/), '0701234567')
    expect(screen.queryByText('شماره نامعتبر است')).not.toBeInTheDocument()
  })
})

describe('image upload', () => {
  it('uploads a valid image, previews it and includes its URL and size in the request', async () => {
    vi.mocked(uploadClassifiedImage).mockResolvedValue({
      url: 'https://cdn.example/a.png',
      width: 800,
      height: 600,
    } as never)
    const user = await openDialog()
    const file = png()
    await user.upload(imageInput(), file)

    const preview = await screen.findByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })
    expect(preview).toHaveAttribute('src', 'https://cdn.example/a.png')
    expect(uploadClassifiedImage).toHaveBeenCalledWith(file)
    expect(imageInput()).toBeNull()

    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    await screen.findByText('آگهی شما ثبت شد')
    expect(createClassifiedAd).toHaveBeenCalledWith(
      expect.objectContaining({ imageUrl: 'https://cdn.example/a.png', imageWidth: 800, imageHeight: 600 }),
    )
  })

  it('disables the file input while the upload is in flight', async () => {
    let finish: (value: unknown) => void = () => {}
    vi.mocked(uploadClassifiedImage).mockImplementation(
      () => new Promise((resolve) => (finish = resolve)) as never,
    )
    const user = await openDialog()
    await user.upload(imageInput(), png())
    expect(imageInput()).toBeDisabled()
    finish({ url: 'https://cdn.example/b.png', width: 10, height: 10 })
    expect(await screen.findByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })).toBeInTheDocument()
  })

  it('removing the image brings the picker back and submits without an image', async () => {
    vi.mocked(uploadClassifiedImage).mockResolvedValue({
      url: 'https://cdn.example/a.png',
      width: 800,
      height: 600,
    } as never)
    const user = await openDialog()
    await user.upload(imageInput(), png())
    await user.click(await screen.findByRole('button', { name: 'حذف تصویر' }))
    expect(screen.queryByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })).not.toBeInTheDocument()
    expect(imageInput()).toBeInTheDocument()

    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    await screen.findByText('آگهی شما ثبت شد')
    expect(createClassifiedAd).toHaveBeenCalledWith(
      expect.objectContaining({ imageUrl: null, imageWidth: null, imageHeight: null }),
    )
  })

  it('«ثبت آگهی دیگر» clears the previous image preview', async () => {
    vi.mocked(uploadClassifiedImage).mockResolvedValue({
      url: 'https://cdn.example/a.png',
      width: 800,
      height: 600,
    } as never)
    const user = await openDialog()
    await user.upload(imageInput(), png())
    await screen.findByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    await user.click(await screen.findByRole('button', { name: 'ثبت آگهی دیگر' }))
    expect(screen.queryByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })).not.toBeInTheDocument()
    expect(imageInput()).toBeInTheDocument()
    expect(screen.getByLabelText(/دسته‌بندی/)).toHaveValue('rentals')
  })

  it('blocks submission when the uploaded image has no dimensions', async () => {
    vi.mocked(uploadClassifiedImage).mockResolvedValue({ url: 'https://cdn.example/c.png' } as never)
    const user = await openDialog()
    await user.upload(imageInput(), png())
    await screen.findByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    expect(screen.queryByText('آگهی شما ثبت شد')).not.toBeInTheDocument()
    expect(createClassifiedAd).not.toHaveBeenCalled()
  })

  it('shows a form error when the upload fails and keeps the picker usable', async () => {
    vi.mocked(uploadClassifiedImage).mockRejectedValue(new Error('network'))
    const user = await openDialog()
    await user.upload(imageInput(), png())
    expect(await screen.findByText('آپلود تصویر انجام نشد؛ لطفاً دوباره تلاش کنید.')).toBeInTheDocument()
    expect(imageInput()).toBeEnabled()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('rejects unsupported formats without uploading, and clears the error after a valid file', async () => {
    vi.mocked(uploadClassifiedImage).mockResolvedValue({ url: 'https://cdn.example/d.png', width: 1, height: 1 } as never)
    const user = await openDialog(userEvent.setup({ applyAccept: false }))
    await user.upload(imageInput(), new File(['x'], 'doc.gif', { type: 'image/gif' }))
    expect(screen.getByText('فرمت تصویر باید JPEG، PNG یا WebP باشد.')).toHaveAttribute('id', 'classifiedImage-error')
    expect(uploadClassifiedImage).not.toHaveBeenCalled()

    await user.upload(imageInput(), png())
    await screen.findByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })
    expect(screen.queryByText(/فرمت تصویر باید/)).not.toBeInTheDocument()
  })

  it('rejects images larger than 2 MB without uploading', async () => {
    const user = await openDialog()
    await user.upload(imageInput(), png('big.png', 2 * 1024 * 1024 + 1))
    expect(screen.getByText('حجم تصویر نباید بیشتر از ۲ مگابایت باشد.')).toBeInTheDocument()
    expect(uploadClassifiedImage).not.toHaveBeenCalled()
  })

  it('accepts an image of exactly 2 MB', async () => {
    vi.mocked(uploadClassifiedImage).mockResolvedValue({ url: 'https://cdn.example/e.png', width: 1, height: 1 } as never)
    const user = await openDialog()
    await user.upload(imageInput(), png('edge.png', 2 * 1024 * 1024))
    await waitFor(() => expect(uploadClassifiedImage).toHaveBeenCalledTimes(1))
    expect(screen.queryByText(/حجم تصویر/)).not.toBeInTheDocument()
  })

  it('does nothing when the file picker is cancelled', async () => {
    await openDialog()
    // a cancelled picker fires change with an empty FileList; userEvent.upload skips that case
    fireEvent.change(imageInput(), { target: { files: [] } })
    expect(uploadClassifiedImage).not.toHaveBeenCalled()
    expect(screen.queryByText(/فرمت تصویر|حجم تصویر/)).not.toBeInTheDocument()
  })
})

describe('closing while submitting', () => {
  it('ignores Escape and backdrop clicks until the request settles', async () => {
    let finish: (value: unknown) => void = () => {}
    vi.mocked(createClassifiedAd).mockImplementation(
      () => new Promise((resolve) => (finish = resolve)) as never,
    )
    const user = await openDialog()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))
    expect(screen.getByRole('button', { name: 'در حال ثبت…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'بستن' })).toBeDisabled()

    await user.keyboard('{Escape}')
    await user.pointer({ keys: '[MouseLeft]', target: screen.getByRole('dialog').parentElement! })
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    finish(receipt)
    expect(await screen.findByText('آگهی شما ثبت شد')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
