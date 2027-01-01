import type { Stage } from '../core/stage'
import { render, SAMPLE_RATE, SOUNDS, varies, type Sound } from './sounds'

// Plays the sounds. A browser allows none before the first tap, so that tap wakes the speaker.

const WAKING = ['pointerup', 'touchend', 'keydown'] as const // not every phone accepts the same one
const MOST_AT_ONCE = 12

const ready = new Map<Sound, AudioBuffer>()
let speaker: AudioContext | null = null
let isOn = () => false
let playing = 0

/** Gets everything ready. Call it once. */
export function startSound(stage: Stage): void {
  if (typeof AudioContext === 'undefined') return // the game is fine without
  isOn = () => stage.getState().sound

  prepare([...SOUNDS])
  for (const event of WAKING) window.addEventListener(event, wake, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => {
    // An online rival may move while the player is in another app
    if (document.hidden) void speaker?.suspend().catch(() => undefined)
    else wake()
  })
}

/** Plays a sound, if the player wants any and the phone allows it. Never late: a sound that can't play now is left out. */
export function playSound(sound: Sound): void {
  if (!isOn() || speaker?.state !== 'running' || playing >= MOST_AT_ONCE) return

  const source = speaker.createBufferSource()
  source.buffer = bufferOf(sound)
  if (varies(sound)) source.playbackRate.value = 0.94 + Math.random() * 0.12
  source.connect(speaker.destination)
  source.onended = () => playing--
  playing++
  source.start()
}

function wake(): void {
  if (!isOn() || document.hidden) return
  if (!speaker) {
    // On an iPhone: leave the player's music on, and keep quiet when the phone is on silent
    const { audioSession } = navigator as { audioSession?: { type: string } }
    if (audioSession) audioSession.type = 'ambient'
    speaker = new AudioContext({ latencyHint: 'interactive' })
  }
  // Also after a phone call, which stops it
  if (speaker.state !== 'running') void speaker.resume().catch(() => undefined)
}

/** Works the sounds out one by one, so that the screen never waits for them. */
function prepare([next, ...rest]: Sound[]): void {
  if (!next) return
  setTimeout(() => {
    bufferOf(next)
    prepare(rest)
  })
}

function bufferOf(sound: Sound): AudioBuffer {
  let buffer = ready.get(sound)
  if (!buffer) {
    const samples = render(sound)
    buffer = new AudioBuffer({ length: samples.length, sampleRate: SAMPLE_RATE })
    buffer.copyToChannel(samples, 0)
    ready.set(sound, buffer)
  }
  return buffer
}
