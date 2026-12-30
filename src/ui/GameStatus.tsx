import { useStore } from 'zustand'
import type { Game } from '../core/game'
import { yourSide, type Match } from '../core/match'
import { guestName } from '../online/guestName'
import type { Online, OnlineState } from '../online/onlineGame'
import { statusText } from './statusText'

interface Props {
  game: Game
  match: Match
}

/** Whose turn it is, or how the game ended. Screen readers read out each change. */
export function GameStatus({ game, match }: Props) {
  const state = useStore(game)
  const you = useStore(match, yourSide)
  const playsOnline = useStore(match, ({ rival }) => rival === 'online')

  return (
    <p className="status" role="status">
      {!state.result && <span className={`status-turn status-turn-${state.turn}`} />}
      {statusText(state, you, playsOnline ? 'Rival' : 'Bot')}
    </p>
  )
}

/** The same line for an online game, where the room can still be empty. */
export function OnlineStatus({ game, match, online }: Props & { online: Online }) {
  const waiting = useStore(online, ({ row }) => row?.status === 'waiting')
  if (!waiting) return <GameStatus game={game} match={match} />
  return (
    <p className="status" role="status">
      Waiting for a friend
    </p>
  )
}

/** The small line at the top: the game's name, or who you play online. */
export function OnlineTitle({ online }: { online: Online }) {
  return <h1>{useStore(online, titleText)}</h1>
}

function titleText({ row, you, connected }: OnlineState): string {
  if (!row) return 'Living Chess'
  if (!connected) return 'No connection. Trying again…'
  if (row.status === 'waiting') return `Room ${row.code}`

  const rivalId = you === 'w' ? row.black_id : row.white_id
  const name = rivalId ? guestName(rivalId) : 'A guest'
  const offers = row.draw_offered_by !== null && row.draw_offered_by !== you
  return offers ? `${name} offers a draw` : `You and ${name}`
}
