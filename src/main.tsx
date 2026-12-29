import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBoardSide } from './core/boardSide'
import { createGame } from './core/game'
import './index.css'
import App from './ui/App'

const game = createGame()
const side = createBoardSide(game)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App game={game} side={side} />
  </StrictMode>,
)
