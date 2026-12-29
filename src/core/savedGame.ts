import type { BoardSide } from './boardSide'
import type { Game } from './game'
import { LEVELS, type Match, type Setup } from './match'
import { readMove, writeMove } from './moveEvent'

const KEY = 'living-chess/friend-game' // from before there was a bot. It now holds either kind of game
const VERSION = 1 // raise it when an older app's save can no longer be read

/** Games from before the bot came have no setup. They are between friends. */
interface SavedGame extends Partial<Setup> {
  version: number
  /** Every move in order, like "e2e4". */
  moves: string[]
  flips: boolean
}

/**
 * Brings back the last game on this phone, then saves after every change.
 *
 * Call it before the board starts, so the old moves are not acted out again.
 * A browser can refuse to store anything. The game then plays on unsaved.
 */
export function keepGame(
  game: Game,
  side: BoardSide,
  match: Match,
  openStorage: () => Storage = () => window.localStorage,
): void {
  try {
    restore(openStorage().getItem(KEY), game, side, match)
  } catch {
    // Nothing readable was saved. Keep the moves that did come back
  }

  const save = () => {
    const { rival, level, you } = match.getState()
    const saved: SavedGame = {
      version: VERSION,
      moves: game.getState().events.map(writeMove),
      flips: side.getState().flips,
      rival,
      level,
      you,
    }
    try {
      openStorage().setItem(KEY, JSON.stringify(saved))
    } catch {
      // Storage is full or switched off
    }
  }

  game.subscribe((state, before) => {
    if (state.events !== before.events) save()
  })
  side.subscribe((state, before) => {
    if (state.flips !== before.flips) save()
  })
  match.subscribe(save)
}

/** Plays the saved moves again, so chess.js also knows about repeated positions. */
function restore(text: string | null, game: Game, side: BoardSide, match: Match): void {
  if (!text) return

  const saved = JSON.parse(text) as SavedGame
  if (saved.version !== VERSION) return

  match.getState().seat({
    rival: saved.rival === 'bot' ? 'bot' : 'friend',
    level: LEVELS.find((level) => level === saved.level) ?? match.getState().level,
    you: saved.you === 'b' ? 'b' : 'w',
  })
  for (const move of saved.moves) {
    const { from, to, promotion } = readMove(move)
    if (!game.getState().play(from, to, promotion)) break
  }
  side.getState().setFlips(saved.flips === true) // after the moves, so the board turns at once
}
