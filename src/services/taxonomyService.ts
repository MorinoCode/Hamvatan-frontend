import { apiClient, type RequestOptions } from '@/services/apiClient'

/** Raw API response types (match backend) */
export interface RawTaxonomyCategory {
  slug: string
  name_fa: string
}

export interface RawTaxonomyLocation {
  slug: string
  name_fa: string
}

export interface RawTaxonomyResponse {
  categories: RawTaxonomyCategory[]
  locations: RawTaxonomyLocation[]
}

export interface RawTaxonomyAllResponse {
  classifieds: { categories: RawTaxonomyCategory[] }
  jobs: { categories: RawTaxonomyCategory[] }
  businesses: { categories: RawTaxonomyCategory[] }
  locations: RawTaxonomyLocation[]
}

/** Transformed types for frontend consumption */
export interface TaxonomyCategory {
  slug: string
  label: string
}

export interface TaxonomyLocation {
  slug: string
  label: string
}

export interface TaxonomyResponse {
  categories: TaxonomyCategory[]
  locations: TaxonomyLocation[]
}

export interface TaxonomyAllResponse {
  classifieds: { categories: TaxonomyCategory[] }
  jobs: { categories: TaxonomyCategory[] }
  businesses: { categories: TaxonomyCategory[] }
  locations: TaxonomyLocation[]
}

export type TaxonomyKind = 'classifieds' | 'jobs' | 'businesses'

/**
 * دریافت رده‌بندی‌های عمومی برای فیلتر/لندینگ/فیلدها.
 * Cache-Control: public, max-age=300, stale-while-revalidate=60 در سمت سرور.
 */
export function fetchTaxonomy(
  kind: TaxonomyKind,
  { signal }: RequestOptions = {}
): Promise<RawTaxonomyResponse> {
  return apiClient.get<RawTaxonomyResponse>(`/taxonomy/${kind}`, { signal })
}

/**
 * دریافت تمام رده‌بندی‌ها در یک درخواست (برای preload اولیه).
 */
export function fetchAllTaxonomy(
  { signal }: RequestOptions = {}
): Promise<RawTaxonomyAllResponse> {
  return apiClient.get<RawTaxonomyAllResponse>('/taxonomy', { signal })
}