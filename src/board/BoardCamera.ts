import type Phaser from 'phaser'
import type { BoardLayout } from './layout'

const CLOSE_UP = 1.6
const EDGE = 0.25 // squares that may show around the board in a close-up

/** Zooms in on a fight and shakes the board. The board's own layout never changes. */
export class BoardCamera {
  private readonly scene: Phaser.Scene
  private zooming: Phaser.Tweens.Tween | null = null
  /** The point that stays in its place on the screen while the camera zooms. */
  private still = { x: 0, y: 0 }

  constructor(scene: Phaser.Scene) {
    this.scene = scene
  }

  /** Moves in until the point is in the middle, or as near to it as the board's edges allow. */
  zoomIn(point: { x: number; y: number }, layout: BoardLayout, ms: number): void {
    const { width, height } = this.scene.cameras.main
    const stillOn = (canvas: number, start: number, wanted: number) => {
      const half = canvas / CLOSE_UP / 2
      const [low, high] = [start - EDGE * layout.square + half, start + layout.size + EDGE * layout.square - half]
      const middle = low < high ? Math.min(Math.max(wanted, low), high) : start + layout.size / 2
      return canvas / 2 + ((middle - canvas / 2) * CLOSE_UP) / (CLOSE_UP - 1)
    }
    this.still = { x: stillOn(width, layout.left, point.x), y: stillOn(height, layout.top, point.y) }
    this.zoomTo(CLOSE_UP, ms)
  }

  zoomOut(ms: number): void {
    this.zoomTo(1, ms)
  }

  shake(ms: number): void {
    this.scene.cameras.main.shake(ms, 0.004)
  }

  /** Shows the whole board again, at once. */
  reset(): void {
    this.zooming?.stop()
    this.zooming = null
    if (!this.scene.cameras.main) return // the board is closing
    this.scene.cameras.main.resetFX()
    this.show(1)
  }

  private zoomTo(zoom: number, ms: number): void {
    this.zooming?.stop()
    this.zooming = this.scene.tweens.addCounter({
      from: this.scene.cameras.main.zoom,
      to: zoom,
      duration: ms,
      ease: 'Sine.easeInOut',
      onUpdate: (tween) => this.show(tween.getValue() ?? zoom),
      onComplete: () => this.show(zoom),
    })
  }

  private show(zoom: number): void {
    const camera = this.scene.cameras.main
    const { width, height } = camera
    const { x, y } = this.still
    camera.setZoom(zoom)
    camera.setScroll((x - width / 2) * (1 - 1 / zoom), (y - height / 2) * (1 - 1 / zoom))
  }
}
