import { create } from 'zustand'

export type PushModalChannel = 'news' | 'job' | 'classified'

interface PushModalState {
  open: boolean
  defaultChannel?: PushModalChannel
  defaultCategory?: string
}

interface UiState {
  isMobileMenuOpen: boolean
  openMobileMenu: () => void
  closeMobileMenu: () => void
  toggleMobileMenu: () => void
  isChatOpen: boolean
  openChat: () => void
  closeChat: () => void
  toggleChat: () => void
  pushModal: PushModalState
  openPushModal: (options?: { channel?: PushModalChannel; category?: string }) => void
  closePushModal: () => void
}

// وضعیت‌های صرفاً رابط کاربری (مثل منوی موبایل، چت دستیار و مودال تنظیمات پوش).
// داده‌های سرور جایشان React Query است، نه استور سراسری.
export const useUiStore = create<UiState>((set) => ({
  isMobileMenuOpen: false,
  openMobileMenu: () => set({ isMobileMenuOpen: true }),
  closeMobileMenu: () => set({ isMobileMenuOpen: false }),
  toggleMobileMenu: () => set((state) => ({ isMobileMenuOpen: !state.isMobileMenuOpen })),
  isChatOpen: false,
  openChat: () => set({ isChatOpen: true }),
  closeChat: () => set({ isChatOpen: false }),
  toggleChat: () => set((state) => ({ isChatOpen: !state.isChatOpen })),
  pushModal: { open: false },
  openPushModal: (options) =>
    set({
      pushModal: {
        open: true,
        defaultChannel: options?.channel,
        defaultCategory: options?.category,
      },
    }),
  closePushModal: () => set({ pushModal: { open: false } }),
}))
