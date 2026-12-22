import { describe, expect, it } from 'vitest'
import {
  PUBLIC_PAGE_SIZES,
  clampPage,
  pageCount,
  popListCursor,
  pushListCursor,
  readListUrlState,
  resetListPaging,
  writeListLimit,
  writeListPage,
} from '@/lib/listUrlState'

describe('pageCount / clampPage', () => {
  it('rounds the page count up and never returns less than one page', () => {
    expect(pageCount(41, 20)).toBe(3)
    expect(pageCount(0, 20)).toBe(1)
    expect(pageCount(-5, 20)).toBe(1)
    expect(pageCount(Number.NaN, 20)).toBe(1)
  })

  it('treats an invalid or fractional limit as a safe positive integer', () => {
    expect(pageCount(5, 0)).toBe(5)
    expect(pageCount(5, Number.POSITIVE_INFINITY)).toBe(5)
    expect(pageCount(10, 2.9)).toBe(5)
  })

  it('clamps tampered page numbers into the available range', () => {
    expect(clampPage(99, 45, 20)).toBe(3)
    expect(clampPage(-3, 45, 20)).toBe(1)
    expect(clampPage(2.7, 45, 20)).toBe(2)
    expect(clampPage(Number.NaN, 45, 20)).toBe(1)
  })
})

describe('readListUrlState (offset mode)', () => {
  it('reads page and limit and derives the API offset', () => {
    const state = readListUrlState('page=3&limit=50')
    expect(state).toEqual({
      mode: 'offset',
      limit: 50,
      page: 3,
      offset: 100,
      cursor: null,
      trail: [],
      hasPrevious: true,
    })
  })

  it('falls back to safe defaults for invalid page and limit values', () => {
    for (const page of ['0', '-2', '1.5', 'abc']) {
      const state = readListUrlState(`page=${page}&limit=33`, { defaultLimit: 20 })
      expect(state.page).toBe(1)
      expect(state.limit).toBe(20)
      expect(state.offset).toBe(0)
      expect(state.hasPrevious).toBe(false)
    }
  })

  it('rejects a limit outside the allowed sizes of a public list', () => {
    expect(readListUrlState('limit=100', { sizes: PUBLIC_PAGE_SIZES }).limit).toBe(20)
    expect(readListUrlState('limit=100').limit).toBe(100)
  })

  it('reads prefixed keys so two lists on one page do not collide', () => {
    const params = new URLSearchParams('page=4&jobsPage=2&jobsLimit=50')
    const state = readListUrlState(params, { prefix: 'jobs' })
    expect(state.page).toBe(2)
    expect(state.limit).toBe(50)
    expect(state.offset).toBe(50)
  })
})

describe('readListUrlState (cursor mode)', () => {
  it('starts on page one without a cursor', () => {
    const state = readListUrlState('', { mode: 'cursor' })
    expect(state).toMatchObject({ page: 1, cursor: null, trail: [], hasPrevious: false, offset: 0 })
  })

  it('counts a bare cursor as at least page two', () => {
    const state = readListUrlState('cursor=abc_1', { mode: 'cursor' })
    expect(state).toMatchObject({ page: 2, cursor: 'abc_1', hasPrevious: true })
  })

  it('drops malformed cursors and trail entries instead of sending them to the API', () => {
    const state = readListUrlState('cursor=bad%20cursor&trail=a1~not%2Fvalid~b2', { mode: 'cursor' })
    expect(state.cursor).toBeNull()
    expect(state.trail).toEqual(['a1', 'b2'])
    expect(state.page).toBe(3)
    expect(state.hasPrevious).toBe(true)
  })
})

describe('write helpers', () => {
  it('changing the limit returns to the first page and omits the default limit', () => {
    const next = writeListLimit('q=x&page=3&cursor=c1&trail=a~b&limit=50', 20)
    expect(next.toString()).toBe('q=x')
    const bigger = writeListLimit('q=x&page=3', 100, { prefix: 'p', defaultLimit: 20 })
    expect(bigger.get('pLimit')).toBe('100')
    expect(bigger.get('page')).toBe('3')
  })

  it('writes page numbers, removing the key for page one and sanitising bad input', () => {
    expect(writeListPage('q=x&page=4', 1).toString()).toBe('q=x')
    expect(writeListPage('q=x', 3.8).get('page')).toBe('3')
    expect(writeListPage('page=5', Number.NaN).has('page')).toBe(false)
    expect(writeListPage('', -2).has('page')).toBe(false)
    expect(writeListPage('', 2, { prefix: 'news' }).get('newsPage')).toBe('2')
  })

  it('round-trips page writes through readListUrlState', () => {
    const written = writeListPage('limit=50', 4)
    expect(readListUrlState(written)).toMatchObject({ page: 4, limit: 50, offset: 150 })
  })

  it('pushes and pops cursors so next/previous navigation round-trips', () => {
    const opts = { mode: 'cursor' as const }
    const p2 = pushListCursor('q=x', 'c2')
    expect(readListUrlState(p2, opts)).toMatchObject({ page: 2, cursor: 'c2', trail: [] })
    const p3 = pushListCursor(p2, 'c3')
    expect(readListUrlState(p3, opts)).toMatchObject({ page: 3, cursor: 'c3', trail: ['c2'] })
    const back2 = popListCursor(p3)
    expect(back2.toString()).toBe(p2.toString())
    const back1 = popListCursor(back2)
    expect(back1.toString()).toBe('q=x')
    expect(readListUrlState(back1, opts).page).toBe(1)
  })

  it('removes the cursor when the next cursor is missing or malformed', () => {
    expect(pushListCursor('cursor=c1', null).toString()).toBe('trail=c1')
    expect(pushListCursor('cursor=c1', 'bad cursor').has('cursor')).toBe(false)
  })

  it('uses prefixed keys for cursor navigation', () => {
    const next = pushListCursor('adsCursor=a1', 'a2', { prefix: 'ads' })
    expect(next.get('adsCursor')).toBe('a2')
    expect(next.get('adsTrail')).toBe('a1')
    const prev = popListCursor(next, { prefix: 'ads' })
    expect(prev.get('adsCursor')).toBe('a1')
    expect(prev.has('adsTrail')).toBe(false)
  })

  it('resetting paging clears page, cursor and trail but keeps limit and filters', () => {
    const reset = resetListPaging('q=x&limit=50&page=3&cursor=c&trail=a~b')
    expect(reset.toString()).toBe('q=x&limit=50')
    const prefixed = resetListPaging('jobsPage=2&jobsCursor=c&page=7', { prefix: 'jobs' })
    expect(prefixed.toString()).toBe('page=7')
  })
})
