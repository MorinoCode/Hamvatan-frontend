import { apiClient } from '@/services/apiClient'

// چت سایت کاملاً محلی است؛ این سرویس فقط با همان API بک‌اند حرف می‌زند و
// هیچ کلید یا سرویس بیرونی در کلاینت وجود ندارد.

export type ChatLanguage = 'fa' | 'sv' | 'en'

export interface ChatLink {
  to: string
  label: string
}

export interface ChatSuggestion {
  label: string
  message: string
}

export interface ChatReply {
  reply: string
  language: ChatLanguage
  intent: string
  refused: boolean
  links: ChatLink[]
  suggestions: ChatSuggestion[]
}

export async function sendChatMessage(message: string): Promise<ChatReply> {
  return apiClient.post<ChatReply>('/chat', { message })
}
