import { safeTargetUrl } from '@/lib/url'
import type { Business, Classified, Job, NewsItem } from '@/types'
import {
  COUNTRY,
  LANGUAGE,
  absoluteUrl,
  compact,
  isoDateTime,
  organizationRef,
  safeMediaUrl,
  type JsonLdNode,
  type PageTarget,
} from './core'

function absoluteSourceUrl(value: string, origin: string): string | undefined {
  const trimmed = value.trim()
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return absoluteUrl(origin, trimmed)
  }
  return safeTargetUrl(trimmed)
}

function sourceWorkNode(item: NewsItem, origin: string): Record<string, unknown> | undefined {
  if (!item.sourceUrl) return undefined
  const safeUrl = absoluteSourceUrl(item.sourceUrl, origin)
  if (!safeUrl) return undefined
  return compact({
    '@type': 'CreativeWork',
    url: safeUrl,
    name: item.source?.trim() || undefined,
  })
}

export function newsArticleNode(
  item: NewsItem,
  target: PageTarget,
  categoryLabel?: string,
  locale: 'fa' | 'sv' = 'fa',
): JsonLdNode {
  const canonical = absoluteUrl(target.origin, target.url)
  const sourceWork = sourceWorkNode(item, target.origin)
  const articleSection =
    locale === 'sv'
      ? item.categoryNameSv?.trim() || categoryLabel?.trim() || undefined
      : categoryLabel?.trim() || undefined
  const description = item.excerpt?.trim() || undefined
  const orgRef = organizationRef(target.origin)
  const node: JsonLdNode = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: item.title,
    description,
    image: safeMediaUrl(item.image, target.origin),
    datePublished: isoDateTime(item.publishedAt) ?? undefined,
    dateModified: isoDateTime(item.updatedAt) ?? undefined,
    inLanguage: locale === 'sv' ? 'sv-SE' : LANGUAGE,
    articleSection,
    isBasedOn: sourceWork,
    citation: sourceWork,
    url: canonical,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    isAccessibleForFree: true,
    author: orgRef,
    publisher: orgRef,
  }
  return compact(node)
}

const EMPLOYMENT_TYPES: Record<string, string> = {
  'full-time': 'FULL_TIME',
  full_time: 'FULL_TIME',
  'part-time': 'PART_TIME',
  part_time: 'PART_TIME',
  internship: 'INTERN',
  temporary: 'TEMPORARY',
}

