import type { ListingKind, ListingStatus, ListingStatusContent } from '@/types'

export const STATUS_LABELS: Record<ListingStatus, string> = {
  draft: 'پیش‌نویس',
  pending_review: 'در انتظار بررسی',
  active: 'منتشرشده',
  paused: 'متوقف‌شده',
  expired: 'منقضی‌شده',
  rejected: 'ردشده',
}

export const KIND_LABELS: Record<ListingKind, string> = {
  classified: 'آگهی متفرقه',
  job: 'آگهی کاری',
}

export function isKind(value: string): value is ListingKind {
  return value === 'classified' || value === 'job'
}

export interface Draft {
  title: string
  description: string
  categorySlug: string
  citySlug: string
  employmentType: string
  companyName: string
  applyUrl: string
  salaryMin: string
  salaryMax: string
  priceType: string
  priceAmount: string
  contactName: string
  contactEmail: string
  contactPhone: string
  imageUrl: string | null
  imageWidth: number | null
  imageHeight: number | null
  imageDirty: boolean
}

export const EMPTY_DRAFT: Draft = {
  title: '',
  description: '',
  categorySlug: '',
  citySlug: '',
  employmentType: 'full-time',
  companyName: '',
  applyUrl: '',
  salaryMin: '',
  salaryMax: '',
  priceType: 'negotiable',
  priceAmount: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  imageUrl: null,
  imageWidth: null,
  imageHeight: null,
  imageDirty: false,
}

export function draftFrom(content: ListingStatusContent): Draft {
  const text = (value: number | null | undefined) =>
    value === null || value === undefined ? '' : String(value)

  return {
    ...EMPTY_DRAFT,
    title: content.title,
    description: content.description,
    categorySlug: content.categorySlug,
    citySlug: content.citySlug ?? '',
    employmentType: content.employmentType ?? 'full-time',
    companyName: content.companyName ?? '',
    applyUrl: content.applyUrl ?? '',
    salaryMin: text(content.salaryMin),
    salaryMax: text(content.salaryMax),
    priceType: content.priceType ?? 'negotiable',
    priceAmount: text(content.priceAmount),
    contactName: content.contactName ?? '',
    contactEmail: content.contactEmail ?? '',
    contactPhone: content.contactPhone ?? '',
    imageUrl: content.imageUrl ?? null,
    imageWidth: null,
    imageHeight: null,
    imageDirty: false,
  }
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString('fa-IR')
}

export function readStoredListingToken(kind: string): string {
  try {
    return sessionStorage.getItem(`listing_token_${kind}`) ?? ''
  } catch {
    return ''
  }
}

export function writeStoredListingToken(kind: string, token: string): void {
  try {
    sessionStorage.setItem(`listing_token_${kind}`, token)
  } catch {}
}
