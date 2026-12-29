import type { Color, PieceSymbol, Square } from 'chess.js'
import Phaser from 'phaser'
import type { Action, CharacterView } from './CharacterView'
import { CHARACTER_TEXTURE, frameName, originOf } from './characterTextures'
import { CHARACTERS, FEET, baseOf, type Part } from './pieceArt'
import { ACTION_MS, REST, actionPose, travelPose, wayCovered, type Pose } from './poses'

const BREATH_MS = 2600
const HOP_MS = 110 // picking a character up or putting it down
const SHADOW = 0x1e1b2e

interface Point {
  x: number
  y: number
}

/**
 * A character made of simple shapes that turn around their joints.
 *
 * Its position on the board is where its feet touch the ground. Hops and leaps
 * only raise the picture, and a shadow stays behind on the ground.
 */
export class PuppetCharacter implements CharacterView {
  readonly type: PieceSymbol
  readonly color: Color
  private readonly scene: Phaser.Scene
  /** One square's side, in canvas pixels. */
  private readonly size: number
  private readonly feetOn: (square: Square) => Point
  private readonly root: Phaser.GameObjects.Container
  private readonly shadow: Phaser.GameObjects.Ellipse
  private readonly body: Phaser.GameObjects.Container
  /** The outlines go behind the base and the painted parts in front, so each has a layer. */
  private readonly layers: Phaser.GameObjects.Container[]
  private readonly parts: { part: Part; images: Phaser.GameObjects.Image[] }[]
  private pose: Pose = REST
  private side = 1
  private raised = 0
  private playing: { tween: Phaser.Tweens.Tween; end: () => void } | null = null
  private hopping: Phaser.Tweens.Tween | null = null

  constructor(
    scene: Phaser.Scene,
    piece: { type: PieceSymbol; color: Color },
    size: number,
    feetOn: (square: Square) => Point,
  ) {
    this.scene = scene
    this.type = piece.type
    this.color = piece.color
    this.size = size
    this.feetOn = feetOn

    const base = baseOf(this.type)
    const baseAt = this.offsetOf(base.joint, { x: 50, y: 100 })
    const images = CHARACTERS[this.type].map((part) => ({
      part,
      images: [this.draw(part, 'outline'), this.draw(part, 'paint')],
    }))
    this.parts = images
    this.layers = [0, 1].map((layer) =>
      scene.add.container(0, (FEET / 100 - 1) * size, images.map((entry) => entry.images[layer])),
    )
    this.body = scene.add.container(0, 0, [
      this.draw(base, 'outline').setPosition(baseAt.x, baseAt.y),
      this.layers[0],
      this.draw(base, 'paint').setPosition(baseAt.x, baseAt.y),
      this.layers[1],
    ])
    this.shadow = scene.add
      .ellipse(0, size * -0.07, size * 0.62, size * 0.16, SHADOW, 0.35)
      .setVisible(false)
    this.root = scene.add.container(0, 0, [this.shadow, this.body])
    this.apply(REST)
  }

  face(direction: 'left' | 'right'): void {
    this.side = direction === 'left' ? -1 : 1
    this.apply(this.pose)
  }

  play(action: Action): Promise<void> {
    if (action === 'rest' || action === 'move') {
      this.skip()
      return Promise.resolve()
    }
    return this.run(ACTION_MS[action], (t) => this.apply(actionPose(this.type, action, t)))
  }

  travelTo(square: Square, ms: number): Promise<void> {
    const from = { x: this.root.x, y: this.root.y }
    const to = this.feetOn(square)
    const squares = Math.hypot(to.x - from.x, to.y - from.y) / this.size

    return this.run(ms, (t) => {
      const way = wayCovered(this.type, t)
      this.root.setPosition(from.x + (to.x - from.x) * way, from.y + (to.y - from.y) * way)
      this.apply(travelPose(this.type, t, squares))
    })
  }

