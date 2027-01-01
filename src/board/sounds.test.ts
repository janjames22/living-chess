import { describe, expect, it } from 'vitest'
import { render, SAMPLE_RATE, SOUNDS } from './sounds'

const loudest = (samples: Float32Array) => samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0)

describe.each(SOUNDS)('the sound %s', (sound) => {
  const samples = render(sound)

  it('can be heard, and never cracks', () => {
    expect(samples.every(Number.isFinite)).toBe(true)
    expect(loudest(samples)).toBeGreaterThan(0.25)
    expect(loudest(samples)).toBeLessThanOrEqual(0.95)
  })

  it('starts and ends in silence, so there is no click', () => {
    expect(Math.abs(samples[0])).toBeLessThan(0.05)
    expect(loudest(samples.slice(-10))).toBeLessThan(0.01)
  })

  it('is short', () => {
    expect(samples.length / SAMPLE_RATE).toBeLessThanOrEqual(2.2)
  })

  it('is the same every time', () => {
    expect(render(sound)).toEqual(samples)
  })
})
