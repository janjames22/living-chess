import type { Color } from 'chess.js'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Game, GameState } from './game'

/** A friend on this phone, the bot, or somebody on another phone. */
export type Rival = 'friend' | 'bot' | 'online'
export const LEVELS = [1, 2, 3, 4, 5] as const
export type Level = (typeof LEVELS)[number]

/** Who plays. Against a friend on this phone, `level` and `you` only remember the last bot game. */
export interface Setup {
  rival: Rival
  /** How strong the bot is, from 1 to 5. */
  level: Level
  /** The side the player on this phone has against the bot or online. */
  you: Color
}

export interface MatchState extends Setup {
  /** Gives everyone a seat, and leaves the moves alone. */
  seat(setup: Setup): void
  /** Starts a new game. */
  start(setup: Setup): void
  /** Takes back the last move. Against the bot: everything since your last turn. */
  undo(): void
}

export type Match = StoreApi<MatchState>

/** Knows who sits on each side of the board: this phone on both, or this phone and a rival. */
export function createMatch(game: Game): Match {
  return createStore<MatchState>()((set, get) => ({
    rival: 'friend',
    level: 2,
    you: 'w',

    seat({ rival, level, you }) {
      set({ rival, level, you })
      game.getState().giveTaps(rival === 'friend' ? 'both' : you)
    },

    start(setup) {
      get().seat(setup)
      game.getState().restart()
    },

    undo() {
      if (!canUndo(get(), game.getState())) return
      const { rival, you } = get()
      do game.getState().undo()
      while (rival === 'bot' && game.getState().turn !== you)
    },
  }))
}

/** There is a move to take back. Not the bot's very first move: it would only play again. Never online. */
export function canUndo({ rival, you }: Setup, { events }: Pick<GameState, 'events'>): boolean {
  if (rival === 'online') return false
  return rival === 'bot' ? events.some(({ color }) => color === you) : events.length > 0
}

/** The player's side against the bot or online, or nothing when two friends play. */
export function yourSide({ rival, you }: Setup): Color | undefined {
  return rival === 'friend' ? undefined : you
}
