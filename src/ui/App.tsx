import { useState } from 'react'
import { useStore } from 'zustand'
import type { BoardSide } from '../core/boardSide'
import type { Game } from '../core/game'
import type { Match, Rival } from '../core/match'
import type { Stage } from '../core/stage'
import type { Online } from '../online/onlineGame'
import { BoardView } from './BoardView'
import { CapturedTray } from './CapturedTray'
import { GameControls } from './GameControls'
import { GameStatus, OnlineStatus, OnlineTitle } from './GameStatus'
import { NewGame } from './NewGame'
import { OnlineControls, OnlineProblem } from './OnlineRoom'
import { PromotionPicker } from './PromotionPicker'
import { ResultScreen } from './ResultScreen'
import { Settings } from './Settings'

interface Props {
  game: Game
  side: BoardSide
  stage: Stage
  match: Match
  /** Nothing when the app was built without a server. */
  online: Online | null
}

export default function App({ game, side, stage, match, online }: Props) {
  const bottom = useStore(side, (state) => state.bottom)
  const speed = useStore(stage, (state) => state.speed)
  const playsOnline = useStore(match, ({ rival }) => rival === 'online')
  const [asking, setAsking] = useState<{ first?: Rival } | null>(null)

  const askNewGame = (first?: Rival) => {
    // An online game that has ended makes room for the one this phone had before
    online?.getState().leave()
    online?.getState().forgetProblem()
    setAsking({ first })
  }

  return (
    <main className="app" data-speed={speed}>
      <header className="app-header">
        {online ? <OnlineTitle online={online} /> : <h1>Living Chess</h1>}
        {online ? (
          <OnlineStatus game={game} match={match} online={online} />
        ) : (
          <GameStatus game={game} match={match} />
        )}
        <Settings stage={stage} online={online} />
      </header>
      <CapturedTray game={game} color="b" near={bottom === 'b'} online={online} />
      <BoardView game={game} side={side} stage={stage} />
      <CapturedTray game={game} color="w" near={bottom === 'w'} online={online} />
      <div className="controls">
        {online && playsOnline ? (
          <OnlineControls online={online} onNewGame={askNewGame} />
        ) : (
          <GameControls game={game} side={side} match={match} onNewGame={() => askNewGame()} />
        )}
      </div>
      {asking && <NewGame game={game} match={match} online={online} first={asking.first} onClose={() => setAsking(null)} />}
      <PromotionPicker game={game} />
      <ResultScreen game={game} stage={stage} match={match} onNewGame={() => askNewGame()} />
      {online && <OnlineProblem online={online} asking={asking !== null} />}
    </main>
  )
}
