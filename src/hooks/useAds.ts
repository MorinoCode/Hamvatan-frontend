import { useQuery } from '@tanstack/react-query'
import { useRef } from 'react'
import type { AdPlacement } from '@/constants/adPlacements'
import { fetchAdsBoard } from '@/services/adsService'

export const adKeys = {
  all: ['ads'] as const,
  // یک کلید برای هر جایگاه تا React Query بتواند داده‌ها را به‌صورت جداگانه کش کند.
  // اما در یک صفحه، همه AdSlotها باید داده‌های یک درخواست دسته‌ای (batch) را شریک باشند.
  // بنابراین از یک کلید مشترک برای تمام جایگاه‌های صفحه استفاده می‌کنیم و
  // fetchAdsBoard را با تمام جایگاه‌های صفحه صدا می‌زنیم.
  board: (placements: AdPlacement[]) => ['ads', 'board', ...placements.sort()] as const,
}

export function useAds(placement: AdPlacement, { limit }: { limit?: number } = {}) {
  // جمع‌آوری تمام جایگاه‌های صفحه برای درخواست دسته‌ای
  // در یک صفحه واقعی، این hook چندین بار صدا زده می‌شود (یک بار برای هر AdSlot)
  // React Query فقط یک درخواست می‌سازد چون کلید مشترک است.
  const placementsRef = useRef<Set<AdPlacement>>(new Set())
  placementsRef.current.add(placement)
  const allPlacements = Array.from(placementsRef.current)

  const query = useQuery({
    queryKey: adKeys.board(allPlacements),
    queryFn: ({ signal }) => fetchAdsBoard({ placements: allPlacements, signal }),
    enabled: allPlacements.length > 0,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  })

  const ads = query.data?.[placement] ?? []
  return { ...query, data: limit ? ads.slice(0, limit) : ads }
}
