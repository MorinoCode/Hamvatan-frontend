import { create } from 'zustand'

interface UiState {
  isMobileMenuOpen: boolean
  openMobileMenu: () => void
  closeMobileMenu: () => void
  toggleMobileMenu: () => void
}

// وضعیت‌های صرفاً رابط کاربری (مثل منوی موبایل) اینجا نگه داشته می‌شوند.
// داده‌های سرور جایشان React Query است، نه استور سراسری.
export const useUiStore = create<UiState>((set) => ({
  isMobileMenuOpen: false,
  openMobileMenu: () => set({ isMobileMenuOpen: true }),
  closeMobileMenu: () => set({ isMobileMenuOpen: false }),
  toggleMobileMenu: () => set((state) => ({ isMobileMenuOpen: !state.isMobileMenuOpen })),
}))
