import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PostAdPage from '@/pages/PostAdPage/PostAdPage'
import { ApiError } from '@/services/apiClient'

const listings = vi.hoisted(() => ({
  createJobAd: vi.fn(),
  createClassifiedAd: vi.fn(),
  uploadClassifiedImage: vi.fn(),
}))
const taxonomy = vi.hoisted(() => ({ fetchTaxonomy: vi.fn() }))
const authState = vi.hoisted(() => ({
  user: {
    id: 'u-1',
    email: '',
    displayName: '',
    role: 'user',
    emailVerified: true,
    createdAt: '2026-01-01',
  } as {
    id: string
    email: string
    displayName: string
    role: string
    emailVerified: boolean
    createdAt: string
  } | null,
  isLoading: false,
}))

vi.mock('@/services/listingsService', () => listings)
vi.mock('@/services/taxonomyService', () => taxonomy)
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => authState,
}))

/** برچسب فیلد اجباری با «*» تمام می‌شود. */
const lbl = (text: string) => new RegExp(`^${text}\\*?$`)

const RECEIPT = {
  kind: 'job',
  id: '42',
  slug: 'dev',
  status: 'pending_review',
  createdAt: '2026-01-01',
  statusToken: 'tok-123',
  duplicate: false,
  message: 'ok',
}

