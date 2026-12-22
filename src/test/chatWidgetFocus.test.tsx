import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import ChatWidget from '@/components/ChatWidget/ChatWidget'
import { CHAT_COPY } from '@/components/ChatWidget/chatCopy'

describe('ChatWidget: فوکوس', () => {
  it('بعد از Escape فوکوس به دکمهٔ شناور برمی‌گردد', async () => {
    render(
      <MemoryRouter>
        <ChatWidget />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: CHAT_COPY.fa.open }))
    const input = await screen.findByRole('textbox', {}, { timeout: 3000 })

    fireEvent.keyDown(input, { key: 'Escape' })

    await waitFor(() =>
      expect(screen.getByRole('button', { name: CHAT_COPY.fa.open })).toHaveFocus(),
    )
  })
})
