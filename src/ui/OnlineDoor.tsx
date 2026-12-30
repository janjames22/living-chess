import type { Color } from 'chess.js'
import { useState, type FormEvent } from 'react'
import { useStore } from 'zustand'
import { CODE_LENGTH, readCode, type ClockName } from '../../supabase/functions/game-action/protocol'
import type { Online } from '../online/onlineGame'
import { Choice } from './Choice'
import { COLOR_NAMES } from './pieceNames'
import { problemText } from './problemText'

const NO_CLOCK = 'none'

const ABOUT_CLOCK: Record<ClockName | typeof NO_CLOCK, { label: string; text: string }> = {
  none: { label: 'Off', text: 'No clock: take as long as you like.' },
  '5+3': { label: '5 min', text: '5 minutes each. Every move adds 3 seconds.' },
  '10+5': { label: '10 min', text: '10 minutes each. Every move adds 5 seconds.' },
  '15+10': { label: '15 min', text: '15 minutes each. Every move adds 10 seconds.' },
}
const CLOCK_CHOICES = [NO_CLOCK, '5+3', '10+5', '15+10'] as const

/** The part of the New game window for online play: open a room, or join a friend's. */
export function OnlineDoor({ online, onClose }: { online: Online; onClose: () => void }) {
  const { busy, problem, create, join } = useStore(online)
  const [color, setColor] = useState<Color>('w')
  const [clock, setClock] = useState<(typeof CLOCK_CHOICES)[number]>('10+5')
  const [text, setText] = useState('')
  const code = readCode(text)

  /** Closes the window once you have a seat. If not, the reason shows in it. */
  const enter = async (job: Promise<void>) => {
    await job
    if (online.getState().row) onClose()
  }
  const open = () => void enter(create(color, clock === NO_CLOCK ? undefined : clock))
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
      <Choice
        legend="Clock"
        options={CLOCK_CHOICES.map((value) => ({ value, label: ABOUT_CLOCK[value].label }))}
        value={clock}
        onChange={setClock}
      />
      <p className="hint">{ABOUT_CLOCK[clock].text}</p>
      {problem && (
        <p className="hint" role="alert">
          {problemText(problem)}
        </p>
      )}
      <div className="dialog-buttons">
        <button type="button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="primary" disabled={busy} onClick={open}>
          {busy ? 'One moment…' : 'Open a room'}
        </button>
      </div>
    </>
  )
}
