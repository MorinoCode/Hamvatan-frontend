import type { ListingEmploymentType, ListingFormImage, ListingPriceType } from '@/lib/listingForm'
import type { OwnedListingItem } from '@/types'

export const MY_LISTINGS_QUERY_KEY = ['my-listings'] as const

export const STATUS_LABELS: Record<string, string> = {
  pending_review: 'در انتظار بررسی',
  active: 'منتشرشده',
  paused: 'متوقف',
  expired: 'منقضی‌شده',
  rejected: 'ردشده',
}

export const PRICE_TYPE_OPTIONS: { value: ListingPriceType; label: string }[] = [
  { value: 'fixed', label: 'قیمت مقطوع' },
  { value: 'negotiable', label: 'توافقی' },
  { value: 'free', label: 'رایگان' },
  { value: 'per_month', label: 'اجاره ماهانه' },
]

export interface EditDraft {
  title: string
  description: string
  categorySlug: string
  citySlug: string
  employmentType: ListingEmploymentType
  companyName: string
  applyUrl: string
  salaryMin: string
  salaryMax: string
  priceType: ListingPriceType
  priceAmount: string
  contactName: string
  contactEmail: string
  contactPhone: string
  imageUrl: string | null
  imageWidth: number | null
  imageHeight: number | null
  images: ListingFormImage[]
  imageDirty: boolean
}

export function draftFromItem(item: OwnedListingItem): EditDraft {
  const c = item.content
  const initialImages: ListingFormImage[] =
    c.images && c.images.length > 0
      ? c.images.map((img) => ({
          url: img.url,
          width: img.width ?? null,
          height: img.height ?? null,
        }))
      : c.imageUrl
        ? [{ url: c.imageUrl, width: null, height: null }]
        : []
  return {
    title: c.title,
    description: c.description,
    categorySlug: c.categorySlug,
    citySlug: c.citySlug ?? '',
    employmentType: (c.employmentType as ListingEmploymentType) || 'full-time',
    companyName: c.companyName ?? '',
    applyUrl: c.applyUrl ?? '',
    salaryMin: c.salaryMin !== null && c.salaryMin !== undefined ? String(c.salaryMin) : '',
    salaryMax: c.salaryMax !== null && c.salaryMax !== undefined ? String(c.salaryMax) : '',
    priceType: c.priceType || 'negotiable',
    priceAmount: c.priceAmount !== null && c.priceAmount !== undefined ? String(c.priceAmount) : '',
    contactName: c.contactName ?? '',
    contactEmail: c.contactEmail ?? '',
    contactPhone: c.contactPhone ?? '',
    imageUrl: initialImages[0]?.url ?? null,
    imageWidth: initialImages[0]?.width ?? null,
    imageHeight: initialImages[0]?.height ?? null,
    images: initialImages,
    imageDirty: false,
  }
}

export function listingKey(item: Pick<OwnedListingItem, 'kind' | 'id'>) {
  return `${item.kind}:${item.id}`
}
