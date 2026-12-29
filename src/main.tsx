import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { sceneMs } from './board/choreographer'
import { createBoardSide } from './core/boardSide'
import { createGame } from './core/game'
import { keepGame } from './core/savedGame'
import { keepSettings } from './core/savedSettings'
import { createStage, followPhone } from './core/stage'
import './index.css'
import App from './ui/App'

const game = createGame()
const stage = createStage(game, sceneMs)
const side = createBoardSide(game, stage)
followPhone(stage)
keepSettings(stage)
keepGame(game, side)
stage.getState().end() // the old moves are not acted out again

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App game={game} side={side} stage={stage} />
  </StrictMode>,
)
