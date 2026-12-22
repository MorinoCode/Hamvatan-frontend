import { apiClient } from '@/services/apiClient'

export type PushChannel = 'news' | 'job' | 'classified'
export type PushPlatform = 'web' | 'android' | 'ios'

export interface PushPreferenceItem {
  channel: PushChannel
  categorySlug?: string | null
  citySlug?: string | null
  q?: string | null
  isEnabled?: boolean
}

export interface PushConfig {
  enabled: boolean
  webEnabled: boolean
  mobileEnabled: boolean
  vapidPublicKey: string | null
}

export interface WebPushSubscriptionJson {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

export interface PushSubscribePayload {
  platform: PushPlatform
  deviceToken?: string
  webSubscription?: WebPushSubscriptionJson
  manageSecret?: string
  preferences: PushPreferenceItem[]
}

export interface PushSubscribeResponse {
  subscriptionId: string
  manageSecret: string
  preferences: PushPreferenceItem[]
}

export function fetchPushConfig(): Promise<PushConfig> {
  return apiClient.get<PushConfig>('/push/config')
}

export function subscribePush(payload: PushSubscribePayload): Promise<PushSubscribeResponse> {
  return apiClient.post<PushSubscribeResponse>('/push/subscribe', payload)
}

export function updatePushPreferences(payload: {
  subscriptionId: string
  manageSecret: string
  preferences: PushPreferenceItem[]
}): Promise<{ subscriptionId: string; preferences: PushPreferenceItem[] }> {
  return apiClient.patch('/push/preferences', payload)
}

export function unsubscribePush(payload: {
  subscriptionId?: string
  manageSecret?: string
  platform?: PushPlatform
  deviceToken?: string
}): Promise<{ deactivated: boolean }> {
  return apiClient.post('/push/unsubscribe', payload)
}
