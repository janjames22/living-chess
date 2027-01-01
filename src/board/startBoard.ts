import Phaser from 'phaser'
import type { BoardSide } from '../core/boardSide'
import type { Game } from '../core/game'
import type { Stage } from '../core/stage'
import { BOARD_DRAWN, BoardScene } from './BoardScene'

export interface BoardHandle {
  destroy(): void
}

/**
 * Starts a Phaser board that shows `session`, inside `parent`, with `side`
 * saying who sits at the bottom and `stage` how fast scenes play. CSS must give `parent` a size.
 *
 * Phaser 4 has no resolution setting, and a canvas sized in CSS pixels looks
 * soft on phone screens. So the canvas holds one pixel per device pixel and is
 * shown at the parent's CSS size. Board code therefore works in device pixels.
 */
export function startBoard(
  parent: HTMLElement,
  session: Game,
  side: BoardSide,
  stage: Stage,
): BoardHandle {
  const start = measure(parent)

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    // Beside the board the backdrop in index.css shines through. On a phone the board and
    // its rim fill the canvas, and a solid one is a fifth faster to draw without a graphics chip
    transparent: start.width > start.height,
    backgroundColor: start.width > start.height ? undefined : '#141c36',
    banner: false,
    audio: { noAudio: true }, // soundPlayer.ts plays the sounds
    scale: {
      mode: Phaser.Scale.NONE,
      width: start.width,
      height: start.height,
      zoom: start.zoom,
    },
    scene: [new BoardScene(session, side, stage)],
  })

  // Lets the browser tests wait until the board is on screen
  game.events.on(BOARD_DRAWN, () => {
    parent.dataset.ready = 'true'
  })

  const observer = new ResizeObserver(() => {
    if (!game.isBooted) return

    const next = measure(parent)
    // Size first, then zoom: Phaser resets the canvas's CSS size only when the zoom changes
    if (next.width !== game.scale.width || next.height !== game.scale.height) {
      game.scale.resize(next.width, next.height)
    }
    if (next.zoom !== game.scale.zoom) {
      game.scale.setZoom(next.zoom)
    }
  })
  observer.observe(parent)

  return {
    destroy() {
      observer.disconnect()
      delete parent.dataset.ready
      game.destroy(true)
    },
  }
}

function measure(parent: HTMLElement): { width: number; height: number; zoom: number } {
  const ratio = window.devicePixelRatio || 1
  const box = parent.getBoundingClientRect()

  return {
    // Round down, so the canvas is never wider than its parent
    width: Math.max(1, Math.floor(box.width * ratio)),
    height: Math.max(1, Math.floor(box.height * ratio)),
    zoom: 1 / ratio,
  }
}
