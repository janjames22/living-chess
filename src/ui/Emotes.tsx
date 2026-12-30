import type { Color } from 'chess.js'
import { useState } from 'react'
import { useStore } from 'zustand'
import { EMOTE_NAMES, EMOTES } from '../online/emotes'
import type { Online } from '../online/onlineGame'
import { Dialog } from './Dialog'

/** Opens the six things to say. Only while the rival can hear them. */
export function EmoteButton({ online }: { online: Online }) {
  const { you, said, canSay, say, muted, mute } = useStore(online)
  const [open, setOpen] = useState(false)
  if (!canSay) return null

  return (
    <>
      <button
        type="button"
        className="emote-button"
        aria-label="Say something"
        onClick={() => setOpen(true)}
      >
        💬
      </button>
      {open && (
        <Dialog title="Say something" onClose={() => setOpen(false)}>
          <div className="emotes">
            {EMOTE_NAMES.map((name) => (
              <button
                key={name}
                type="button"
                disabled={said[you] !== null}
                onClick={() => {
                  setOpen(false)
                  void say(name)
                }}
              >
                <span aria-hidden="true">{EMOTES[name].face}</span>
                {EMOTES[name].text}
              </button>
            ))}
          </div>
          <div className="dialog-buttons">
            <button type="button" onClick={() => mute(!muted)}>
              {muted ? 'Unmute rival' : 'Mute rival'}
            </button>
            <button type="button" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

/** What one player has just said, on their side of the board. */
export function SpeechBubble({ online, color }: { online: Online; color: Color }) {
  const emote = useStore(online, ({ said }) => said[color])
  // The empty box is always there, or screen readers would miss the first words in it
  return (
    <div className="speech" aria-live="polite">
      {emote && (
        <p key={emote}>
          <span aria-hidden="true">{EMOTES[emote].face}</span> {EMOTES[emote].text}
        </p>
      )}
    </div>
  )
}
