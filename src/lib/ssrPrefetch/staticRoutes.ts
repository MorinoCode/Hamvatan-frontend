import type { QueryClient } from '@tanstack/react-query'
import { organizationNode } from '@/lib/structuredData'
import { genericMeta, prefetchAds, type SsrResult } from './shared'

/**
 * مسیرهای خصوصی/توکن‌دار یا نامعتبر که به هیچ پیش‌واکشی API نیاز ندارند.
 * پیش از شروع `prefetchNewsCategories` بررسی می‌شوند تا درخواست بی‌دلیل و
 * تایمر معلق در SSR ساخته نشود.
 */
export function matchNoPrefetchRoute(pathname: string): SsrResult | null {
  if (pathname === '/sv' || pathname.startsWith('/sv/')) {
    return {
      meta: genericMeta(
        'صفحه پیدا نشد',
        'این نشانی وجود ندارد؛ نسخهٔ سوئدی فقط برای همان خبر در /news/<slug>/sv ساخته می‌شود.',
      ),
      status: 404,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  if (pathname.startsWith('/alerts/')) {
    return {
      meta: genericMeta('مدیریت هشدار جست‌وجو'),
      noindex: true,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  if (pathname === '/post-ad') {
    return {
      meta: genericMeta('ثبت آگهی', 'ثبت آگهی کاری یا متفرقه در Hamvatan.se'),
      noindex: true,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  if (pathname.startsWith('/post-ad/status/')) {
    return {
      meta: genericMeta('مدیریت آگهی', 'پیگیری، ویرایش، تمدید یا بستن آگهی ثبت‌شده در Hamvatan.se'),
      noindex: true,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  if (pathname === '/advertise/status' || pathname.startsWith('/advertise/status/')) {
    return {
      meta: genericMeta('وضعیت درخواست تبلیغ', 'پیگیری وضعیت درخواست تبلیغ در Hamvatan.se'),
      noindex: true,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  if (
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password' ||
    pathname.startsWith('/reset-password/') ||
    pathname === '/verify-email' ||
    pathname.startsWith('/verify-email/') ||
    pathname === '/account'
  ) {
    return {
      meta: genericMeta('حساب کاربری', 'ورود، ثبت‌نام و مدیریت حساب کاربری در Hamvatan.se'),
      noindex: true,
      canonicalPath: null,
      jsonLd: [],
    }
  }

  return null
}

/** صفحات ثابت عمومی (حقوقی، پشتیبانی، درباره ما و صفحهٔ درخواست تبلیغ). */
export async function matchPublicStaticRoute(
  queryClient: QueryClient,
  pathname: string,
  origin: string,
  categoriesPromise: Promise<unknown>,
): Promise<SsrResult | null> {
  if (pathname === '/search') {
    await categoriesPromise
    return {
      meta: genericMeta(
        'جست‌وجوی سراسری',
        'جست‌وجوی یکپارچه در اخبار سوئد، آگهی‌های کاری، نیازمندی‌ها و کسب‌وکارهای ایرانی در سوئد.',
      ),
      canonicalPath: null,
      noindex: true,
      jsonLd: [],
    }
  }

  if (pathname === '/advertise') {
    await Promise.all([categoriesPromise, prefetchAds(queryClient)])
    return {
      meta: genericMeta(
        'درخواست تبلیغات',
        'شماره تماس یا ایمیل خود را بگذارید تا برای هماهنگی جایگاه و جزئیات تبلیغ با شما تماس بگیریم.',
      ),
      jsonLd: [],
    }
  }

  if (pathname === '/privacy') {
    await categoriesPromise
    return {
      meta: genericMeta(
        'سیاست حریم خصوصی',
        'نحوه جمع‌آوری، نگهداری، حفاظت و حذف داده‌های کاربران در Hamvatan.se مطابق GDPR و قوانین App Store و Google Play.',
      ),
      canonicalPath: '/privacy',
      jsonLd: [],
    }
  }

  if (pathname === '/terms') {
    await categoriesPromise
    return {
      meta: genericMeta(
        'قوانین و مقررات استفاده',
        'شرایط استفاده، قواعد انتشار آگهی، سیاست عدم تحمل محتوای نامناسب و رسیدگی به گزارش‌ها در Hamvatan.se.',
      ),
      canonicalPath: '/terms',
      jsonLd: [],
    }
  }

  if (pathname === '/about') {
    await categoriesPromise
    return {
      meta: genericMeta(
        'درباره ما و شناسنامه رسانه',
        'آشنایی با Hamvatan.se، ناشر، خط‌مشی تحریریه، شفافیت منابع خبری و راه‌های تماس برای ایرانیان مقیم سوئد.',
      ),
      canonicalPath: '/about',
      jsonLd: [organizationNode(origin)],
    }
  }

  if (pathname === '/support') {
    await categoriesPromise
    return {
      meta: genericMeta(
        'پشتیبانی و تماس با ما',
        'راه‌های تماس با تیم پشتیبانی Hamvatan.se، گزارش خطای اپلیکیشن، پیگیری آگهی و درخواست‌های حریم خصوصی.',
      ),
      canonicalPath: '/support',
      jsonLd: [],
    }
  }

  if (pathname === '/delete-account') {
    await categoriesPromise
    return {
      meta: genericMeta(
        'حذف حساب کاربری و داده‌ها',
        'درخواست و راهنمای حذف دائمی حساب کاربری و داده‌های مرتبط در وب‌سایت و اپلیکیشن Hamvatan.se.',
      ),
      canonicalPath: '/delete-account',
      jsonLd: [],
    }
  }

  return null
}
