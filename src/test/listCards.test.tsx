import { render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import JobCard from '@/components/JobCard/JobCard'
import { createQueryClient } from '@/lib/queryClient'
import type { Classified, Job } from '@/types'

// کارت‌های فهرست باید از summary بخوانند (نه متن کامل) و برای پاسخ‌های قدیمی
// کش‌شده که summary ندارند به description برگردند.

const job: Job = {
  id: 'job-1',
  slug: 'frontend-utvecklare',
  title: 'برنامه‌نویس فرانت‌اند',
  company: 'شرکت آزمون',
  category: 'it',
  type: 'full-time',
  publishedAt: '2026-01-01T00:00:00.000Z',
}

const classified: Classified = {
  id: 'classified-1',
  slug: 'cykel-till-salu',
  title: 'دوچرخه برای فروش',
  category: 'market',
  publishedAt: '2026-01-01T00:00:00.000Z',
}

// کارت‌ها هوک پیش‌واکشی جزئیات دارند، پس مثل بقیهٔ تست‌های کارت به provider نیاز دارند.
function renderCard(ui: React.ReactNode) {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={createQueryClient()}>{ui}</QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('کارت‌های فهرست آگهی', () => {
  it('JobCard خلاصه را نشان می‌دهد، نه متن کامل را', () => {
    renderCard(
      <JobCard job={{ ...job, summary: 'خلاصهٔ کوتاه شغل', description: 'متن کامل و بلند شغل' }} />,
    )

    expect(screen.getByText('خلاصهٔ کوتاه شغل')).toBeInTheDocument()
    expect(screen.queryByText('متن کامل و بلند شغل')).not.toBeInTheDocument()
  })

  it('JobCard برای پاسخ قدیمی بدون summary به description برمی‌گردد', () => {
    renderCard(<JobCard job={{ ...job, description: 'متن کامل قدیمی' }} />)

    expect(screen.getByText('متن کامل قدیمی')).toBeInTheDocument()
  })

  it('ClassifiedCard خلاصه را نشان می‌دهد، نه متن کامل را', () => {
    renderCard(
      <ClassifiedCard
        item={{ ...classified, summary: 'خلاصهٔ کوتاه آگهی', description: 'متن کامل و بلند آگهی' }}
      />,
    )

    expect(screen.getByText('خلاصهٔ کوتاه آگهی')).toBeInTheDocument()
    expect(screen.queryByText('متن کامل و بلند آگهی')).not.toBeInTheDocument()
  })

  it('ClassifiedCard برای پاسخ قدیمی بدون summary به description برمی‌گردد', () => {
    renderCard(<ClassifiedCard item={{ ...classified, description: 'متن کامل قدیمی آگهی' }} />)

    expect(screen.getByText('متن کامل قدیمی آگهی')).toBeInTheDocument()
  })
})
