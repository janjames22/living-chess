import { SPEEDS, type Speed, type Stage } from './stage'

const KEY = 'living-chess/settings'

/** Brings back the settings on this phone, then saves every change. Works without storage too. */
export function keepSettings(
  stage: Stage,
  openStorage: () => Storage = () => window.localStorage,
): void {
  try {
    const saved = JSON.parse(openStorage().getItem(KEY) ?? '{}') as { speed?: Speed; sound?: boolean }
    if (saved.speed && SPEEDS.includes(saved.speed)) stage.getState().choose(saved.speed)
    if (typeof saved.sound === 'boolean') stage.getState().setSound(saved.sound)
  } catch {
    // Nothing readable was saved
  }

  stage.subscribe(({ choice, sound }, before) => {
    if (choice === before.choice && sound === before.sound) return
    try {
      openStorage().setItem(KEY, JSON.stringify({ speed: choice, sound }))
    } catch {
      // Storage is full or switched off
    }
  })
}