  /** Slides without acting: for undo, and for phones set to reduce motion. */
  slideTo(square: Square, ms: number): Promise<void> {
    const from = { x: this.root.x, y: this.root.y }
    const to = this.feetOn(square)
    return this.run(ms, (t) => {
      const way = Phaser.Math.Easing.Sine.InOut(t)
      this.root.setPosition(from.x + (to.x - from.x) * way, from.y + (to.y - from.y) * way)
    })
  }

  skip(): void {
    const { playing } = this
    if (!playing) return
    playing.tween.stop()
    playing.end()
  }

  /** Stands still on a point, facing right. Ends whatever was playing. */
  standAt({ x, y }: Point, depth: number): void {
    this.skip()
    this.hopping?.stop()
    this.side = 1
    this.root.setPosition(x, y).setDepth(depth)
    this.raised = 0
    this.apply(REST)
  }

  setDepth(depth: number): void {
    this.root.setDepth(depth)
  }

  get x(): number {
    return this.root.x
  }

  /** Raises the character off the board while the player holds it. */
  raise(pixels: number, atOnce: boolean): void {
    this.hopping?.stop()
    const set = (value: number) => {
      this.raised = value
      this.apply(this.pose)
    }
    if (atOnce) {
      set(pixels)
      return
    }
    this.hopping = this.scene.tweens.addCounter({
      from: this.raised,
      to: pixels,
      duration: HOP_MS,
      ease: 'Back.easeOut',
      onUpdate: (tween) => set(tween.getValue() ?? pixels),
    })
  }

  /** A tiny squash and stretch. Only for characters that are not acting. */
  breathe(time: number, still: boolean): void {
    if (this.playing) return
    // Neighbours breathe at different moments
    const moment = (time / BREATH_MS) * Math.PI * 2 + this.root.x * 1.7 + this.root.y * 2.3
    const breath = still ? 0 : Math.sin(moment)
    for (const layer of this.layers) {
      layer.setScale((1 - breath * 0.012) * this.side, 1 + breath * 0.022)
    }
  }

  destroy(): void {
    this.playing?.tween.stop()
    this.hopping?.stop()
    this.root.destroy() // with everything in it
  }

  private run(ms: number, show: (t: number) => void): Promise<void> {
    this.skip()
    return new Promise((resolve) => {
      const end = () => {
        this.playing = null
        show(1)
        resolve()
      }
      const tween = this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: ms,
        onUpdate: (counter) => show(counter.getValue() ?? 1),
        onComplete: end,
      })
      this.playing = { tween, end }
      show(0)
    })
  }

  private apply(pose: Pose): void {
    const unit = this.size / 100
    this.pose = pose

    // A character is one square high, so any higher and its head would be off the canvas
    const room = Math.max(0, this.root.y - this.size)
    const height = Math.min(pose.hop * unit + this.raised, room)
    this.body.y = -height
    this.shadow.setVisible(height > unit).setScale(1 - Math.min(0.4, height / this.size / 3))
    this.root.setAlpha(pose.alpha)

    for (const layer of this.layers) {
      layer.x = pose.shift * unit * this.side
      layer.angle = pose.lean * this.side
      layer.setScale(pose.width * this.side, pose.height)
    }
    for (const { part, images } of this.parts) {
      const { turn = 0, x = 0, y = 0 } = pose.parts[part.name] ?? {}
      const joint = this.offsetOf(part.joint, { x: 50, y: FEET })
      for (const image of images) image.setPosition(joint.x + x * unit, joint.y + y * unit).setAngle(turn)
    }
  }

  private draw(part: Part, layer: 'outline' | 'paint'): Phaser.GameObjects.Image {
    const origin = originOf(this.type, part, this.size)
    return this.scene.add
      .image(0, 0, CHARACTER_TEXTURE, frameName(this.color, this.type, part, layer))
      .setOrigin(origin.x, origin.y)
  }

  private offsetOf(point: Point, from: Point): Point {
    return { x: ((point.x - from.x) * this.size) / 100, y: ((point.y - from.y) * this.size) / 100 }
  }
}
