import { useMemo } from 'react'
import AdSlot from '@/components/AdSlot/AdSlot'
import BusinessCard from '@/components/BusinessCard/BusinessCard'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import EmptyState from '@/components/EmptyState/EmptyState'
import HomeHero from '@/components/HomeHero/HomeHero'
import HubCard from '@/components/HubCard/HubCard'
import JobCard from '@/components/JobCard/JobCard'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import ListSkeleton from '@/components/ListSkeleton/ListSkeleton'
import NewsCard from '@/components/NewsCard/NewsCard'
import SectionHeading from '@/components/SectionHeading/SectionHeading'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { useBusinessesList } from '@/hooks/useBusinesses'
import { useClassifiedsList } from '@/hooks/useClassifieds'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useJobsList } from '@/hooks/useJobs'
import { useNewsList } from '@/hooks/useNews'
import { homeHead } from '@/lib/sectionCopy'
import { organizationNode, websiteNode } from '@/lib/structuredData'
import './HomePage.css'

// چهار بخش سایت؛ هر کدام با همان کامپوننت HubCard ساخته می‌شود.
const HUBS: { to: string; title: string; hint: string; tone: 'blue' | 'yellow' }[] = [
  { to: ROUTES.news(), title: 'اخبار', hint: 'خبرهای سوئد به فارسی', tone: 'blue' },
  { to: ROUTES.businesses(), title: 'کسب‌وکار', hint: 'معرفی کسب‌وکارهای ایرانیان', tone: 'yellow' },
  { to: ROUTES.jobs(), title: 'کاریابی', hint: 'آگهی‌های کاری و استخدام', tone: 'blue' },
  { to: ROUTES.classifieds(), title: 'متفرقه', hint: 'خانه، خرید و فروش و خدمات', tone: 'yellow' },
]