function LocationProbe() {
  const location = useLocation()
  const stateFrom = (location.state as { from?: string } | null)?.from ?? ''
  return (
    <div data-testid="location" data-from={stateFrom}>
      {location.pathname}
    </div>
  )
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/post-ad']}>
        <Routes>
          <Route path="/post-ad" element={<PostAdPage />} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

type User = ReturnType<typeof userEvent.setup>

async function fillCommon(user: User, category: string) {
  await user.type(screen.getByLabelText(lbl('عنوان آگهی')), 'برنامه‌نویس ارشد')
  await user.type(screen.getByLabelText(lbl('توضیحات آگهی')), 'توضیحات کامل برای این آگهی')
  await user.selectOptions(screen.getByLabelText(lbl('دسته‌بندی')), category)
  await user.type(screen.getByLabelText(lbl('ایمیل تماس')), 'Boss@Example.com')
}

async function fillJob(user: User) {
  await fillCommon(user, 'it')
  await user.type(screen.getByLabelText(lbl('نام کارفرما')), 'Acme AB')
}

async function switchToClassified(user: User) {
  await user.click(screen.getByRole('button', { name: /آگهی متفرقه/ }))
}

async function fillClassified(user: User) {
  await fillCommon(user, 'housing')
  await user.type(screen.getByLabelText(lbl('نام تماس')), 'Sara')
}

const submit = (user: User) => user.click(screen.getByRole('button', { name: 'ثبت آگهی' }))

function pngFile(size = 1000, type = 'image/png') {
  const file = new File(['x'], 'photo.png', { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

beforeEach(() => {
  for (const fn of [...Object.values(listings), ...Object.values(taxonomy)]) fn.mockReset()
  taxonomy.fetchTaxonomy.mockRejectedValue(new Error('offline'))
  authState.user = {
    id: 'u-1',
    email: '',
    displayName: '',
    role: 'user',
    emailVerified: true,
    createdAt: '2026-01-01',
  }
  authState.isLoading = false
})

describe('PostAdPage — auth gate', () => {
  it('redirects guests to /login with from=/post-ad', async () => {
    authState.user = null
    renderPage()
    const loc = await screen.findByTestId('location')
    expect(loc).toHaveTextContent('/login')
    expect(loc).toHaveAttribute('data-from', '/post-ad')
  })

  it('prefills contact email and classified contact name from logged-in user', async () => {
    authState.user = {
      id: 'u-1',
      email: 'member@example.se',
      displayName: 'مریم رضایی',
      role: 'user',
      emailVerified: true,
      createdAt: '2026-01-01',
    }
    const user = userEvent.setup()
    renderPage()
    expect(screen.getByLabelText(lbl('ایمیل تماس'))).toHaveValue('member@example.se')
    await switchToClassified(user)
    expect(screen.getByLabelText(lbl('ایمیل تماس'))).toHaveValue('member@example.se')
    expect(screen.getByLabelText(lbl('نام تماس'))).toHaveValue('مریم رضایی')
  })
})

describe('PostAdPage — kind switching', () => {
  it('starts on job ads with job categories and job-only fields', () => {
    renderPage()
    expect(screen.getByRole('button', { name: /آگهی کاری/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /آگهی متفرقه/ })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByLabelText(lbl('نام کارفرما'))).toBeInTheDocument()
    expect(screen.queryByLabelText(lbl('نام تماس'))).not.toBeInTheDocument()
    const category = screen.getByLabelText(lbl('دسته‌بندی'))
    expect(within(category).getByRole('option', { name: 'IT و برنامه‌نویسی' })).toBeInTheDocument()
    expect(within(category).queryByRole('option', { name: 'مسکن' })).not.toBeInTheDocument()
    expect(
      within(screen.getByLabelText('شهر')).getByRole('option', { name: 'استکهلم' }),
    ).toBeInTheDocument()
  })

  it('switching to classified shows classified categories and fields and resets typed values', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.type(screen.getByLabelText(lbl('عنوان آگهی')), 'something')
    await switchToClassified(user)

    expect(screen.getByRole('button', { name: /آگهی متفرقه/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText(lbl('عنوان آگهی'))).toHaveValue('')
    expect(screen.queryByLabelText(lbl('نام کارفرما'))).not.toBeInTheDocument()
    expect(screen.getByLabelText(lbl('نام تماس'))).toBeInTheDocument()
    const category = screen.getByLabelText(lbl('دسته‌بندی'))
    expect(within(category).getByRole('option', { name: 'مسکن' })).toBeInTheDocument()
    expect(within(category).queryByRole('option', { name: 'IT و برنامه‌نویسی' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /آگهی کاری/ }))
    expect(screen.getByLabelText(lbl('نام کارفرما'))).toBeInTheDocument()
  })
})

describe('PostAdPage — validation', () => {
  it('shows field errors on empty submit, without calling the API, and clears an error once edited', async () => {
    const user = userEvent.setup()
    renderPage()
    await submit(user)

    const title = screen.getByLabelText(lbl('عنوان آگهی'))
    expect(screen.getByText('عنوان باید حداقل ۳ نویسه باشد')).toBeInTheDocument()
    expect(title).toHaveAttribute('aria-invalid', 'true')
    const description = screen.getByLabelText(lbl('توضیحات آگهی'))
    expect(description).toHaveAttribute('aria-invalid', 'true')
    expect(description).toHaveAttribute('aria-describedby', 'description-error')
    expect(screen.getByText('توضیحات باید حداقل ۱۰ نویسه باشد')).toBeInTheDocument()
    expect(screen.getByLabelText(lbl('دسته‌بندی'))).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('دسته‌بندی را انتخاب کنید')).toBeInTheDocument()
    expect(screen.getByText('نام کارفرما را وارد کنید')).toBeInTheDocument()
    expect(screen.getByText('ایمیل معتبر نیست')).toBeInTheDocument()
    expect(listings.createJobAd).not.toHaveBeenCalled()

    await user.type(title, 'a')
    expect(screen.queryByText('عنوان باید حداقل ۳ نویسه باشد')).not.toBeInTheDocument()
    expect(title).not.toHaveAttribute('aria-invalid')
    // خطای بقیهٔ فیلدها با تایپ در عنوان پاک نمی‌شود
    expect(screen.getByText('ایمیل معتبر نیست')).toBeInTheDocument()
  })

  it('validates job salary range', async () => {
    const user = userEvent.setup()
    renderPage()
    await fillJob(user)
    await user.type(screen.getByLabelText('حداقل حقوق (اختیاری)'), '50000')
    await user.type(screen.getByLabelText('حداکثر حقوق (اختیاری)'), '30000')
    await submit(user)
    expect(screen.getByText('حداقل حقوق نباید بیشتر از حداکثر باشد')).toBeInTheDocument()
    expect(listings.createJobAd).not.toHaveBeenCalled()
  })
})

describe('PostAdPage — job submission', () => {
  it('submits a normalised job payload and shows the receipt with default warning', async () => {
    let resolve!: (value: unknown) => void
    listings.createJobAd.mockReturnValue(new Promise((r) => (resolve = r)))
    const user = userEvent.setup()
    renderPage()
    await fillJob(user)
    await user.selectOptions(screen.getByLabelText(lbl('نوع همکاری')), 'remote')
    await user.selectOptions(screen.getByLabelText('شهر'), 'malmo')
    await user.type(screen.getByLabelText('شماره تماس (اختیاری)'), '0701234567')
    await user.type(screen.getByLabelText('نشانی درخواست (اختیاری)'), 'https://acme.se/jobs')
    await user.type(screen.getByLabelText('حداقل حقوق (اختیاری)'), '۳۰۰۰۰')
    await user.type(screen.getByLabelText('حداکثر حقوق (اختیاری)'), '40000')
    await submit(user)

    expect(listings.createJobAd).toHaveBeenCalledWith({
      title: 'برنامه‌نویس ارشد',
      description: 'توضیحات کامل برای این آگهی',
      categorySlug: 'it',
      citySlug: 'malmo',
      employmentType: 'remote',
      companyName: 'Acme AB',
      contactEmail: 'boss@example.com',
      contactPhone: '0701234567',
      applyUrl: 'https://acme.se/jobs',
      salaryMin: 30000,
      salaryMax: 40000,
    })
    expect(listings.createClassifiedAd).not.toHaveBeenCalled()
    const pending = screen.getByRole('button', { name: 'در حال ثبت…' })
    expect(pending).toBeDisabled()

    resolve(RECEIPT)
    expect(await screen.findByRole('heading', { name: 'آگهی شما ثبت شد' })).toBeInTheDocument()
    expect(screen.getByText(/وضعیت: در انتظار بررسی/)).toBeInTheDocument()
    expect(screen.getByText(/این آگهی به حساب کاربری شما متصل شد/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'مدیریت آگهی‌های من' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/account')
  })

  it('shows a raw non-review status and can go home', async () => {
    listings.createJobAd.mockResolvedValue({ ...RECEIPT, status: 'published' })
    const user = userEvent.setup()
    renderPage()
    await fillJob(user)
    await submit(user)

    expect(await screen.findByText('وضعیت: published')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'بازگشت به صفحه اصلی' }))
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/)
  })

  it('redirects to /login if submit returns 401', async () => {
    listings.createJobAd.mockRejectedValue(new ApiError('Unauthorized', { status: 401 }))
    const user = userEvent.setup()
    renderPage()
    await fillJob(user)
    await submit(user)

    const loc = await screen.findByTestId('location')
    expect(loc).toHaveTextContent('/login')
    expect(loc).toHaveAttribute('data-from', '/post-ad')
  })

  it('shows the rate-limit message on 429 and re-enables submit', async () => {
    listings.createJobAd.mockRejectedValue(new ApiError('Too many', { status: 429 }))
    const user = userEvent.setup()
    renderPage()
    await fillJob(user)
    await submit(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'تعداد درخواست‌های شما زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.',
    )
    expect(screen.queryByText('Too many')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ثبت آگهی' })).toBeEnabled()
  })

  it('maps server field errors onto the inputs and shows the server message', async () => {
    listings.createJobAd.mockRejectedValue(
      new ApiError('عنوان تکراری است', { status: 422, fields: { title: 'این عنوان قبلاً ثبت شده' } }),
    )
    const user = userEvent.setup()
    renderPage()
    await fillJob(user)
    await submit(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('عنوان تکراری است')
    expect(screen.getByText('این عنوان قبلاً ثبت شده')).toBeInTheDocument()
    expect(screen.getByLabelText(lbl('عنوان آگهی'))).toHaveAttribute('aria-invalid', 'true')
  })

  it('falls back to a generic error message when the server error has no message or fields', async () => {
    listings.createJobAd.mockRejectedValue(new ApiError('', { status: 500 }))
    const user = userEvent.setup()
    renderPage()
    await fillJob(user)
    await submit(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('خطا در ثبت آگهی؛ لطفاً دوباره تلاش کنید.')
    expect(screen.getByLabelText(lbl('عنوان آگهی'))).not.toHaveAttribute('aria-invalid')
  })
})

describe('PostAdPage — classified submission and image upload', () => {
  it('uploads an image, previews it and sends it with the classified payload', async () => {
    listings.uploadClassifiedImage.mockResolvedValue({
      url: 'https://cdn.test/a.webp',
      width: 800,
      height: 600,
      size: 1000,
      mimeType: 'image/webp',
    })
    listings.createClassifiedAd.mockResolvedValue({ ...RECEIPT, kind: 'classified', statusToken: 'ctok' })
    const user = userEvent.setup()
    renderPage()
    await switchToClassified(user)
    await fillClassified(user)
    await user.selectOptions(screen.getByLabelText(lbl('نوع قیمت')), 'fixed')
    await user.type(screen.getByLabelText('مبلغ (کرون)'), '1500')
    await user.type(screen.getByLabelText('شماره تماس (اختیاری)'), ' 08-123 ')

    const file = pngFile()
    await user.upload(screen.getByLabelText('تصویر آگهی (اختیاری)'), file)
    expect(listings.uploadClassifiedImage).toHaveBeenCalledWith(file)
    expect(await screen.findByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })).toHaveAttribute(
      'src',
      'https://cdn.test/a.webp',
    )

    await submit(user)
    expect(listings.createClassifiedAd).toHaveBeenCalledWith({
      title: 'برنامه‌نویس ارشد',
      description: 'توضیحات کامل برای این آگهی',
      categorySlug: 'housing',
      citySlug: null,
      priceType: 'fixed',
      priceAmount: 1500,
      contactName: 'Sara',
      contactEmail: 'boss@example.com',
      contactPhone: '08-123',
      imageUrl: 'https://cdn.test/a.webp',
      imageWidth: 800,
      imageHeight: 600,
    })
    expect(listings.createJobAd).not.toHaveBeenCalled()

    await user.click(await screen.findByRole('button', { name: 'مدیریت آگهی‌های من' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/account')
  })

  it('removing the uploaded image restores the picker and drops it from the payload', async () => {
    listings.uploadClassifiedImage.mockResolvedValue({ url: 'https://cdn.test/a.webp', width: 1, height: 1 })
    listings.createClassifiedAd.mockResolvedValue(RECEIPT)
    const user = userEvent.setup()
    renderPage()
    await switchToClassified(user)
    await fillClassified(user)
    await user.upload(screen.getByLabelText('تصویر آگهی (اختیاری)'), pngFile())
    await user.click(await screen.findByRole('button', { name: 'حذف تصویر' }))

    expect(screen.queryByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('تصویر آگهی (اختیاری)')).toBeEnabled()
    await submit(user)
    expect(listings.createClassifiedAd).toHaveBeenCalledWith(
      expect.objectContaining({ imageUrl: null, imageWidth: null, imageHeight: null, priceAmount: null }),
    )
  })

  it('blocks submission when the uploaded image comes back without dimensions', async () => {
    listings.uploadClassifiedImage.mockResolvedValue({ url: 'https://cdn.test/a.webp', width: 0, height: 0 })
    const user = userEvent.setup()
    renderPage()
    await switchToClassified(user)
    await fillClassified(user)
    await user.upload(screen.getByLabelText('تصویر آگهی (اختیاری)'), pngFile())
    await screen.findByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })
    await submit(user)
    expect(listings.createClassifiedAd).not.toHaveBeenCalled()
  })

  it('rejects unsupported image types client-side without uploading', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderPage()
    await switchToClassified(user)
    const input = screen.getByLabelText('تصویر آگهی (اختیاری)')
    await user.upload(input, pngFile(1000, 'image/gif'))
    expect(screen.getByText('فرمت تصویر باید JPEG، PNG یا WebP باشد.')).toHaveAttribute(
      'id',
      'classifiedImage-error',
    )
    expect(listings.uploadClassifiedImage).not.toHaveBeenCalled()
  })

  it('rejects images over 2MB, then clears the error when a valid upload follows', async () => {
    listings.uploadClassifiedImage.mockResolvedValue({ url: 'https://cdn.test/b.png', width: 2, height: 2 })
    const user = userEvent.setup()
    renderPage()
    await switchToClassified(user)
    const input = screen.getByLabelText('تصویر آگهی (اختیاری)')
    await user.upload(input, pngFile(2 * 1024 * 1024 + 1))
    expect(screen.getByText('حجم تصویر نباید بیشتر از ۲ مگابایت باشد.')).toBeInTheDocument()
    expect(listings.uploadClassifiedImage).not.toHaveBeenCalled()

    await user.upload(input, pngFile(2 * 1024 * 1024))
    await screen.findByRole('img', { name: 'پیش‌نمایش تصویر آگهی' })
    expect(screen.queryByText('حجم تصویر نباید بیشتر از ۲ مگابایت باشد.')).not.toBeInTheDocument()
  })

  it('ignores a change event with no file selected (picker cancelled)', async () => {
    const user = userEvent.setup()
    renderPage()
    await switchToClassified(user)
    fireEvent.change(screen.getByLabelText('تصویر آگهی (اختیاری)'), { target: { files: [] } })
    expect(listings.uploadClassifiedImage).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('disables picker and submit while uploading, and shows an alert when upload fails', async () => {
    let reject!: (e: unknown) => void
    listings.uploadClassifiedImage.mockReturnValue(new Promise((_, r) => (reject = r)))
    const user = userEvent.setup()
    renderPage()
    await switchToClassified(user)
    const input = screen.getByLabelText('تصویر آگهی (اختیاری)')
    await user.upload(input, pngFile())
    expect(input).toBeDisabled()
    expect(screen.getByRole('button', { name: 'ثبت آگهی' })).toBeDisabled()

    reject(new Error('boom'))
    expect(await screen.findByRole('alert')).toHaveTextContent('آپلود تصویر انجام نشد؛ لطفاً دوباره تلاش کنید.')
    await waitFor(() => expect(input).toBeEnabled())
    expect(screen.getByRole('button', { name: 'ثبت آگهی' })).toBeEnabled()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('validates classified price rules', async () => {
    const user = userEvent.setup()
    renderPage()
    await switchToClassified(user)
    await fillClassified(user)
    expect(screen.getByLabelText('مبلغ (کرون)')).toBeDisabled()

    await user.selectOptions(screen.getByLabelText(/نوع قیمت/), 'fixed')
    expect(screen.getByLabelText('مبلغ (کرون)')).toBeEnabled()
    await user.type(screen.getByLabelText('مبلغ (کرون)'), '100')
    await user.selectOptions(screen.getByLabelText(/نوع قیمت/), 'free')
    expect(screen.getByLabelText('مبلغ (کرون)')).toBeDisabled()
    expect(screen.getByLabelText('مبلغ (کرون)')).toHaveValue('')

    await user.selectOptions(screen.getByLabelText(/نوع قیمت/), 'fixed')
    await submit(user)
    expect(screen.getByText('برای قیمت ثابت یا ماهانه، مبلغ را وارد کنید')).toBeInTheDocument()
    expect(listings.createClassifiedAd).not.toHaveBeenCalled()
  })
})
