import type { Color, PieceSymbol } from 'chess.js'

export const COLOR_NAMES: Record<Color, string> = { w: 'White', b: 'Black' }

export const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
}
