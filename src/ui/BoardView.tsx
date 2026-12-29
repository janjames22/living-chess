import { useEffect, useRef } from 'react'
import { startBoard, type BoardHandle } from '../board/startBoard'
import type { BoardSide } from '../core/boardSide'
import type { Game } from '../core/game'

/** The space the Phaser board fills. */
export function BoardView({ game, side }: { game: Game; side: BoardSide }) {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const parent = container.current
    if (!parent) return

    // In development React runs this effect twice. Starting Phaser one tick
    // later lets the first cleanup cancel the timer, so only one board is made.
    let board: BoardHandle | undefined
    const timer = window.setTimeout(() => {
      board = startBoard(parent, game, side)
    }, 0)

    return () => {
      window.clearTimeout(timer)
      board?.destroy()
    }
  }, [game, side])

  return <div ref={container} className="board" data-testid="board" />
}