export default function HomePage() {
  const head = homeHead()
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const jsonLd = useMemo(() => [websiteNode(origin), organizationNode(origin)], [origin])
  useDocumentTitle(head.title)
  // canonical/og و JSON-LD صفحهٔ اصلی؛ هم‌تراز با خروجی SSR برای `/`.
  usePageHead({ ...head, type: 'website', jsonLd })

  // هر بخش دقیقاً به اندازه کارت‌هایی که رندر می‌شود درخواست می‌فرستد؛
  // پیش‌تر ۶۰ ردیف گرفته می‌شد و فقط ۷ کارت نشان داده می‌شد.
  const news = useNewsList({ limit: 5 })
  const jobs = useJobsList({ limit: 3 })
  const classifieds = useClassifiedsList({ limit: 3 })
  const businesses = useBusinessesList({ limit: 4 })

  const [featuredNews, ...otherNews] = (news.data?.items ?? []).slice(0, 5)

  return (
    <div className="container page home">
      <HomeHero />

      {/* چهار بخش سایت در یک نگاه؛ هر عنوان یک لینک واقعی به فهرست خودش است.
          این نوار جدا از گرید اخبار است، پس هم‌ارتفاعی کارت ویژه با ستون
          چهار کارتی دست‌نخورده می‌ماند. */}
      <nav className="home__hubs" aria-label="بخش‌های سایت">
        <ul className="home__hubs-list">
          {HUBS.map((hub) => (
            <li key={hub.to}>
              <HubCard {...hub} />
            </li>
          ))}
        </ul>
      </nav>

      <section className="section">
        <SectionHeading
          title="آخرین اخبار سوئد"
          description="خلاصه خبرهای مهم، با ذکر منبع"
          linkTo={ROUTE_PATTERNS.news}
          linkLabel="همه اخبار"
        />

        <ListErrorBoundary
          error={news.error}
          isError={news.isError}
          isPlaceholderData={news.isPlaceholderData}
          onRetry={() => news.refetch()}
          title="خطا در بارگذاری اخبار"
          description="نمی‌توانم اخبار را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        >
          {news.isLoading && <ListSkeleton variant="news" count={5} label="در حال دریافت اخبار…" />}
        </ListErrorBoundary>

        {!news.isLoading && !news.isError && !featuredNews && (
          <EmptyState
            title="خبری برای نمایش نیست"
            description="به‌زودی خبرهای تازه در این بخش منتشر می‌شود."
          />
        )}

        {featuredNews && (
          <div className="home__news">
            <NewsCard item={featuredNews} variant="featured" />
            <div className="home__news-list">
              {otherNews.map((item) => (
                <NewsCard key={item.id} item={item} />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* تنها جایگاه تبلیغ صفحه: میانهٔ محتوا، بعد از بخش اخبار و پیش از
          آگهی‌های کاری. نه بنر بالای صفحه، نه بنر پایین، نه تکرار در بخش‌های
          دیگر؛ این جایگاه همان `home-hero` است که فقط جایش عوض شده. */}
      <AdSlot placement={PLACEMENT.HOME_HERO} />

      <section className="section">
        <SectionHeading
          title="آگهی‌های کاری"
          description="فرصت‌های شغلی برای فارسی‌زبانان"
          linkTo={ROUTE_PATTERNS.jobs}
          linkLabel="همه آگهی‌های کاری"
        />

        <ListErrorBoundary
          error={jobs.error}
          isError={jobs.isError}
          isPlaceholderData={jobs.isPlaceholderData}
          onRetry={() => jobs.refetch()}
          title="خطا در بارگذاری آگهی‌های کاری"
          description="نمی‌توانم آگهی‌ها را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        >
          {jobs.isLoading && <ListSkeleton variant="job" count={3} label="در حال دریافت آگهی‌های کاری…" />}
        </ListErrorBoundary>

        {!jobs.isLoading && !jobs.isError && !jobs.data?.items?.length && (
          <EmptyState
            title="آگهی کاری فعالی نیست"
            description="اولین آگهی خودتان را ثبت کنید و دیده شوید."
          />
        )}

        {Boolean(jobs.data?.items?.length) && (
          <div className="card-grid">
            {jobs.data?.items?.slice(0, 3).map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeading
          title="آگهی‌های متفرقه"
          description="مسکن، خرید و فروش، خدمات و بیشتر"
          linkTo={ROUTE_PATTERNS.classifieds}
          linkLabel="همه آگهی‌ها"
        />

        <ListErrorBoundary
          error={classifieds.error}
          isError={classifieds.isError}
          isPlaceholderData={classifieds.isPlaceholderData}
          onRetry={() => classifieds.refetch()}
          title="خطا در بارگذاری آگهی‌ها"
          description="نمی‌توانم آگهی‌ها را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        >
          {classifieds.isLoading && <ListSkeleton variant="classified" count={3} label="در حال دریافت آگهی‌ها…" />}
        </ListErrorBoundary>

        {!classifieds.isLoading && !classifieds.isError && !classifieds.data?.items?.length && (
          <EmptyState
            title="آگهی‌ای ثبت نشده"
            description="اولین آگهی متفرقه را شما ثبت کنید."
          />
        )}

        {Boolean(classifieds.data?.items?.length) && (
          <div className="card-grid">
            {classifieds.data?.items?.slice(0, 3).map((item) => (
              <ClassifiedCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <SectionHeading
          title="کسب‌وکارهای ایرانی در سوئد"
          description="معرفی کسب‌وکارها، رستوران‌ها و خدمات فارسی‌زبان"
          linkTo={ROUTE_PATTERNS.businesses}
          linkLabel="همه کسب‌وکارها"
        />

        <ListErrorBoundary
          error={businesses.error}
          isError={businesses.isError}
          isPlaceholderData={businesses.isPlaceholderData}
          onRetry={() => businesses.refetch()}
          title="خطا در بارگذاری کسب‌وکارها"
          description="نمی‌توانم کسب‌وکارها را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        >
          {businesses.isLoading && (
            <ListSkeleton variant="business" count={4} label="در حال دریافت کسب‌وکارها…" />
          )}
        </ListErrorBoundary>

        {!businesses.isLoading && !businesses.isError && !businesses.data?.items?.length && (
          <EmptyState
            title="کسب‌وکاری برای نمایش نیست"
            description="به‌زودی کسب‌وکارهای ایرانی در این بخش معرفی می‌شوند."
          />
        )}

        {Boolean(businesses.data?.items?.length) && (
          <div className="card-grid home__businesses-grid">
            {businesses.data?.items?.slice(0, 4).map((business) => (
              <BusinessCard key={business.id} business={business} />
            ))}
          </div>
        )}
      </section>

    </div>
  )
}
