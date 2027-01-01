import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseServer } from './supabaseServer'

const KEY = 'living-chess/guest'
const files = new Map<string, string>()
/** What the app asked for, like "POST /auth/v1/signup". */
let asked: string[]
/** Answers a request, or fails like a lost connection. */
let answer: (path: string) => Response

/** What Supabase gives a guest. `expires_in` is in seconds, and below zero it has run out. */
function sessionOf(id: string, expires_in = 3600) {
  const expires_at = Math.floor(Date.now() / 1000) + expires_in
  const part = (value: object) => btoa(JSON.stringify(value)).replaceAll('=', '')
  const token = [{ alg: 'HS256', typ: 'JWT' }, { sub: id, exp: expires_at }].map(part).join('.')
  return {
    ...{ access_token: `${token}.c2ln`, token_type: 'bearer', refresh_token: `refresh-${id}` },
    ...{ expires_in, expires_at, user: { id, aud: 'authenticated', is_anonymous: true } },
  }
}

const json = (body: unknown, status = 200) => Response.json(body, { status })
const createServer = () => createSupabaseServer('https://pretend.supabase.test', 'sb_publishable_pretend')

beforeEach(() => {
  vi.useFakeTimers()
  files.clear()
  asked = []
  // The library uses the phone's storage only if this looks like a browser
  vi.stubGlobal('window', { addEventListener: () => undefined, removeEventListener: () => undefined })
  vi.stubGlobal('document', { visibilityState: 'visible' })
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => files.get(key) ?? null,
    setItem: (key: string, value: string) => void files.set(key, value),
    removeItem: (key: string) => void files.delete(key),
  })
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input)
    asked.push(`${init?.method ?? 'GET'} ${pathname}`)
    return answer(pathname)
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('the guest', () => {
  it('stays the same when the sign-in cannot be renewed for a moment', async () => {
    files.set(KEY, JSON.stringify(sessionOf('ann', -60)))
    answer = (path) => (path === '/auth/v1/signup' ? json(sessionOf('somebody-new')) : json({}, 503))
    const entered = createServer().enter().catch(() => 'failed')
    await vi.advanceTimersByTimeAsync(120_000)
    expect(await entered).toBe('failed')
    expect(asked).not.toContain('POST /auth/v1/signup')
    expect(files.get(KEY)).toContain('refresh-ann')
  })

  it('is deleted on the server and on the phone, and the next one is new', async () => {
    files.set(KEY, JSON.stringify(sessionOf('ann')))
    answer = (path) => {
      if (path === '/auth/v1/signup') return json(sessionOf('somebody-new'))
      return path === '/auth/v1/logout' ? json({ code: 403, error_code: 'user_not_found' }, 403) : json({ deleted: true })
    }
    const server = createServer()
    expect(await server.enter()).toBe('ann')
    await server.forget()
    expect(asked[0]).toBe('POST /functions/v1/game-action')
    expect(files.get(KEY)).toBeUndefined()
    expect(await server.enter()).toBe('somebody-new')
  })

  it('is kept when the server did not do it', async () => {
    files.set(KEY, JSON.stringify(sessionOf('ann')))
    answer = () => json({ error: 'server' }, 500)
    await expect(createServer().forget()).rejects.toThrow()
    expect(files.get(KEY)).toContain('refresh-ann')
  })

  it('needs no request when there never was one', async () => {
    await createServer().forget()
    expect(asked).toEqual([])
  })
})
