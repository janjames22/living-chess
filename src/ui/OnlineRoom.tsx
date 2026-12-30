import { useState } from 'react'
import { useStore } from 'zustand'
import type { Rival } from '../core/match'
import { isSearching, type Online } from '../online/onlineGame'
import { roomLink } from '../online/roomLink'
import { Dialog } from './Dialog'
import { EmoteButton } from './Emotes'
import { problemText } from './problemText'

interface Props {
  online: Online
  /** Opens the New game window, with this rival picked. */
  onNewGame: (rival?: Rival) => void
}

/** The buttons under the board during an online game. */
export function OnlineControls({ online, onNewGame }: Props) {
  const { row, you, busy, cancel, resign, offerDraw, acceptDraw } = useStore(online)
  const [open, setOpen] = useState<'code' | 'resign' | null>('code')
  if (!row) return null

  if (isSearching(row)) {
    const playBot = async () => {
      await cancel()
      if (!online.getState().row) onNewGame('bot')
    }
    return (
      <>
        <button type="button" disabled={busy} onClick={() => void cancel()}>
          Stop looking
        </button>
        <button type="button" disabled={busy} onClick={() => void playBot()}>
          Play the bot
        </button>
      </>
    )
  }
  if (row.status === 'waiting') {
    return (
      <>
        <button type="button" disabled={busy} onClick={() => void cancel()}>
          Close room
        </button>
        <button type="button" className="primary" onClick={() => setOpen('code')}>
          Invite
        </button>
        {open === 'code' && <Invitation code={row.code} onClose={() => setOpen(null)} />}
      </>
    )
  }
  if (row.status === 'finished') {
    return (
      <>
        <button type="button" onClick={() => onNewGame()}>
          New game
        </button>
        <EmoteButton online={online} />
      </>
    )
  }

  const offer = row.draw_offered_by
  return (
    <>
      {row.quick && row.ply < 2 ? (
        <button type="button" disabled={busy} onClick={() => void cancel()}>
          Cancel game
        </button>
      ) : (
        <button type="button" onClick={() => setOpen('resign')}>
          Give up
        </button>
      )}
      {offer && offer !== you ? (
        <button type="button" className="primary" disabled={busy} onClick={() => void acceptDraw()}>
          Accept draw
        </button>
      ) : (
        <button type="button" disabled={busy || offer === you} onClick={() => void offerDraw()}>
          {offer ? 'Draw offered' : 'Offer draw'}
        </button>
      )}
      <EmoteButton online={online} />
      {open === 'resign' && (
        <Dialog title="Give up this game?" onClose={() => setOpen(null)}>
          <p>Your rival wins.</p>
          <div className="dialog-buttons">
            <button type="button" onClick={() => setOpen(null)}>
              Keep playing
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                setOpen(null)
                void resign()
              }}
            >
              Give up
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

/** The room's code, and a link to send. */
function Invitation({ code, onClose }: { code: string; onClose: () => void }) {
  const [sent, setSent] = useState(false)
  const url = roomLink(code)

  const send = async () => {
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: 'Living Chess', text: `Play chess with me! Code: ${code}`, url })
      } else {
        await navigator.clipboard.writeText(url)
        setSent(true)
      }
    } catch {
      // The player closed the phone's share window, or the page may not copy. The code is on screen
    }
  }

  return (
    <Dialog title="Invite a friend" onClose={onClose}>
      <p>Your friend opens the link, or types this code:</p>
      <p className="code">{code}</p>
      <p className="hint">The game starts when your friend joins.</p>
      <div className="dialog-buttons">
        <button type="button" onClick={onClose}>
          See the board
        </button>
        <button type="button" className="primary" onClick={() => void send()}>
          {sent ? 'Link copied' : 'Send the link'}
        </button>
      </div>
    </Dialog>
  )
}

interface ProblemProps {
  online: Online
  /** The New game window is open. It shows problems itself. */
  asking: boolean
}

/** Says why something online did not work. */
export function OnlineProblem({ online, asking }: ProblemProps) {
  const { row, problem, forgetProblem, leave } = useStore(online)
  if (!problem || asking) return null

  const playing = row !== null && row.status !== 'finished'
  return (
    <Dialog title="Online game" onClose={forgetProblem}>
      <p>{problemText(problem)}</p>
      <div className="dialog-buttons">
        {playing && problem === 'no-connection' && (
          <button type="button" onClick={leave}>
            Leave the game
          </button>
        )}
        <button type="button" className="primary" onClick={forgetProblem}>
          OK
        </button>
      </div>
    </Dialog>
  )
}
