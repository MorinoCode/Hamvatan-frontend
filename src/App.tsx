import { lazy, Suspense, useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary'
import Layout from '@/components/Layout/Layout'
import NativePushBridge from '@/components/NativePushBridge/NativePushBridge'
import PageLoader from '@/components/PageLoader/PageLoader'
import { PAGES } from '@/config/pages'
import { ROUTE_PATTERNS } from '@/config/routes'
import { setNativeHeadersProvider } from '@/services/apiClient'
import { useUiStore } from '@/store/uiStore'
import RequireAuth from '@/components/RequireAuth/RequireAuth'
import RequireGuest from '@/components/RequireGuest/RequireGuest'

const PushSettingsModal = lazy(() => import('@/components/PushSettingsModal/PushSettingsModal'))
const AppUpdateGate = lazy(() => import('@/components/AppUpdateGate/AppUpdateGate'))

const HomePage = PAGES.home.component
const SearchPage = PAGES.search.component
const NewsPage = PAGES.news.component
const NewsDetailPage = PAGES.newsDetail.component
const JobsPage = PAGES.jobs.component
const JobsCityPage = PAGES.jobCity.component
const JobDetailPage = PAGES.jobDetail.component
const ClassifiedsPage = PAGES.classifieds.component
const ClassifiedDetailPage = PAGES.classifiedDetail.component
const BusinessesPage = PAGES.businesses.component
const BusinessesCityPage = PAGES.businessCity.component
const BusinessDetailPage = PAGES.businessDetail.component
const PostAdPage = PAGES.postAd.component
const ListingStatusPage = PAGES.listingStatus.component
const AlertManagePage = PAGES.alertManage.component
const AdvertisePage = PAGES.advertise.component
const AdRequestStatusPage = PAGES.advertiseStatus.component
const LoginPage = PAGES.login.component
const SignupPage = PAGES.signup.component
const ForgotPasswordPage = PAGES.forgotPassword.component
const ResetPasswordPage = PAGES.resetPassword.component
const VerifyEmailPage = PAGES.verifyEmail.component
const AccountPage = PAGES.account.component
const PrivacyPage = PAGES.privacy.component
const TermsPage = PAGES.terms.component
const AboutPage = PAGES.about.component
const SupportPage = PAGES.support.component
const DeleteAccountPage = PAGES.deleteAccount.component
const NotFoundPage = PAGES.notFound.component

export default function App() {
  const pushModalOpen = useUiStore((s) => s.pushModal.open)
  const isNative =
    typeof window !== 'undefined' &&
    Boolean(
      (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.(),
    )
  const [nativeReady, setNativeReady] = useState(!isNative)

  useEffect(() => {
    if (!isNative) return
    let active = true
    const capPlatform = (
      window as { Capacitor?: { getPlatform?: () => string } }
    ).Capacitor?.getPlatform?.()
    if (capPlatform === 'ios' || capPlatform === 'android') {
      setNativeHeadersProvider(() => ({ 'X-App-Platform': capPlatform }))
    }
    void import('@/lib/appVersion')
      .then(async ({ getNativeAppHeaders, readNativeAppInfo }) => {
        setNativeHeadersProvider(getNativeAppHeaders)
        await readNativeAppInfo()
      })
      .catch(() => {
        // در نبود پلاگین native، اپلیکیشن همچنان بالا می‌آید.
      })
      .finally(() => {
        if (active) setNativeReady(true)
      })
    return () => {
      active = false
    }
  }, [isNative])

  return (
    <ErrorBoundary>
      {isNative && (
        <Suspense fallback={null}>
          <AppUpdateGate />
        </Suspense>
      )}
      {isNative && <NativePushBridge />}
      {nativeReady ? (
        <Suspense fallback={<PageLoader label="در حال بارگذاری صفحه…" />}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path={ROUTE_PATTERNS.search} element={<SearchPage />} />
              <Route path={ROUTE_PATTERNS.news} element={<NewsPage />} />
              <Route path={ROUTE_PATTERNS.newsCategory} element={<NewsPage />} />
              <Route path={ROUTE_PATTERNS.newsDetailSv} element={<NewsDetailPage />} />
              <Route path={ROUTE_PATTERNS.newsDetail} element={<NewsDetailPage />} />
              <Route path={ROUTE_PATTERNS.jobs} element={<JobsPage />} />
              <Route path={ROUTE_PATTERNS.jobCity} element={<JobsCityPage />} />
              <Route path={ROUTE_PATTERNS.jobDetail} element={<JobDetailPage />} />
              <Route path={ROUTE_PATTERNS.classifieds} element={<ClassifiedsPage />} />
              <Route path={ROUTE_PATTERNS.classifiedDetail} element={<ClassifiedDetailPage />} />
              <Route path={ROUTE_PATTERNS.businesses} element={<BusinessesPage />} />
              <Route path={ROUTE_PATTERNS.businessCity} element={<BusinessesCityPage />} />
              <Route path={ROUTE_PATTERNS.businessDetail} element={<BusinessDetailPage />} />
              <Route
                path={ROUTE_PATTERNS.postAd}
                element={<RequireAuth><PostAdPage /></RequireAuth>}
              />
              <Route path={ROUTE_PATTERNS.listingStatus} element={<ListingStatusPage />} />
              <Route path={ROUTE_PATTERNS.listingStatusScrubbed} element={<ListingStatusPage />} />
              <Route path={ROUTE_PATTERNS.alertManage} element={<AlertManagePage />} />
              <Route path={ROUTE_PATTERNS.advertise} element={<AdvertisePage />} />
              <Route path={ROUTE_PATTERNS.advertiseStatus} element={<AdRequestStatusPage />} />
              <Route path={ROUTE_PATTERNS.advertiseStatusScrubbed} element={<AdRequestStatusPage />} />
              <Route
                path={ROUTE_PATTERNS.login}
                element={<RequireGuest><LoginPage /></RequireGuest>}
              />
              <Route
                path={ROUTE_PATTERNS.signup}
                element={<RequireGuest><SignupPage /></RequireGuest>}
              />
              <Route
                path={ROUTE_PATTERNS.forgotPassword}
                element={<RequireGuest><ForgotPasswordPage /></RequireGuest>}
              />
              <Route
                path={ROUTE_PATTERNS.resetPasswordQuery}
                element={<RequireGuest><ResetPasswordPage /></RequireGuest>}
              />
              <Route
                path={ROUTE_PATTERNS.resetPassword}
                element={<RequireGuest><ResetPasswordPage /></RequireGuest>}
              />
              <Route path={ROUTE_PATTERNS.verifyEmailQuery} element={<VerifyEmailPage />} />
              <Route path={ROUTE_PATTERNS.verifyEmail} element={<VerifyEmailPage />} />
              <Route
                path={ROUTE_PATTERNS.account}
                element={<RequireAuth><AccountPage /></RequireAuth>}
              />
              <Route path={ROUTE_PATTERNS.privacy} element={<PrivacyPage />} />
              <Route path={ROUTE_PATTERNS.terms} element={<TermsPage />} />
              <Route path={ROUTE_PATTERNS.about} element={<AboutPage />} />
              <Route path={ROUTE_PATTERNS.support} element={<SupportPage />} />
              <Route path={ROUTE_PATTERNS.deleteAccount} element={<DeleteAccountPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      ) : (
        <PageLoader label="در حال آماده‌سازی اپلیکیشن…" />
      )}
      {pushModalOpen && (
        <Suspense fallback={null}>
          <PushSettingsModal />
        </Suspense>
      )}
    </ErrorBoundary>
  )
}
