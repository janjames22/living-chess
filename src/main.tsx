import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { sceneMs } from './board/choreographer'
import { createBoardSide } from './core/boardSide'
import { createGame } from './core/game'
import { keepGame } from './core/savedGame'
import './index.css'
import App from './ui/App'

const game = createGame()
const side = createBoardSide(game, sceneMs)
keepGame(game, side)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App game={game} side={side} />
  </StrictMode>,
)
