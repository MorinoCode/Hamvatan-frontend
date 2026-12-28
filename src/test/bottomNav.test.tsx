import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import BottomNav from '@/components/BottomNav/BottomNav'
import ChatWidget from '@/components/ChatWidget/ChatWidget'
import Header from '@/components/Header/Header'
import { CHAT_COPY } from '@/components/ChatWidget/chatCopy'

describe('BottomNav', () => {
  it('هر ۵ مسیر اصلی را با آیکون، برچسب تک‌کلمه‌ای و aria-label دقیق نشان می‌دهد', () => {
    render(
      <MemoryRouter initialEntries={['/news']}>
        <BottomNav />
      </MemoryRouter>,
    )

    const nav = screen.getByRole('navigation', { name: 'ناوبری سریع موبایل' })
    const links = [...nav.querySelectorAll('a')]
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/news',
      '/jobs',
      '/classifieds',
      '/businesses',
    ])
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'خانه',
      'خبر',
      'کاریابی',
      'آگهی',
      'معرفی',
    ])
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
      'خانه',
      'اخبار سوئد',
      'کاریابی',
      'آگهی‌های متفرقه',
      'کسب‌وکارها',
    ])
    expect(links[1]).toHaveClass('bottom-nav__link--active')
  })
})

describe('دکمهٔ دستیار هوش مصنوعی در هدر موبایل', () => {
  it('با کلیک روی آیکون دستیار در هدر، پنل چت باز می‌شود', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Header />
        <ChatWidget />
      </MemoryRouter>,
    )

    const headerChatBtn = document.querySelector<HTMLButtonElement>('.header__chat-btn')
    expect(headerChatBtn).toBeInTheDocument()
    expect(headerChatBtn?.getAttribute('aria-label')).toBe(CHAT_COPY.fa.open)

    fireEvent.click(headerChatBtn!)
    const panel = await screen.findByRole('dialog', {}, { timeout: 3000 })
    expect(panel.id).toBe('site-chat-panel')
    expect(panel.hasAttribute('hidden')).toBe(false)
  })
})
