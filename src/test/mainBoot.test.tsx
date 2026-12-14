import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { renderMock, hydrateRootMock, createRootMock } = vi.hoisted(() => ({
  renderMock: vi.fn(),
  hydrateRootMock: vi.fn(),
  createRootMock: vi.fn(),
}))

vi.mock('react-dom/client', () => ({
  createRoot: createRootMock,
  hydrateRoot: hydrateRootMock,
}))
vi.mock('@/App', () => ({ default: () => null }))
vi.mock('@/config/pages', () => ({ preloadRoute: vi.fn(async () => undefined) }))

describe('main boot', () => {
  beforeEach(() => {
    vi.resetModules()
    createRootMock.mockReset().mockReturnValue({ render: renderMock })
    renderMock.mockReset()
    hydrateRootMock.mockReset()
    document.body.innerHTML = '<div id="root"></div>'
    delete (window as unknown as Record<string, unknown>).__RQ_STATE__
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('ریشهٔ خالی را با createRoot می‌سازد', async () => {
    await import('@/main')
    await vi.waitFor(() => expect(renderMock).toHaveBeenCalled())
    expect(hydrateRootMock).not.toHaveBeenCalled()
  })

  it('ریشهٔ دارای محتوا را ابتدا چانک لود و سپس hydrate می‌کند', async () => {
    document.getElementById('root')!.innerHTML = '<div>ssr</div>'
    const { preloadRoute } = await import('@/config/pages')
    await import('@/main')
    await vi.waitFor(() => expect(hydrateRootMock).toHaveBeenCalled())
    expect(preloadRoute).toHaveBeenCalledWith(window.location.pathname)
    expect(createRootMock).not.toHaveBeenCalled()
  })

  it('وضعیت کش سالم را hydrate می‌کند', async () => {
    const state = document.createElement('div')
    state.id = '__RQ_STATE__'
    state.textContent = JSON.stringify({
      queries: [
        {
          queryKey: ['x'],
          queryHash: '["x"]',
          state: { data: { a: 1 }, dataUpdatedAt: 1, error: null, status: 'success', fetchStatus: 'idle' },
        },
      ],
    })
    document.body.appendChild(state)
    await import('@/main')
    const { queryClient } = await import('@/lib/queryClient')
    await vi.waitFor(() => expect(queryClient.getQueryData(['x'])).toEqual({ a: 1 }))
  })

  it('وضعیت خراب را نادیده می‌گیرد و باز هم بالا می‌آید', async () => {
    const state = document.createElement('div')
    state.id = '__RQ_STATE__'
    state.textContent = '{not json'
    document.body.appendChild(state)
    await import('@/main')
    await vi.waitFor(() => expect(renderMock).toHaveBeenCalled())
  })

  it('بدون عنصر root خطا می‌دهد', async () => {
    document.body.innerHTML = ''
    await expect(import('@/main')).rejects.toThrow('عنصر #root')
  })
})
