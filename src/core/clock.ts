import type { Color } from 'chess.js'

/** Below this, a player is short of time: the clock turns red and the camera stays still. */
export const LOW_MS = 20_000

/** Both players' time, in the time of this phone. */
export interface Clock {
  /** What each side had left at `since`. */
  ms: Record<Color, number>
  /** The side whose time runs, if any. */
  runs: Color | null
  since: number
}

export function timeLeft({ ms, runs, since }: Clock, color: Color, now: number): number {
  return color === runs ? Math.max(0, ms[color] - Math.max(0, now - since)) : ms[color]
}

/** The clock after its running side has moved: some time comes back, and the rival's starts. */
export function press(clock: Clock, increment: number, now: number): Clock {
  const { runs } = clock
  if (!runs) return clock
  const ms = { ...clock.ms, [runs]: timeLeft(clock, runs, now) + increment }
  return { ms, runs: runs === 'w' ? 'b' : 'w', since: now }
}

/** Like 9:05, or 0:07.3 when time is short. Rounds down, so 0:00.0 means that it is over. */
export function clockText(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return ms < LOW_MS ? `${text}.${Math.floor((ms % 1000) / 100)}` : text
}
