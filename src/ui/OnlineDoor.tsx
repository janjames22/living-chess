import type { Color } from 'chess.js'
import { useState, type FormEvent } from 'react'
import { useStore } from 'zustand'
import { CODE_LENGTH, readCode } from '../../supabase/functions/game-action/protocol'
import type { Online } from '../online/onlineGame'
import { Choice } from './Choice'
import { COLOR_NAMES } from './pieceNames'
import { problemText } from './problemText'

/** The part of the New game window for online play: open a room, or join a friend's. */
export function OnlineDoor({ online, onClose }: { online: Online; onClose: () => void }) {
  const { busy, problem, create, join } = useStore(online)
  const [color, setColor] = useState<Color>('w')
  const [text, setText] = useState('')
  const code = readCode(text)

  /** Closes the window once you have a seat. If not, the reason shows in it. */
  const enter = async (job: Promise<void>) => {
    await job
    if (online.getState().row) onClose()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (code) void enter(join(code))
  }

  return (
    <>
      <form className="join" onSubmit={submit}>
        <input
          aria-label="Your friend's code"
          placeholder="Friend's code"
          value={text}
          maxLength={CODE_LENGTH + 2}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => setText(event.target.value.toUpperCase())}
        />
        <button type="submit" disabled={!code || busy}>
          Join
        </button>
      </form>
      <Choice
        legend="Or open a room and play"
        options={(['w', 'b'] as const).map((value) => ({ value, label: COLOR_NAMES[value] }))}
        value={color}
        onChange={setColor}
      />
      {problem && (
        <p className="hint" role="alert">
          {problemText(problem)}
        </p>
      )}
      <div className="dialog-buttons">
        <button type="button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="primary" disabled={busy} onClick={() => void enter(create(color))}>
          {busy ? 'One moment…' : 'Open a room'}
        </button>
      </div>
    </>
  )
}
