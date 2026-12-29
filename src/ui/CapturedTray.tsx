import type { Color } from 'chess.js'
import { useStore } from 'zustand'
import { capturedBy } from '../core/captured'
import type { Game } from '../core/game'
import { PieceIcon } from './PieceIcon'
import { COLOR_NAMES, PIECE_NAMES } from './pieceNames'

/** The pieces one side has taken, next to that side's edge of the board. */
export function CapturedTray({ game, color }: { game: Game; color: Color }) {
  const events = useStore(game, (state) => state.events)
  const pieces = capturedBy(color, events)
  const names = pieces.map((type) => PIECE_NAMES[type].toLowerCase()).join(', ')

  return (
    <div className="tray" role="img" aria-label={`Taken by ${COLOR_NAMES[color]}: ${names || 'nothing'}`}>
      {pieces.map((type, i) => (
        // Counted within its own kind, so a new piece doesn't redraw the others
        <PieceIcon
          key={`${type}${i - pieces.indexOf(type)}`}
          type={type}
          color={color === 'w' ? 'b' : 'w'}
          size={28}
        />
      ))}
    </div>
  )
}
