import type { Color, PieceSymbol } from 'chess.js'
import { useLayoutEffect, useRef } from 'react'
import { drawPiece } from '../board/pieceArt'

const SHARPNESS = 3 // canvas pixels per CSS pixel, enough for any phone

interface Props {
  type: PieceSymbol
  color: Color
  /** Width and height in CSS pixels. */
  size: number
}

/** A small picture of a piece, drawn the same way as on the board. */
export function PieceIcon({ type, color, size }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pixels = size * SHARPNESS

  // Draws before the screen is shown, so the icon never flashes empty
  useLayoutEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context) return

    context.clearRect(0, 0, pixels, pixels)
    drawPiece(context, type, color, pixels)
  }, [type, color, pixels])

  return (
    <canvas
      ref={canvas}
      className="piece-icon"
      width={pixels}
      height={pixels}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  )
}
