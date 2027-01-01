import { useState } from 'react'
import { useStore } from 'zustand'
import type { Online } from '../online/onlineGame'
import { Dialog } from './Dialog'
import { problemText } from './problemText'

/** Asks once more, deletes the player's online data, and says whether it worked. */
export function DeleteData({ online, onClose }: { online: Online; onClose: () => void }) {
  const { busy, deleteMe } = useStore(online)
  const [answer, setAnswer] = useState<'deleted' | 'failed' | null>(null)

  if (answer === 'deleted') {
    return (
      <Dialog title="Your online data is deleted" onClose={onClose}>
        <p>If you play online again, you get a new guest name.</p>
        <div className="dialog-buttons">
          <button type="button" className="primary" onClick={onClose}>
            Done
          </button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog title="Delete your online data?" onClose={onClose}>
      <p>
        This deletes your guest name and takes you out of every online game. If you are playing one now, you give
        it up.
      </p>
      <p className="hint">
        You can't undo this. Your settings, and your game with a friend here or the bot, are only on this phone.
        They stay.
      </p>
      {answer === 'failed' && (
        <p className="hint" role="alert">
          {problemText('no-connection')}
        </p>
      )}
      <div className="dialog-buttons">
        <button type="button" onClick={onClose}>
          Keep it
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={async () => setAnswer((await deleteMe()) ? 'deleted' : 'failed')}
        >
          {busy ? 'One moment…' : 'Delete'}
        </button>
      </div>
    </Dialog>
  )
}
