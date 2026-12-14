import { useQuery } from '@tanstack/react-query'
import type { AdPlacement } from '@/constants/adPlacements'
import { fetchAdsBoard } from '@/services/adsService'

export const adKeys = {
  all: ['ads'] as const,
  // یک کلید برای هر جایگاه تا React Query بتواند داده‌ها را به‌صورت جداگانه کش کند.
  board: (placements?: AdPlacement | AdPlacement[]) => {
    if (!placements) return ['ads', 'board'] as const
    const list = Array.isArray(placements) ? [...placements].sort() : [placements]
    return ['ads', 'board', ...list] as const
  },
}

export function useAds(placement: AdPlacement, { limit }: { limit?: number } = {}) {
  const query = useQuery({
    queryKey: adKeys.board(placement),
    queryFn: ({ signal }) => fetchAdsBoard({ placements: placement, signal }),
    enabled: Boolean(placement),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  })

  const ads = query.data?.[placement] ?? []
  return { ...query, data: limit ? ads.slice(0, limit) : ads }
}
