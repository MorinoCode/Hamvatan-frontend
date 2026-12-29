import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrandMark } from '@/components/BrandLogo/BrandLogo'
import {
  extractDeepLinkPath,
  fetchAppConfig,
  getNativeAppHeaders,
  isSafeStoreUrl,
  readNativeAppInfo,
  type AppConfigResponse,
} from '@/lib/appVersion'
import { openExternalUrl } from '@/lib/nativeBrowser'
import { setAppGateHandler, setNativeHeadersProvider, type AppGateNotice } from '@/services/apiClient'
import './AppUpdateGate.css'

const DISMISSED_VERSION_KEY = 'hamvatan_dismissed_update_v'

function readDismissedVersion(): string | null {
  try {
    return window.sessionStorage.getItem(DISMISSED_VERSION_KEY)
  } catch {
    return null
  }
}

function saveDismissedVersion(version: string) {
  try {
    window.sessionStorage.setItem(DISMISSED_VERSION_KEY, version)
  } catch {
    // sessionStorage در برخی محیط‌ها ممکن است در دسترس نباشد.
  }
}

/**
 * دروازهٔ نسخهٔ اپلیکیشن‌های بومی (Capacitor iOS / Android) + شنوندهٔ Deep Link.
 * در وب اصلاً mount نمی‌شود تا حجم باندل اولیهٔ وب و FCP/LCP بدون تغییر بماند.
 */
export default function AppUpdateGate() {
  const navigate = useNavigate()
  const [config, setConfig] = useState<AppConfigResponse | null>(null)
  const [gateNotice, setGateNotice] = useState<AppGateNotice | null>(null)
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(() =>
    typeof window !== 'undefined' ? readDismissedVersion() : null,
  )
  const [checking, setChecking] = useState(false)

  const applyConfig = useCallback((result: AppConfigResponse) => {
    setConfig(result)
    if (result.updateStatus === 'force') {
      setGateNotice({
        status: 'force',
        message: result.updateMessage,
        storeUrl: result.storeUrl,
      })
    } else if (result.updateStatus === 'maintenance') {
      setGateNotice({
        status: 'maintenance',
        message: result.maintenanceMessage,
        storeUrl: null,
      })
    } else {
      setGateNotice(null)
    }
  }, [])

  const fetchAndApplyConfig = useCallback(
    async (isDisposed?: () => boolean) => {
      try {
        const info = await readNativeAppInfo()
        if (!info || isDisposed?.()) return
        const result = await fetchAppConfig(info.platform, info.version)
        if (isDisposed?.()) return
        applyConfig(result)
      } catch {
        // خطای شبکهٔ گذرا نباید کاربر را قفل کند؛ اگر سرور واقعاً 426/503 برگرداند،
        // interceptor خود apiClient دروازه را فعال می‌کند.
      }
    },
    [applyConfig],
  )

  const handleRetryCheck = useCallback(async () => {
    setChecking(true)
    try {
      await fetchAndApplyConfig()
    } finally {
      setChecking(false)
    }
  }, [fetchAndApplyConfig])

  useEffect(() => {
    let disposed = false
    const isDisposed = () => disposed
    setNativeHeadersProvider(getNativeAppHeaders)
    setAppGateHandler((notice) => setGateNotice(notice))
    void Promise.resolve().then(() => fetchAndApplyConfig(isDisposed))

    let removeStateListener = () => {}
    let removeUrlListener = () => {}
    let removeBackListener = () => {}

    void import('@capacitor/app')
      .then(async ({ App }) => {
        const stateHandle = await App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) void fetchAndApplyConfig(isDisposed)
        })
        if (disposed) {
          void stateHandle.remove()
          return
        }
        removeStateListener = () => {
          void stateHandle.remove()
        }

        const urlHandle = await App.addListener('appUrlOpen', ({ url }) => {
          const internalPath = extractDeepLinkPath(url)
          if (internalPath) navigate(internalPath)
        })
        if (disposed) {
          void urlHandle.remove()
          return
        }
        removeUrlListener = () => {
          void urlHandle.remove()
        }

        const backHandle = await App.addListener('backButton', ({ canGoBack }) => {
          if (!canGoBack && window.location.pathname === '/') {
            void App.exitApp()
            return
          }
          navigate(-1)
        })
        if (disposed) {
          void backHandle.remove()
          return
        }
        removeBackListener = () => {
          void backHandle.remove()
        }
      })
      .catch(() => {
        // در محیط‌های فاقد پلاگین native نادیده گرفته می‌شود.
      })

    return () => {
      disposed = true
      setAppGateHandler(null)
      removeStateListener()
      removeUrlListener()
      removeBackListener()
    }
  }, [fetchAndApplyConfig, navigate])

  // ۱) صفحهٔ تمام‌صفحهٔ Force Update یا Maintenance
  if (gateNotice) {
    const isForce = gateNotice.status === 'force'
    const storeUrl = isSafeStoreUrl(gateNotice.storeUrl ?? config?.storeUrl)
      ? (gateNotice.storeUrl ?? config!.storeUrl!)
      : null

    return (
      <div className="app-gate" role="alertdialog" aria-modal="true" lang="fa" dir="rtl">
        <div className="app-gate__card">
          <div className="app-gate__logo">
            <BrandMark size={44} />
          </div>
          <h1 className="app-gate__title">
            {isForce ? 'به‌روزرسانی اپلیکیشن لازم است' : 'موقتاً در حال به‌روزرسانی'}
          </h1>
          <p className="app-gate__text">
            {gateNotice.message ||
              (isForce
                ? 'برای ادامهٔ استفاده از هم‌وطن با بهترین امنیت و امکانات، لطفاً نسخهٔ جدید را نصب کنید.'
                : 'سرویس موقتاً در حال ارتقاست. چند لحظهٔ دیگر دوباره تلاش کنید.')}
          </p>
          {isForce && storeUrl && (
            <a
              className="btn btn--primary btn--block"
              href={storeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => {
                event.preventDefault()
                void openExternalUrl(storeUrl)
              }}
            >
              دریافت نسخهٔ جدید
            </a>
          )}
          {!isForce && (
            <button
              type="button"
              className="btn btn--primary btn--block"
              disabled={checking}
              onClick={() => void handleRetryCheck()}
            >
              {checking ? 'در حال بررسی…' : 'تلاش دوباره'}
            </button>
          )}
        </div>
      </div>
    )
  }

  // ۲) بنر Soft Update (قابل بستن در همین نشست)
  if (
    config &&
    config.updateStatus === 'soft' &&
    config.latestVersion &&
    dismissedVersion !== config.latestVersion
  ) {
    const storeUrl = isSafeStoreUrl(config.storeUrl) ? config.storeUrl : null
    return (
      <div className="app-update-banner" role="status" lang="fa" dir="rtl">
        <div className="app-update-banner__body">
          <strong>نسخهٔ جدید {config.latestVersion} آماده است</strong>
          <span>{config.updateMessage || 'برای امکانات جدید و بهبود سرعت، اپلیکیشن را آپدیت کنید.'}</span>
        </div>
        <div className="app-update-banner__actions">
          {storeUrl && (
            <a
              className="btn btn--gold btn--sm"
              href={storeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => {
                event.preventDefault()
                void openExternalUrl(storeUrl)
              }}
            >
              آپدیت
            </a>
          )}
          <button
            type="button"
            className="app-update-banner__close"
            aria-label="بستن پیام آپدیت"
            onClick={() => {
              saveDismissedVersion(config.latestVersion)
              setDismissedVersion(config.latestVersion)
            }}
          >
            ×
          </button>
        </div>
      </div>
    )
  }

  return null
}
