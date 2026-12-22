import { StrictMode, startTransition } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { QueryClientProvider, hydrate, type DehydratedState } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import App from '@/App'
import { preloadRoute } from '@/config/pages'
import { queryClient } from '@/lib/queryClient'
import '@/style.css'

// HTML رندرشده در سرور، وضعیت کش کوئری‌ها را هم همراه دارد؛ hydrate کردن آن
// باعث می‌شود محتوای اولیه دوباره درخواست نشود و صفحه نپرد.
const stateElement = document.getElementById('__RQ_STATE__')
if (stateElement?.textContent) {
  try {
    const state = JSON.parse(stateElement.textContent) as DehydratedState
    // HTML ممکن است تا چند ثانیه در کش مشترک مانده باشد؛ داده با همان لحظهٔ
    // باز شدن صفحه «تازه» حساب می‌شود تا بلافاصله همان درخواست‌ها تکرار نشوند.
    const now = Date.now()
    for (const query of state.queries) query.state.dataUpdatedAt = now
    hydrate(queryClient, state)
  } catch {
    // وضعیت خراب نباید سایت را از کار بیندازد؛ صفحه مثل SPA معمولی لود می‌شود.
  }
}

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('عنصر #root در index.html پیدا نشد')

const tree = (
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
)

async function boot(root: HTMLElement) {
  if (root.hasChildNodes()) {
    // چانک همان صفحه قبل از hydration بارگذاری می‌شود تا درخت دقیقاً با HTML
    // سرور یکی باشد (بدون Suspense و بدون دور ریختن محتوا).
    await preloadRoute(window.location.pathname)
    startTransition(() => {
      hydrateRoot(root, tree)
    })
  } else {
    createRoot(root).render(tree)
  }
}

void boot(rootElement)
