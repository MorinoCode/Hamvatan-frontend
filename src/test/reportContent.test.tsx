import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ReportContent from '@/components/ReportContent/ReportContent'
import { submitContentReport } from '@/services/reportsService'
import { ApiError } from '@/services/apiClient'

vi.mock('@/services/reportsService', () => ({
  submitContentReport: vi.fn(),
}))

const mockedSubmit = vi.mocked(submitContentReport)

beforeEach(() => {
  mockedSubmit.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('فرم گزارش تخلف', () => {
  it('برای دلیل «سایر» توضیح می‌خواهد و بدون ارسال متوقف می‌شود', async () => {
    render(<ReportContent targetType="news" targetId="42" targetTitle="خبر آزمون" />)

    fireEvent.click(screen.getByRole('button', { name: 'گزارش این محتوا' }))
    fireEvent.change(screen.getByLabelText('دلیل گزارش'), { target: { value: 'other' } })
    fireEvent.click(screen.getByRole('button', { name: 'ارسال گزارش' }))

    expect(await screen.findByText('برای «سایر»، توضیح کوتاهی بنویسید')).toBeInTheDocument()
    expect(mockedSubmit).not.toHaveBeenCalled()
  })

  it('گزارش را با شناسهٔ محتوا می‌فرستد و پیام تأیید را نشان می‌دهد', async () => {
    mockedSubmit.mockResolvedValue({
      ok: true,
      message: 'گزارش شما ثبت شد و در صف بررسی قرار گرفت.',
    })

    render(<ReportContent targetType="classified" targetId="77" targetTitle="آگهی آزمون" />)

    fireEvent.click(screen.getByRole('button', { name: 'گزارش این محتوا' }))
    fireEvent.change(screen.getByLabelText('دلیل گزارش'), { target: { value: 'copyright' } })
    fireEvent.change(screen.getByLabelText(/توضیح/), {
      target: { value: 'متن از منبع سوئدی بدون اجازه ترجمه شده است.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'ارسال گزارش' }))

    await waitFor(() => expect(mockedSubmit).toHaveBeenCalledTimes(1))
    expect(mockedSubmit.mock.calls[0][0]).toMatchObject({
      targetType: 'classified',
      targetId: '77',
      reason: 'copyright',
      details: 'متن از منبع سوئدی بدون اجازه ترجمه شده است.',
    })
    expect(await screen.findByText('گزارش شما ثبت شد و در صف بررسی قرار گرفت.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'گزارش این محتوا' })).not.toBeInTheDocument()
  })

  it('خطای ۴۲۲ سرور را کنار همان فیلد نشان می‌دهد', async () => {
    mockedSubmit.mockRejectedValue(
      new ApiError('اطلاعات ارسالی معتبر نیست', {
        status: 422,
        fields: { reporterEmail: 'ایمیل معتبر نیست' },
      }),
    )

    render(<ReportContent targetType="job" targetId="9" targetTitle="آگهی کاری آزمون" />)

    fireEvent.click(screen.getByRole('button', { name: 'گزارش این محتوا' }))
    fireEvent.change(screen.getByLabelText(/ایمیل برای پیگیری/), {
      target: { value: 'ok@example.se' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'ارسال گزارش' }))

    expect(await screen.findByText('ایمیل معتبر نیست')).toBeInTheDocument()
    expect(screen.getByLabelText(/ایمیل برای پیگیری/)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('اطلاعات ارسالی معتبر نیست')).toBeInTheDocument()
  })
})
