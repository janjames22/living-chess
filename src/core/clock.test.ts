import { describe, expect, it } from 'vitest'
import { clockText, press, timeLeft, type Clock } from './clock'

const clock: Clock = { ms: { w: 60_000, b: 50_000 }, runs: 'w', since: 1000 }

describe('the clock', () => {
  it('runs for one side only, and never below zero', () => {
    expect(timeLeft(clock, 'w', 11_000)).toBe(50_000)
    expect(timeLeft(clock, 'b', 11_000)).toBe(50_000)
    expect(timeLeft(clock, 'w', 1e9)).toBe(0)
    expect(timeLeft(clock, 'w', 0)).toBe(60_000) // the phone's time is a little behind
  })

  it("starts the rival's time when it is pressed", () => {
    const pressed = press(clock, 3000, 11_000)
    expect(pressed).toEqual({ ms: { w: 53_000, b: 50_000 }, runs: 'b', since: 11_000 })
    const still: Clock = { ...clock, runs: null }
    expect(press(still, 3000, 11_000)).toEqual(still)
  })

  it.each([
    [600_000, '10:00'], [545_999, '9:05'], [20_000, '0:20'], [19_999, '0:19.9'], [7340, '0:07.3'], [0, '0:00.0'],
  ])('shows %i ms as %s', (ms, text) => {
    expect(clockText(ms)).toBe(text)
  })
})
