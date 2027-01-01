import { useId, useState } from 'react'
import { useStore } from 'zustand'
import { SPEEDS, type Speed, type Stage } from '../core/stage'
import type { Online } from '../online/onlineGame'
import { ArtIcon } from './ArtIcon'
import { DeleteData } from './DeleteData'
import { Dialog } from './Dialog'

const ABOUT: Record<Speed, { name: string; text: string }> = {
  full: { name: 'Full', text: 'Every scene, with a close-up of each fight' },
  quick: { name: 'Quick', text: 'The same scenes in half the time' },
  off: { name: 'Off', text: 'Pieces just slide' },
}

interface Props {
  stage: Stage
  /** Nothing when the app was built without a server. */
  online: Online | null
}

/** The button in the corner, and the window it opens. */
export function Settings({ stage, online }: Props) {
  const { choice, calm, choose, sound, setSound } = useStore(stage)
  const [open, setOpen] = useState<'settings' | 'delete' | null>(null)
  const group = useId()

  return (
    <>
      <button type="button" className="settings-button" aria-label="Settings" onClick={() => setOpen('settings')}>
        <ArtIcon name="settings" size={34}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M3 7h18M3 17h18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="9" cy="7" r="3.5" fill="currentColor" />
            <circle cx="15" cy="17" r="3.5" fill="currentColor" />
          </svg>
        </ArtIcon>
      </button>

      {open === 'settings' && (
        <Dialog title="Settings" onClose={() => setOpen(null)}>
          <fieldset className="choices">
            <legend>Animations</legend>
            {SPEEDS.map((speed) => (
              <label key={speed} className="choice">
                <input
                  type="radio"
                  name={group}
                  checked={choice === speed}
                  onChange={() => choose(speed)}
                />
                <span>
                  <b>{ABOUT[speed].name}</b>
                  <small>{ABOUT[speed].text}</small>
                </span>
              </label>
            ))}
          </fieldset>
          <p className="hint">
            {calm
              ? 'Your phone is set to reduce motion, so pieces just slide for now.'
              : 'Tap the board during a scene to skip it.'}
          </p>
          <fieldset className="choices">
            <legend>Sound</legend>
            <label className="choice">
              <input type="checkbox" checked={sound} onChange={() => setSound(!sound)} />
              <span>
                <b>Sound effects</b>
                <small>Steps, fights, and a warning in check</small>
              </span>
            </label>
          </fieldset>
          {online && (
            <button type="button" className="wide" onClick={() => setOpen('delete')}>
              Delete my online data
            </button>
          )}
          <div className="dialog-buttons">
            <button type="button" className="primary" onClick={() => setOpen(null)}>
              Done
            </button>
          </div>
        </Dialog>
      )}
      {open === 'delete' && online && <DeleteData online={online} onClose={() => setOpen(null)} />}
    </>
  )
}
