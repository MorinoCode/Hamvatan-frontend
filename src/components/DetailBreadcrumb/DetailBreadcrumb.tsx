import { Link } from 'react-router-dom'
import { ROUTES } from '@/config/routes'
import { DETAIL_SECTIONS, type DetailKind } from '@/lib/detailCrumbs'
import './DetailBreadcrumb.css'

/**
 * مسیر دیده‌شدنی «خانه → بخش → صفحه» روی صفحه‌های جزئیات.
 *
 * همان سطح‌هایی که `detailCrumbs` به `BreadcrumbList` می‌دهد و آخرین سطح با
 * `aria-current` علامت می‌خورد. لینک‌های بخش، مسیر خزش موضوعی به آرشیو می‌دهند
 * و کاربر موبایل هم بدون دکمهٔ برگشت جای خودش را می‌فهمد.
 */
export default function DetailBreadcrumb({
  kind,
  current,
}: {
  kind: DetailKind
  current: string
}) {
  const section = DETAIL_SECTIONS[kind]
  return (
    <nav className="detail-breadcrumb" aria-label="مسیر صفحه">
      <Link to={ROUTES.home}>خانه</Link>
      <span aria-hidden="true">/</span>
      <Link to={section.path}>{section.label}</Link>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{current}</span>
    </nav>
  )
}
