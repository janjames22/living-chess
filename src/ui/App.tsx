import { useState } from 'react'
import { createGame } from '../core/game'
import { BoardView } from './BoardView'
import { GameStatus } from './GameStatus'

export default function App() {
  const [game] = useState(() => createGame())

  return (
    <main className="app">
      <header className="app-header">
        <h1>Living Chess</h1>
        <GameStatus game={game} />
      </header>
      <BoardView game={game} />
    </main>
  )
}
