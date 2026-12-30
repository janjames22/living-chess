import type { Color } from 'chess.js'
import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { clockText, LOW_MS, timeLeft } from '../core/clock'
import type { Online } from '../online/onlineGame'
import { COLOR_NAMES } from './pieceNames'

const TICK_MS = 100

/** One player's time, next to the pieces they have taken. Nothing in a game without clocks. */
export function ClockFace({ online, color }: { online: Online; color: Color }) {
  const clock = useStore(online, (state) => state.clock)
  const [now, setNow] = useState(() => Date.now())
  const runs = clock?.runs === color

  useEffect(() => {
    if (!runs) return
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS)
    return () => window.clearInterval(timer)
  }, [runs])

  if (!clock) return null
  const left = timeLeft(clock, color, now)
  const classes = ['clock', runs && 'runs', left < LOW_MS && 'low'].filter(Boolean).join(' ')
  return (
    <div className={classes} role="timer" aria-label={`${COLOR_NAMES[color]}'s time`}>
      {clockText(left)}
    </div>
  )
}
