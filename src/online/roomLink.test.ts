import { afterEach, describe, expect, it, vi } from 'vitest'
import { guestName } from './guestName'
import { codeInLink, roomLink } from './roomLink'

describe('a room link', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('opens the game on the web when it is sent from the Android app', () => {
    vi.stubEnv('VITE_WEB_ADDRESS', 'https://example.org/living-chess/')
    vi.stubGlobal('window', { location: { href: 'https://localhost/' } })
    expect(roomLink('ABC234')).toBe('https://example.org/living-chess/#join=ABC234')
    vi.unstubAllGlobals()
  })

  it('opens the app where it is, also in a sub-folder', () => {
    const link = roomLink('ABC234', 'https://example.org/living-chess/?x=1#old')
    expect(link).toBe('https://example.org/living-chess/#join=ABC234')
    expect(codeInLink(new URL(link).hash)).toBe('ABC234')
  })

  it.each(['', '#join=', '#join=ABC10O', '#join=ABC2345', '#other'])('is not %j', (hash) => {
    expect(codeInLink(hash)).toBeNull()
  })
})

describe('a guest', () => {
  it('has the same name every time, and seldom the same as another', () => {
    expect(guestName('a')).toBe(guestName('a'))
    const names = Array.from({ length: 200 }, () => guestName(crypto.randomUUID()))
    for (const name of names) expect(name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+ \d\d$/)
    expect(new Set(names).size).toBeGreaterThan(180)
  })
})
