import { useStore } from 'zustand'
import type { BoardSide } from '../core/boardSide'
import type { Game } from '../core/game'
import type { Match } from '../core/match'
import type { Stage } from '../core/stage'
import { BoardView } from './BoardView'
import { CapturedTray } from './CapturedTray'
import { GameControls } from './GameControls'
import { GameStatus } from './GameStatus'
import { PromotionPicker } from './PromotionPicker'
import { ResultScreen } from './ResultScreen'
import { Settings } from './Settings'

interface Props {
  game: Game
  side: BoardSide
  stage: Stage
  match: Match
}

export default function App({ game, side, stage, match }: Props) {
  const bottom = useStore(side, (state) => state.bottom)
  const speed = useStore(stage, (state) => state.speed)

  return (
    <main className="app" data-speed={speed}>
      <header className="app-header">
        <h1>Living Chess</h1>
        <GameStatus game={game} match={match} />
        <Settings stage={stage} />
      </header>
      <CapturedTray game={game} color="b" near={bottom === 'b'} />
      <BoardView game={game} side={side} stage={stage} />
      <CapturedTray game={game} color="w" near={bottom === 'w'} />
      <GameControls game={game} side={side} match={match} />
      <PromotionPicker game={game} />
      <ResultScreen game={game} stage={stage} match={match} />
    </main>
  )
}
