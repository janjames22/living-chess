import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createGame } from './core/game'
import './index.css'
import App from './ui/App'

const game = createGame()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App game={game} />
  </StrictMode>,
)
