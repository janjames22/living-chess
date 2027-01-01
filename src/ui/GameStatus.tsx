import type { Color } from 'chess.js'
import { useStore } from 'zustand'
import type { GameRow } from '../../supabase/functions/game-action/protocol'
import type { Game } from '../core/game'
import { yourSide, type Match } from '../core/match'
import { guestName } from '../online/guestName'
import { isSearching, type Online, type OnlineState } from '../online/onlineGame'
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
  const searching = useStore(online, ({ row }) => row !== null && isSearching(row))
  if (!waiting) return <GameStatus game={game} match={match} />
  return (
    <p className="status" role="status">
      {searching ? 'Looking for a rival' : 'Waiting for a friend'}
    </p>
  )
}

/** The small line at the top: the game's name, or who you play online. */
export function OnlineTitle({ online }: { online: Online }) {
  const text = useStore(online, titleText)
  const matters = useStore(online, isNews)
  return <h1 className={matters ? 'news' : undefined}>{text}</h1>
}

/** The title says something that the player should notice. */
function isNews({ row, you, connected, rivalAway }: OnlineState): boolean {
  return row !== null && (!connected || offersDraw(row, you) || rivalAway)
}

function offersDraw(row: GameRow, you: Color): boolean {
  return row.draw_offered_by !== null && row.draw_offered_by !== you
}

function titleText({ row, you, connected, rivalAway }: OnlineState): string {
  if (!row) return 'Living Chess'
  if (!connected) return 'No connection. Trying again…'
  if (isSearching(row)) return 'Keep the game open'
  if (row.status === 'waiting') return `Room ${row.code}`

  const rivalId = you === 'w' ? row.black_id : row.white_id
  const name = rivalId ? guestName(rivalId) : 'a guest' // who has deleted their data
  if (offersDraw(row, you)) return `${name} offers a draw`
  return rivalAway ? `${name} is away` : `You and ${name}`
}