function escapeHtmlText(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function formatJobDescriptionHtml(value?: string | null): string | undefined {
  const paragraphs = String(value ?? '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  if (!paragraphs.length) return undefined
  return paragraphs.map((paragraph) => `<p>${escapeHtmlText(paragraph)}</p>`).join('')
}

const SALARY_UNITS: Record<string, string> = {
  hour: 'HOUR',
  month: 'MONTH',
  year: 'YEAR',
}

function baseSalaryNode(job: Job): Record<string, unknown> | undefined {
  const unitText = job.salaryPeriod ? SALARY_UNITS[job.salaryPeriod] : undefined
  if (!unitText) return undefined

  const min = typeof job.salaryMin === 'number' ? job.salaryMin : null
  const max = typeof job.salaryMax === 'number' ? job.salaryMax : null
  if (min === null && max === null) return undefined

  const value: Record<string, unknown> = { '@type': 'QuantitativeValue', unitText }
  if (min !== null && max !== null) {
    value.minValue = min
    value.maxValue = max
  } else {
    value.value = min ?? max
  }

  return {
    '@type': 'MonetaryAmount',
    currency: job.salaryCurrency ?? 'SEK',
    value,
  }
}

export function jobPostingNode(job: Job, target: PageTarget, cityLabel?: string): JsonLdNode {
  const canonical = absoluteUrl(target.origin, target.url)
  const remote = job.type === 'remote' || job.isRemote === true
  const locality = cityLabel?.trim() || undefined
  const region = job.cityCounty?.trim() || undefined
  const logoUrl = safeMediaUrl(job.companyLogoUrl, target.origin)
  const companyWebsite = safeTargetUrl(job.companyWebsiteUrl)
  const jobLocation =
    locality || region || !remote
      ? {
          '@type': 'Place',
          address: compact({
            '@type': 'PostalAddress',
            addressLocality: locality,
            addressRegion: region,
            addressCountry: COUNTRY,
          }),
        }
      : undefined
  const node: JsonLdNode = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: formatJobDescriptionHtml(job.description ?? job.summary),
    identifier: {
      '@type': 'PropertyValue',
      name: 'Hamvatan.se job id',
      value: String(job.id),
    },
    datePosted: isoDateTime(job.publishedAt) ?? undefined,
    validThrough: isoDateTime(job.expiresAt) ?? undefined,
    employmentType: EMPLOYMENT_TYPES[job.type],
    hiringOrganization: compact({
      '@type': 'Organization',
      name: job.company,
      sameAs: companyWebsite,
      logo: logoUrl ? { '@type': 'ImageObject', url: logoUrl } : undefined,
    }),
    jobLocation,
    jobLocationType: remote ? 'TELECOMMUTE' : undefined,
    applicantLocationRequirements: remote ? { '@type': 'Country', name: 'Sweden' } : undefined,
    baseSalary: baseSalaryNode(job),
    inLanguage: LANGUAGE,
    url: canonical,
  }
  return compact(node)
}

const BUSINESS_SUBTYPES: Record<string, string> = {
  restaurant: 'Restaurant',
  beauty: 'BeautySalon',
  finance: 'AccountingService',
  accounting: 'AccountingService',
  health: 'MedicalClinic',
  shopping: 'Store',
  market: 'Store',
  retail: 'Store',
  education: 'EducationalOrganization',
}

export function localBusinessNode(business: Business, target: PageTarget): JsonLdNode {
  const canonical = absoluteUrl(target.origin, target.url)
  const mediaUrl = safeMediaUrl(business.logoUrl, target.origin)
  const safeWebsite = safeTargetUrl(business.websiteUrl)
  const businessType =
    (business.category && BUSINESS_SUBTYPES[business.category.toLowerCase()]) || 'LocalBusiness'
  const node: JsonLdNode = {
    '@context': 'https://schema.org',
    '@type': businessType,
    '@id': canonical,
    name: business.name,
    description: (business.description ?? []).join('\n\n') || business.tagline,
    url: canonical,
    image: mediaUrl,
    logo: mediaUrl,
    address: {
      '@type': 'PostalAddress',
      addressLocality: business.cityLabel?.trim() || undefined,
      addressRegion: business.cityCounty?.trim() || undefined,
      addressCountry: COUNTRY,
    },
    email: business.contactEmail,
    telephone: business.contactPhone,
    sameAs: safeWebsite ? [safeWebsite] : undefined,
  }
  return compact(node)
}

function classifiedOfferNode(
  item: Classified,
  canonical: string,
  areaServed?: Record<string, unknown>,
): Record<string, unknown> {
  const isFree = item.priceType === 'free'
  const hasNumericAmount =
    typeof item.priceAmount === 'number' && Number.isFinite(item.priceAmount) && item.priceAmount >= 0
  const hasRealPrice = isFree || hasNumericAmount
  const price = isFree ? 0 : hasNumericAmount ? item.priceAmount! : undefined
  const currency = hasRealPrice ? item.currency?.trim() || 'SEK' : undefined
  const isMonthly = item.priceType === 'per_month' && hasNumericAmount

  return compact({
    '@type': 'Offer',
    url: canonical,
    price,
    priceCurrency: currency,
    priceSpecification: isMonthly
      ? {
          '@type': 'UnitPriceSpecification',
          price: item.priceAmount,
          priceCurrency: currency,
          unitCode: 'MON',
        }
      : undefined,
    priceValidUntil: isoDateTime(item.expiresAt) ?? undefined,
    availability: item.category === 'market' ? 'https://schema.org/InStock' : undefined,
    areaServed,
  })
}

export function productOfferNode(
  item: Classified,
  target: PageTarget,
  cityLabel?: string,
): JsonLdNode {
  const canonical = absoluteUrl(target.origin, target.url)
  const description = item.description?.trim() || item.summary?.trim() || undefined
  const image = safeMediaUrl(item.image?.url ?? item.imageUrl, target.origin)
  const locality = cityLabel?.trim() || undefined
  const region = item.cityCounty?.trim() || undefined
  const areaServed =
    locality || region
      ? {
          '@type': 'Place',
          address: compact({
            '@type': 'PostalAddress',
            addressLocality: locality,
            addressRegion: region,
            addressCountry: COUNTRY,
          }),
        }
      : undefined

  const isFree = item.priceType === 'free'
  const hasNumericAmount =
    typeof item.priceAmount === 'number' && Number.isFinite(item.priceAmount) && item.priceAmount >= 0
  const hasPriceSignal = isFree || hasNumericAmount || Boolean(item.priceType?.trim())

  if (item.category === 'market' && hasPriceSignal) {
    return compact({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: item.title,
      description,
      image,
      url: canonical,
      offers: classifiedOfferNode(item, canonical, areaServed),
    })
  }

  if (item.category === 'services') {
    return compact({
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: item.title,
      description,
      image,
      url: canonical,
      areaServed,
      offers: classifiedOfferNode(item, canonical, areaServed),
    })
  }

  const offer = classifiedOfferNode(item, canonical, areaServed)
  return compact({
    '@context': 'https://schema.org',
    '@type': 'Offer',
    name: item.title,
    description,
    image,
    ...offer,
  })
}
