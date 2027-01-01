import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGame } from './game'
import { keepSettings } from './savedSettings'
import { createStage, followPhone, type Speed } from './stage'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const LENGTH: Record<Speed, number> = { full: 1000, quick: 500, off: 250 }

function setUp() {
  const game = createGame()
  const stage = createStage(game, (_event, speed, back) => (back ? 100 : LENGTH[speed]))
  const { play, undo, restart } = game.getState()
  return { stage, play, undo, restart, acting: () => stage.getState().acting }
}

describe('the stage', () => {
  it.each(['full', 'quick', 'off'] as const)('acts for as long as a scene takes: %s', (speed) => {
    const { stage, play, acting } = setUp()
    stage.getState().choose(speed)
    play('e2', 'e4')
    vi.advanceTimersByTime(LENGTH[speed] - 1)
    expect(acting()).toBe(true)
    vi.advanceTimersByTime(1)
    expect(acting()).toBe(false)
  })

  it('counts again from a newer move', () => {
    const { play, acting } = setUp()
    play('e2', 'e4')
    vi.advanceTimersByTime(900)
    play('e7', 'e5')
    vi.advanceTimersByTime(900)
    expect(acting()).toBe(true)
    vi.advanceTimersByTime(100)
    expect(acting()).toBe(false)
  })

  it('ends at once when it is skipped, and the old scene does not end the next one', () => {
    const { stage, play, acting } = setUp()
    play('e2', 'e4')
    vi.advanceTimersByTime(300)
    stage.getState().end()
    expect(acting()).toBe(false)
    play('e7', 'e5')
    vi.advanceTimersByTime(800)
    expect(acting()).toBe(true)
  })

  it('acts out an undo, but jumps to a new game', () => {
    const { play, undo, restart, acting } = setUp()
    play('e2', 'e4')
    play('e7', 'e5')
    undo()
    vi.advanceTimersByTime(99)
    expect(acting()).toBe(true)
    vi.advanceTimersByTime(1)
    expect(acting()).toBe(false)

    play('d7', 'd5')
    restart()
    expect(acting()).toBe(false)
  })

  it('keeps to the phone, and remembers the choice for later', () => {
    const { stage } = setUp()
    let changed = () => {}
    const phone = { matches: true, addEventListener: (_: string, listener: () => void) => (changed = listener) }
    stage.getState().choose('quick')
    followPhone(stage, phone as unknown as MediaQueryList)
    expect(stage.getState()).toMatchObject({ speed: 'off', choice: 'quick' })
    stage.getState().choose('full')
    expect(stage.getState().speed).toBe('off')

    phone.matches = false
    changed()
    expect(stage.getState().speed).toBe('full')
  })
})

describe('saved settings', () => {
  const storageWith = (text: string | null) => {
    let saved = text
    return { getItem: () => saved, setItem: (_: string, value: string) => (saved = value) } as unknown as Storage
  }

  it('come back', () => {
    const storage = storageWith(null)
    const first = setUp().stage
    keepSettings(first, () => storage)
    expect(first.getState().speed).toBe('full')
    expect(first.getState().sound).toBe(true)
    first.getState().choose('quick')
    first.getState().setSound(false)

    const second = setUp().stage
    keepSettings(second, () => storage)
    expect(second.getState()).toMatchObject({ speed: 'quick', sound: false })
  })

  it('keep the speed from before there was sound', () => {
    const { stage } = setUp()
    keepSettings(stage, () => storageWith('{"speed":"quick"}'))
    expect(stage.getState()).toMatchObject({ speed: 'quick', sound: true })
  })

  it.each(['', 'not json', 'null', '{}', '{"speed":"warp"}'])('fall back to Full from %j', (text) => {
    const { stage } = setUp()
    keepSettings(stage, () => storageWith(text))
    expect(stage.getState().speed).toBe('full')
  })

  it('still work when the phone stores nothing', () => {
    const { stage } = setUp()
    keepSettings(stage, () => {
      throw new Error('storage is off')
    })
    stage.getState().choose('off')
    expect(stage.getState().speed).toBe('off')
  })
})
