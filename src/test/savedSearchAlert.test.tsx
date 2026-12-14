import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SavedSearchAlert from '@/components/SavedSearchAlert/SavedSearchAlert'
import { subscribeSavedAlert } from '@/services/alertsService'

vi.mock('@/services/alertsService', () => ({
  subscribeSavedAlert: vi.fn(),
}))

// این فایل رفتار فرم را می‌سنجد؛ قابلیت هشدار ایمیل تا فعال شدن سرویس ایمیل در
// سایت پنهان است (config/features)، پس اینجا روشن می‌شود.
vi.mock('@/config/features', () => ({ EMAIL_ALERTS_ENABLED: true }))

const mockedSubscribe = vi.mocked(subscribeSavedAlert)

describe('هشدار جست‌وجوی ذخیره‌شده', () => {
  beforeEach(() => {
    mockedSubscribe.mockReset()
    mockedSubscribe.mockResolvedValue({ created: true, message: 'ok' })
  })

  it('بدون دسته یا عبارت، دکمه را غیرفعال می‌کند و ایمیل نمی‌فرستد', () => {
    render(<SavedSearchAlert kind="job" category="" query="" />)

    const button = screen.getByRole('button', { name: 'فعال کردن هشدار' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(screen.getByText(/اول یک دسته یا عبارت جست‌وجو/)).toBeInTheDocument()
    expect(mockedSubscribe).not.toHaveBeenCalled()
  })

  it('همان فیلترهای فعال فهرست را با ایمیل ثبت می‌کند', async () => {
    render(<SavedSearchAlert kind="job" category="it" query="راننده" />)

    fireEvent.change(screen.getByLabelText('ایمیل شما'), {
      target: { value: 'user@example.test' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'فعال کردن هشدار' }))

    await waitFor(() => {
      expect(mockedSubscribe).toHaveBeenCalledWith({
        email: 'user@example.test',
        kind: 'job',
        categorySlug: 'it',
        q: 'راننده',
      })
    })
    await screen.findByText(/هشدار ثبت شد/)
  })

  it('خطای سرور را نشان می‌دهد و فرم را برای تلاش دوباره نگه می‌دارد', async () => {
    mockedSubscribe.mockRejectedValueOnce(new Error('boom'))
    render(<SavedSearchAlert kind="classified" category="housing" query="" />)

    fireEvent.change(screen.getByLabelText('ایمیل شما'), {
      target: { value: 'user@example.test' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'فعال کردن هشدار' }))

    await screen.findByRole('alert')
    expect(screen.getByRole('button', { name: 'فعال کردن هشدار' })).toBeInTheDocument()
  })
})
