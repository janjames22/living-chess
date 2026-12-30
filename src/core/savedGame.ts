import type { BoardSide } from './boardSide'
import type { Game } from './game'
import { LEVELS, type Match, type Setup } from './match'
import { writeMove } from './moveEvent'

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
 *
 * An online game is not saved here (see src/online/onlineGame.ts). The game that
 * was going on before it stays saved, and the function this returns brings it back.
 */
export function keepGame(
  game: Game,
  side: BoardSide,
  match: Match,
  openStorage: () => Storage = () => window.localStorage,
): () => void {
  const reopen = () => {
    let text: string | null = null
    try {
      text = openStorage().getItem(KEY)
    } catch {
      // Storage is switched off
    }
    restore(readSaved(text), game, side, match)
  }
  reopen()

  const save = () => {
    const { rival, level, you } = match.getState()
    if (rival === 'online') return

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
  return reopen
}

/** Nothing if there is no saved game, or if this version can't read it. */
function readSaved(text: string | null): SavedGame | null {
  try {
    const saved = JSON.parse(text ?? 'null') as SavedGame | null
    return saved?.version === VERSION && Array.isArray(saved.moves) ? saved : null
  } catch {
    return null
  }
}

/** Plays the saved moves again, so chess.js also knows about repeated positions. */
function restore(saved: SavedGame | null, game: Game, side: BoardSide, match: Match): void {
  // The moves come first: the new seats would save whatever game is on the board
  game.getState().load(saved?.moves ?? [])
  match.getState().seat({
    rival: saved?.rival === 'bot' ? 'bot' : 'friend',
    level: LEVELS.find((level) => level === saved?.level) ?? match.getState().level,
    you: saved?.you === 'b' ? 'b' : 'w',
  })
  side.getState().setFlips(saved?.flips === true) // after the moves, so the board turns at once
}
