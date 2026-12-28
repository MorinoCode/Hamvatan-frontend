/* eslint-disable no-restricted-globals */
/**
 * Service Worker سایت هم‌وطن برای دریافت Web Push و باز کردن لینک خبر/آگهی.
 */

function sanitizePath(rawUrl) {
  const value = typeof rawUrl === 'string' ? rawUrl.trim() : ''
  if (/^\/(?!\/)[A-Za-z0-9_./?&=%-]*$/.test(value)) {
    return value
  }
  return '/'
}

function sanitizeAssetUrl(rawUrl, { allowSameOriginHttpsOnly = true } = {}) {
  const value = typeof rawUrl === 'string' ? rawUrl.trim() : ''
  if (!value) return null
  if (/^\/(?!\/)[A-Za-z0-9_./?&=%-]*$/.test(value)) return value
  try {
    const parsed = new URL(value, self.location.origin)
    if (allowSameOriginHttpsOnly && parsed.origin !== self.location.origin) return null
    if (parsed.protocol !== 'https:' && parsed.origin !== self.location.origin) return null
    return parsed.href
  } catch {
    return null
  }
}

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }

  const title = typeof data.title === 'string' && data.title.trim()
    ? data.title.trim()
    : 'اعلان تازه در هم‌وطن'
  const body = typeof data.body === 'string' && data.body.trim()
    ? data.body.trim()
    : 'برای مشاهدهٔ جزئیات کلیک کنید.'
  const targetUrl = sanitizePath(data.url)
  const icon = sanitizeAssetUrl(data.icon, { allowSameOriginHttpsOnly: true }) || '/icon-192.png'
  const badge = sanitizeAssetUrl(data.badge, { allowSameOriginHttpsOnly: true }) || '/icon-192.png'
  const image = sanitizeAssetUrl(data.image, { allowSameOriginHttpsOnly: false })

  const options = {
    body,
    icon,
    badge,
    dir: 'rtl',
    lang: 'fa',
    tag: typeof data.tag === 'string' ? data.tag : 'hamvatan-push',
    data: { url: targetUrl },
  }
  if (image) {
    options.image = image
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = sanitizePath(event.notification?.data?.url)

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        let sameOrigin = false
        try {
          sameOrigin = new URL(client.url).origin === self.location.origin
        } catch {
          sameOrigin = false
        }
        if (sameOrigin && 'focus' in client) {
          if ('navigate' in client) {
            return client.navigate(targetUrl).then(() => client.focus())
          }
          return client.focus()
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
      return undefined
    }),
  )
})
