import { useState } from 'react'
import { useStore } from 'zustand'
import type { Game } from '../core/game'
import { LEVELS, type Level, type Match, type Rival, type Setup } from '../core/match'
import type { Online } from '../online/onlineGame'
import { ArtIcon } from './ArtIcon'
import { Choice } from './Choice'
import { Dialog } from './Dialog'
import { OnlineDoor } from './OnlineDoor'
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
  online: Online | null
  /** Picked already, whatever was played last. */
  first?: Rival
  onClose: () => void
}

/** Asks who you want to play. Nothing changes until you press Start. */
export function NewGame({ game, match, online, first, onClose }: Props) {
  const playing = useStore(game, ({ events, result }) => events.length > 0 && !result)
  const [setup, setSetup] = useState<Setup>(() => {
    const { rival, level, you } = match.getState()
    return { rival: first ?? rival, level, you }
  })
  const change = (part: Partial<Setup>) => setSetup({ ...setup, ...part })
  const { name, text } = ABOUT_LEVEL[setup.level]

  return (
    <Dialog title="New game" onClose={onClose}>
      {playing && setup.rival !== 'online' && <p>The game you are playing will be lost.</p>}

      <Choice
        legend="Play against"
        options={[
          { value: 'friend' as const, label: <><ArtIcon name="friend" size={36} />A friend</> },
          ...(online ? [{ value: 'online' as const, label: <><ArtIcon name="online" size={36} />Online</> }] : []),
          { value: 'bot' as const, label: <><ArtIcon name="bot" size={36} />The bot</> },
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
        setup.rival === 'friend' && <p className="hint">You take turns on this phone.</p>
      )}
      {setup.rival === 'online' && online ? (
        <OnlineDoor online={online} onClose={onClose} />
      ) : (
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
      )}
    </Dialog>
  )
}
