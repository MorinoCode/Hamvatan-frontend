import { MemoryRouter } from 'react-router-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ChatWidget from '@/components/ChatWidget/ChatWidget'

// دکمهٔ شناور باید سبک و همیشه‌حاضر بماند، ولی پنل/منطق چت فقط بعد از اولین
// باز شدن بارگذاری شود. این تست قفل می‌کند که پنل پیش از کلیک در DOM نیست و
// بعد از باز شدن، با بستن دوباره از بین نمی‌رود (وضعیت گفتگو حفظ می‌شود).
const launcher = () => screen.getByRole('button', { name: 'گفتگو با دستیار هوش مصنوعی' })

function ui() {
  return render(
    <MemoryRouter>
      <ChatWidget />
    </MemoryRouter>,
  )
}

describe('تقسیم چانک دستیار چت', () => {
  it('پنل تا اولین کلیک رندر نمی‌شود', () => {
    ui()

    expect(launcher()).toBeInTheDocument()
    expect(document.getElementById('site-chat-panel')).not.toBeInTheDocument()
  })

  it('با کلیک دکمه، پنل تنبل لود و باز می‌شود و فوکوس روی ورودی می‌رود', async () => {
    ui()
    fireEvent.click(launcher())

    const panel = await screen.findByRole('dialog', {}, { timeout: 3000 })
    expect(panel.id).toBe('site-chat-panel')
    expect(panel.hasAttribute('hidden')).toBe(false)
    // فوکوس در افکت بعد از mount پنل تنبل گذاشته می‌شود؛ یک tick بعد از
    // resolve شدن `findByRole` ممکن است هنوز اعمال نشده باشد.
    await waitFor(() => expect(document.querySelector('.chat__input')).toHaveFocus())
  })

  it('بستن، پنل را مخفی می‌کند ولی پیام‌ها/پیش‌نویس را دور نمی‌ریزد', async () => {
    ui()
    fireEvent.click(launcher())
    const panel = await screen.findByRole('dialog', {}, { timeout: 3000 })
    const input = document.querySelector('.chat__input') as HTMLTextAreaElement

    fireEvent.change(input, { target: { value: 'سلام' } })
    fireEvent.click(screen.getByRole('button', { name: 'بستن دستیار سایت' }))
    expect(panel.hasAttribute('hidden')).toBe(true)

    fireEvent.click(launcher())
    expect(panel.hasAttribute('hidden')).toBe(false)
    expect((document.querySelector('.chat__input') as HTMLTextAreaElement).value).toBe('سلام')
    expect(document.querySelectorAll('.chat__message')).toHaveLength(1)
  })
})
