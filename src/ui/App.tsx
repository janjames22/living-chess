import { useStore } from 'zustand'
import type { BoardSide } from '../core/boardSide'
import type { Game } from '../core/game'
import { BoardView } from './BoardView'
import { CapturedTray } from './CapturedTray'
import { GameControls } from './GameControls'
import { GameStatus } from './GameStatus'
import { PromotionPicker } from './PromotionPicker'
import { ResultScreen } from './ResultScreen'

export default function App({ game, side }: { game: Game; side: BoardSide }) {
  const bottom = useStore(side, (state) => state.bottom)

  return (
    <main className="app">
      <header className="app-header">
        <h1>Living Chess</h1>
        <GameStatus game={game} />
      </header>
      <CapturedTray game={game} color="b" near={bottom === 'b'} />
      <BoardView game={game} side={side} />
      <CapturedTray game={game} color="w" near={bottom === 'w'} />
      <GameControls game={game} side={side} />
      <PromotionPicker game={game} />
      <ResultScreen game={game} />
    </main>
  )
}
