import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BookmarkButton from '@/components/BookmarkButton/BookmarkButton'
import BusinessSubmitForm from '@/components/BusinessSubmitForm/BusinessSubmitForm'
import BookmarksSection from '@/pages/AccountPage/BookmarksSection'
import * as authHook from '@/hooks/useAuth'
import * as businessesHook from '@/hooks/useBusinesses'
import * as bookmarksService from '@/services/bookmarksService'
import * as businessesService from '@/services/businessesService'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Phase 5: Bookmarks و ثبت کسب‌وکار توسط کاربر', () => {
  it('BookmarkButton برای کاربر واردشده آیتم را ذخیره و سپس حذف می‌کند', async () => {
    vi.spyOn(authHook, 'useAuth').mockReturnValue({
      user: { id: '1', email: 'u@example.se', displayName: 'کاربر', role: 'member' },
      isLoading: false,
      isError: false,
    } as ReturnType<typeof authHook.useAuth>)
    vi.spyOn(bookmarksService, 'fetchBookmarks').mockResolvedValue({ items: [] })
    const addSpy = vi.spyOn(bookmarksService, 'addBookmark').mockResolvedValue({
      id: '10',
      targetType: 'news',
      targetId: '55',
      createdAt: '2026-12-28T00:00:00Z',
    })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <BookmarkButton targetType="news" targetId="55" />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'ذخیره برای بعد' }))
    await waitFor(() => expect(addSpy).toHaveBeenCalledWith({ targetType: 'news', targetId: '55' }))
  })

  it('BookmarksSection فهرست موارد ذخیره‌شده را نمایش می‌دهد و حذف می‌کند', async () => {
    vi.spyOn(bookmarksService, 'fetchBookmarks').mockResolvedValue({
      items: [
        {
          id: '10',
          targetType: 'business',
          targetId: '7',
          slug: 'cafe-persia',
          title: 'کافه پرشیا',
          categorySlug: 'restaurant',
          url: '/businesses/cafe-persia',
          createdAt: '2026-12-28T00:00:00Z',
        },
      ],
    })
    const delSpy = vi.spyOn(bookmarksService, 'removeBookmark').mockResolvedValue({ ok: true, removed: true })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <BookmarksSection />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('link', { name: 'کافه پرشیا' })).toHaveAttribute('href', '/businesses/cafe-persia')
    fireEvent.click(screen.getByRole('button', { name: 'حذف' }))
    await waitFor(() => expect(delSpy).toHaveBeenCalledWith('business', '7'))
  })

  it('BusinessSubmitForm کسب‌وکار جدید با فیلدهای تکمیلی ارسال می‌کند', async () => {
    vi.spyOn(authHook, 'useAuth').mockReturnValue({
      user: { id: '1', email: 'owner@example.se', displayName: 'صاحب کسب‌وکار', role: 'member' },
      isLoading: false,
      isError: false,
    } as ReturnType<typeof authHook.useAuth>)
    vi.spyOn(businessesHook, 'useBusinessCategories').mockReturnValue({
      data: {
        categories: [{ slug: 'restaurant', label: 'رستوران' }],
        locations: [{ slug: 'stockholm', label: 'استکهلم' }],
      },
    } as ReturnType<typeof businessesHook.useBusinessCategories>)
    const submitSpy = vi.spyOn(businessesService, 'submitBusiness').mockResolvedValue({
      id: '99',
      slug: 'biz-test',
      name: 'رستوران تهران',
      status: 'pending_review',
      createdAt: '2026-12-28T00:00:00Z',
      message: 'درخواست معرفی کسب‌وکار شما ثبت شد.',
    })

    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <BusinessSubmitForm />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'ثبت کسب‌وکار شما' }))
    fireEvent.change(screen.getByLabelText(/نام کسب‌وکار/), { target: { value: 'رستوران تهران' } })
    fireEvent.change(screen.getByLabelText(/توضیحات کسب‌وکار/), {
      target: { value: 'توضیحات کامل رستوران ایرانی در مرکز شهر استکهلم.' },
    })
    fireEvent.change(screen.getByLabelText(/آدرس/), { target: { value: 'Drottninggatan 10' } })
    fireEvent.change(screen.getByLabelText(/ساعات کاری/), { target: { value: '۱۱ تا ۲۲' } })
    fireEvent.click(screen.getByRole('button', { name: 'ارسال برای بررسی و انتشار' }))

    await waitFor(() => expect(submitSpy).toHaveBeenCalledTimes(1))
    expect(submitSpy.mock.calls[0][0]).toMatchObject({
      name: 'رستوران تهران',
      categorySlug: 'restaurant',
      address: 'Drottninggatan 10',
      openingHours: '۱۱ تا ۲۲',
    })
    expect(await screen.findByText('درخواست معرفی کسب‌وکار شما ثبت شد.')).toBeInTheDocument()
  })
})
