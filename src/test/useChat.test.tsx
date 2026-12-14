import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/chatService', () => ({ sendChatMessage: vi.fn() }))

import { sendChatMessage, type ChatReply } from '@/services/chatService'
import { useChat } from '@/hooks/useChat'

const greeting = 'سلام'
const initialSuggestions = [{ label: 'اخبار', message: 'خبر تازه' }]

const reply = (overrides: Partial<ChatReply> = {}): ChatReply => ({
  reply: 'پاسخ',
  language: 'sv',
  intent: 'news',
  refused: false,
  links: [
    { to: '/news', label: 'اخبار' },
    { to: '//evil.example', label: 'بد' },
    { to: 'https://evil.example', label: 'بدتر' },
  ],
  suggestions: [{ label: 'بیشتر', message: 'بیشتر' }],
  ...overrides,
})

beforeEach(() => vi.clearAllMocks())

describe('useChat', () => {
  it('با پیام خوش‌آمد شروع می‌کند', () => {
    const { result } = renderHook(() => useChat({ greeting, initialSuggestions }))
    expect(result.current.messages).toHaveLength(1)
    expect(result.current.messages[0]).toMatchObject({ role: 'assistant', text: greeting, links: [] })
    expect(result.current.language).toBe('fa')
    expect(result.current.suggestions).toEqual(initialSuggestions)
  })

  it('پیام کاربر را می‌فرستد و پاسخ امن را اضافه می‌کند', async () => {
    vi.mocked(sendChatMessage).mockResolvedValue(reply())
    const { result } = renderHook(() => useChat({ greeting, initialSuggestions }))
    await act(() => result.current.send('  خبر تازه  '))
    expect(sendChatMessage).toHaveBeenCalledWith('خبر تازه')
    expect(result.current.messages).toHaveLength(3)
    expect(result.current.messages[1]).toMatchObject({ role: 'user', text: 'خبر تازه' })
    expect(result.current.messages[2].links).toEqual([{ to: '/news', label: 'اخبار' }])
    expect(result.current.language).toBe('sv')
    expect(result.current.pending).toBe(false)
    expect(result.current.failed).toBe(false)
  })

  it('پیام خالی یا فقط فاصله را نادیده می‌گیرد', async () => {
    const { result } = renderHook(() => useChat({ greeting, initialSuggestions }))
    await act(() => result.current.send('   '))
    expect(sendChatMessage).not.toHaveBeenCalled()
    expect(result.current.messages).toHaveLength(1)
  })

  it('پیام را در ۵۰۰ نویسه می‌بُرد', async () => {
    vi.mocked(sendChatMessage).mockResolvedValue(reply())
    const { result } = renderHook(() => useChat({ greeting, initialSuggestions }))
    await act(() => result.current.send('x'.repeat(600)))
    expect(sendChatMessage).toHaveBeenCalledWith('x'.repeat(500))
  })

  it('در خطا failed را روشن می‌کند', async () => {
    vi.mocked(sendChatMessage).mockRejectedValue(new Error('boom'))
    const { result } = renderHook(() => useChat({ greeting, initialSuggestions }))
    await act(() => result.current.send('سلام'))
    expect(result.current.failed).toBe(true)
    expect(result.current.pending).toBe(false)
  })

  it('پیشنهادهای نامعتبر و links غیرآرایه را امن می‌کند', async () => {
    vi.mocked(sendChatMessage).mockResolvedValue(
      reply({ links: 'nope' as never, suggestions: 'nope' as never }),
    )
    const { result } = renderHook(() => useChat({ greeting, initialSuggestions }))
    await act(() => result.current.send('سلام'))
    expect(result.current.messages[2].links).toEqual([])
    expect(result.current.suggestions).toEqual([])
  })
})
