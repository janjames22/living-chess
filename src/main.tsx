import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { sceneMs } from './board/choreographer'
import { createBot } from './bot/bot'
import { seatBot } from './bot/seatBot'
import { createBoardSide } from './core/boardSide'
import { createGame } from './core/game'
import { createMatch } from './core/match'
import { keepGame } from './core/savedGame'
import { keepSettings } from './core/savedSettings'
import { createStage, followPhone } from './core/stage'
import './index.css'
import App from './ui/App'

const game = createGame()
const stage = createStage(game, sceneMs)
const match = createMatch(game)
const side = createBoardSide(game, stage, match)
followPhone(stage)
keepSettings(stage)
keepGame(game, side, match)
stage.getState().end() // the old moves are not acted out again
seatBot({ game, match, stage, bot: createBot() })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App game={game} side={side} stage={stage} match={match} />
  </StrictMode>,
)
