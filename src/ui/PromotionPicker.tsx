import { useStore } from 'zustand'
import type { Game } from '../core/game'
import { Dialog } from './Dialog'
import { PieceIcon } from './PieceIcon'
import { PIECE_NAMES } from './pieceNames'

/** Asks what a pawn becomes when it reaches the last row. Closing it puts the pawn back. */
export function PromotionPicker({ game }: { game: Game }) {
  const { promoting, turn, promote, putDown } = useStore(game)
  if (!promoting) return null

  return (
    <Dialog title="Your pawn becomes a…" onClose={putDown}>
      <div className="picker">
        {(['q', 'r', 'b', 'n'] as const).map((type) => (
          <button key={type} type="button" onClick={() => promote(type)}>
            <PieceIcon type={type} color={turn} size={56} />
            {PIECE_NAMES[type]}
          </button>
        ))}
      </div>
    </Dialog>
  )
}
