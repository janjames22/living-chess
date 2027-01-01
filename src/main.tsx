import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { sceneMs } from './board/choreographer'
import { loadArt } from './board/paintedArt'
import { startSound } from './board/soundPlayer'
import { createBot } from './bot/bot'
import { seatBot } from './bot/seatBot'
import { createBoardSide } from './core/boardSide'
import { createGame } from './core/game'
import { createMatch } from './core/match'
import { keepGame } from './core/savedGame'
import { keepSettings } from './core/savedSettings'
import { createStage, followPhone } from './core/stage'
import './index.css'
import { createOnline } from './online/onlineGame'
import { followLinks } from './online/roomLink'
import { createSupabaseServer } from './online/supabaseServer'
import App from './ui/App'

const game = createGame()
const stage = createStage(game, sceneMs)
const match = createMatch(game)
const side = createBoardSide(game, stage, match)
followPhone(stage)
keepSettings(stage)
startSound(stage)
const reopen = keepGame(game, side, match)

// Without the first two settings, from the file .env, the app has only the friend and bot games
const {
  VITE_SUPABASE_URL: url,
  VITE_SUPABASE_PUBLISHABLE_KEY: key,
  VITE_SUPABASE_REGION: region,
} = import.meta.env
const online =
  url && key
    ? createOnline({ game, match, stage, reopen, server: createSupabaseServer(url, key, region) })
    : null
online?.getState().resume()
stage.getState().end() // the old moves are not acted out again
seatBot({ game, match, stage, bot: createBot() })

if (online) {
  followLinks((code) => void online.getState().join(code))
  // A phone cuts the connection of an app that is not on screen, so catch up afterwards
  document.addEventListener('visibilitychange', () => {
    online.getState().setHere(!document.hidden)
  })
  window.addEventListener('online', () => online.getState().refresh())
}

await loadArt() // the pictures are ready before the board opens, and nothing loads later

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App game={game} side={side} stage={stage} match={match} online={online} />
  </StrictMode>,
)
