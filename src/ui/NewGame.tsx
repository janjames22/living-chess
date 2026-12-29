import { useId, useState, type ReactNode } from 'react'
import { useStore } from 'zustand'
import type { Game } from '../core/game'
import { LEVELS, type Level, type Match, type Setup } from '../core/match'
import { Dialog } from './Dialog'
import { COLOR_NAMES } from './pieceNames'

const ABOUT_LEVEL: Record<Level, { name: string; text: string }> = {
  1: { name: 'Beginner', text: 'makes many mistakes' },
  2: { name: 'Easy', text: 'good for new players' },
  3: { name: 'Medium', text: 'sees simple threats' },
  4: { name: 'Hard', text: 'plans a few moves ahead' },
  5: { name: 'Expert', text: 'the strongest, and the slowest' },
}

interface Props {
  game: Game
  match: Match
  onClose: () => void
}

/** Asks who you want to play. Nothing changes until you press Start. */
export function NewGame({ game, match, onClose }: Props) {
  const playing = useStore(game, ({ events, result }) => events.length > 0 && !result)
  const [setup, setSetup] = useState<Setup>(() => {
    const { rival, level, you } = match.getState()
    return { rival, level, you }
  })
  const change = (part: Partial<Setup>) => setSetup({ ...setup, ...part })
  const { name, text } = ABOUT_LEVEL[setup.level]

  return (
    <Dialog title="New game" onClose={onClose}>
      {playing && <p>The game you are playing will be lost.</p>}

      <Choice
        legend="Play against"
        options={[
          { value: 'friend', label: 'A friend' },
          { value: 'bot', label: 'The bot' },
        ]}
        value={setup.rival}
        onChange={(rival) => change({ rival })}
      />
      {setup.rival === 'bot' ? (
        <>
          <Choice
            legend="Level"
            options={LEVELS.map((level) => ({
              value: level,
              label: level,
              name: `${level}, ${ABOUT_LEVEL[level].name}`,
            }))}
            value={setup.level}
            onChange={(level) => change({ level })}
          />
          <p className="hint">
            <b>{name}</b>: {text}
          </p>
          <Choice
            legend="You play"
            options={(['w', 'b'] as const).map((color) => ({ value: color, label: COLOR_NAMES[color] }))}
            value={setup.you}
            onChange={(you) => change({ you })}
          />
        </>
      ) : (
        <p className="hint">You take turns on this phone.</p>
      )}

      <div className="dialog-buttons">
        <button type="button" onClick={onClose}>
          {playing ? 'Keep playing' : 'Cancel'}
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            match.getState().start(setup)
            onClose()
          }}
        >
          Start
        </button>
      </div>
    </Dialog>
  )
}

interface ChoiceProps<T> {
  legend: string
  /** `name` is what a screen reader says, if the label is not enough. */
  options: { value: T; label: ReactNode; name?: string }[]
  value: T
  onChange: (value: T) => void
}

/** A row of buttons of which one is on. */
function Choice<T extends string | number>({ legend, options, value, onChange }: ChoiceProps<T>) {
  const group = useId()

  return (
    <fieldset className="choices">
      <legend>{legend}</legend>
      <div className="segments">
        {options.map((option) => (
          <label key={option.value} className="segment">
            <input
              type="radio"
              name={group}
              aria-label={option.name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
