import type { Game } from '../core/game'
import { BoardView } from './BoardView'
import { CapturedTray } from './CapturedTray'
import { GameControls } from './GameControls'
import { GameStatus } from './GameStatus'
import { PromotionPicker } from './PromotionPicker'
import { ResultScreen } from './ResultScreen'

export default function App({ game }: { game: Game }) {
  return (
    <main className="app">
      <header className="app-header">
        <h1>Living Chess</h1>
        <GameStatus game={game} />
      </header>
      <CapturedTray game={game} color="b" />
      <BoardView game={game} />
      <CapturedTray game={game} color="w" />
      <GameControls game={game} />
      <PromotionPicker game={game} />
      <ResultScreen game={game} />
    </main>
  )
}
