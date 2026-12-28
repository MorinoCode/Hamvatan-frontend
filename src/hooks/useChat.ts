import { useCallback, useRef, useState } from 'react'
import { hasControlChar } from '@/lib/url'
import { ApiError } from '@/services/apiClient'
import {
  sendChatMessage,
  type ChatLanguage,
  type ChatLink,
  type ChatSuggestion,
} from '@/services/chatService'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  links: ChatLink[]
}

/** شناسه فقط برای key لیست است؛ هیچ داده‌ای از کاربر در آن نیست. */
function createMessageId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

const MAX_MESSAGE_LENGTH = 500

/**
 * لینک‌های پاسخ فقط مسیر داخلی سایت‌اند؛ همین قاعده یک بار دیگر در کلاینت.
 * `/\host` در مرورگرها مثل `//host` (آدرس خارجی) تفسیر می‌شود، پس بک‌اسلش هم رد می‌شود.
 */
function safeLinks(links: ChatLink[]): ChatLink[] {
  return (Array.isArray(links) ? links : []).filter(
    (link) =>
      typeof link.to === 'string' &&
      link.to.startsWith('/') &&
      !link.to.startsWith('//') &&
      !link.to.includes('\\') &&
      !hasControlChar(link.to),
  )
}

interface UseChatOptions {
  greeting: string
  initialSuggestions: ChatSuggestion[]
}

export function useChat({ greeting, initialSuggestions }: UseChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { id: createMessageId(), role: 'assistant', text: greeting, links: [] },
  ])
  const [language, setLanguage] = useState<ChatLanguage>('fa')
  const [suggestions, setSuggestions] = useState<ChatSuggestion[]>(initialSuggestions)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  // قفل هم‌زمان: دو رویداد پشت‌سرهم (Enter و کلیک) نباید دو پیام بفرستند؛
  // state تا رندر بعدی به‌روز نمی‌شود، پس تصمیم با ref گرفته می‌شود.
  const sendingRef = useRef(false)

  const send = useCallback(
    async (rawMessage: string): Promise<boolean> => {
      const text = rawMessage.trim().slice(0, MAX_MESSAGE_LENGTH)
      if (!text || sendingRef.current) return false

      sendingRef.current = true
      setFailed(false)
      setErrorMessage(null)
      setPending(true)
      setMessages((current) => [
        ...current,
        { id: createMessageId(), role: 'user', text, links: [] },
      ])

      try {
        const reply = await sendChatMessage(text)
        setLanguage(reply.language)
        setMessages((current) => [
          ...current,
          {
            id: createMessageId(),
            role: 'assistant',
            text: reply.reply,
            links: safeLinks(reply.links),
          },
        ])
        setSuggestions(Array.isArray(reply.suggestions) ? reply.suggestions : [])
        return true
      } catch (caught) {
        // متن خطای نرخ/اعتبارسنجی سرور نمایش داده می‌شود؛ خطای شبکه به متن زبان جاری برمی‌گردد.
        setFailed(true)
        if (
          caught instanceof ApiError &&
          (caught.status === 429 || caught.status === 422) &&
          caught.message
        ) {
          setErrorMessage(caught.message)
        }
        return false
      } finally {
        sendingRef.current = false
        setPending(false)
      }
    },
    [],
  )

  return { messages, language, suggestions, pending, failed, errorMessage, send }
}
