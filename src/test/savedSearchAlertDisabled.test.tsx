import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import SavedSearchAlert from '@/components/SavedSearchAlert/SavedSearchAlert'

// سرویس ایمیل هنوز فعال نیست: کل کد هشدار سر جایش است ولی هیچ فرمی در UI
// نباید دیده شود. این فایل عمداً فلگ واقعی (config/features) را mock نمی‌کند.
vi.mock('@/services/alertsService', () => ({ subscribeSavedAlert: vi.fn() }))

describe('هشدار آگهی تازه تا فعال شدن سرویس ایمیل', () => {
  it('حتی با فیلتر فعال هیچ فرم/عنوانی رندر نمی‌کند', () => {
    const { container } = render(<SavedSearchAlert kind="job" category="it" query="راننده" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('بدون فیلتر هم چیزی رندر نمی‌کند', () => {
    const { container } = render(<SavedSearchAlert kind="classified" category="" query="" />)
    expect(container).toBeEmptyDOMElement()
  })
})
