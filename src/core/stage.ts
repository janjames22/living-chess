import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Game } from './game'
import type { MoveEvent } from './moveEvent'

/** Full scenes, scenes in half the time without the close-up, or pieces that only slide. */
export type Speed = 'full' | 'quick' | 'off'
export const SPEEDS: readonly Speed[] = ['full', 'quick', 'off']

/** How long the board takes to act out a move, or to take it back. */
export type SceneMs = (event: MoveEvent, speed: Speed, back: boolean) => number

export interface StageState {
  /** What the player picked. */
  choice: Speed
  /** The phone is set to reduce motion. */
  calm: boolean
  /** What the board does: the player's choice, unless the phone asks for calm. */
  speed: Speed
  /** The board is still acting out the last move. The game itself never waits for this. */
  acting: boolean
  choose(choice: Speed): void
  setCalm(calm: boolean): void
  /** The scene is over, or the player skipped it. */
  end(): void
}

export type Stage = StoreApi<StageState>

/**
 * Knows when the board is acting, for everything that waits until a move has
 * been seen: the board that turns around and the result screen.
 */
export function createStage(game: Game, sceneMs: SceneMs): Stage {
  let timer: ReturnType<typeof setTimeout> | undefined

  const stage = createStore<StageState>()((set, get) => ({
    choice: 'full',
    calm: false,
    speed: 'full',
    acting: false,
    choose: (choice) => set({ choice, speed: get().calm ? 'off' : choice }),
    setCalm: (calm) => set({ calm, speed: calm ? 'off' : get().choice }),
    end() {
      clearTimeout(timer)
      if (get().acting) set({ acting: false })
    },
  }))

  game.subscribe(({ events }, { events: before }) => {
    if (events === before) return

    const { speed, end } = stage.getState()
    const added = events.length - before.length
    // The same rule as the board: it acts out one step, and jumps to anything else
    if (added !== 1 && added !== -1) return end()

    const back = added === -1
    const event = back ? before[before.length - 1] : events[events.length - 1]
    clearTimeout(timer)
    timer = setTimeout(end, sceneMs(event, speed, back))
    stage.setState({ acting: true })
  })

  return stage
}

/** Keeps to the phone's own reduced-motion setting, also when it changes. */
export function followPhone(
  stage: Stage,
  query = window.matchMedia('(prefers-reduced-motion: reduce)'),
): void {
  stage.getState().setCalm(query.matches)
  query.addEventListener('change', () => stage.getState().setCalm(query.matches))
}
