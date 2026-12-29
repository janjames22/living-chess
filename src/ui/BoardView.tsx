import { useEffect, useRef } from 'react'
import { useStore } from 'zustand'
import { startBoard, type BoardHandle } from '../board/startBoard'
import type { BoardSide } from '../core/boardSide'
import type { Game } from '../core/game'
import type { Stage } from '../core/stage'

interface Props {
  game: Game
  side: BoardSide
  stage: Stage
}

/** The space the Phaser board fills. */
export function BoardView({ game, side, stage }: Props) {
  const acting = useStore(stage, (state) => state.acting)
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const parent = container.current
    if (!parent) return

    // In development React runs this effect twice. Starting Phaser one tick
    // later lets the first cleanup cancel the timer, so only one board is made.
    let board: BoardHandle | undefined
    const timer = window.setTimeout(() => {
      board = startBoard(parent, game, side, stage)
    }, 0)

    return () => {
      window.clearTimeout(timer)
      board?.destroy()
    }
  }, [game, side, stage])

  return <div ref={container} className="board" data-testid="board" data-acting={acting} />
}
