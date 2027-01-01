import type { Color, PieceSymbol, Square } from 'chess.js'
import Phaser from 'phaser'
import type { Action, CharacterView, Route } from './CharacterView'
import { CHARACTER_TEXTURE, feetOrigin, frameName, originOf, pictureName } from './characterTextures'
import { paintedLantern, sheetOf } from './paintedArt'
import { CHARACTERS, FEET, baseOf, type Part } from './pieceArt'
import {
  ACTION_MS,
  BEATEN,
  PAINTED_BEATEN,
  REST,
  actionPose,
  paintedActionPose,
  paintedTravelPose,
  travelPose,
  wayCovered,
  type Pose,
} from './poses'

const BREATH_MS = 2600
const HOP_MS = 110 // picking a character up or putting it down
const SHADOW = 0x1e1b2e
const LANTERN = { x: 77, y: 26 } // Orla's, in units
const LANTERN_GLOW = { w: 0xffc63d, b: 0x5fe8d2 }

interface Point {
  x: number
  y: number
}

/**
 * A character on the board. It is made of simple shapes that turn around their
 * joints, or of painted pictures if its art is finished. Both move the same way.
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
  /** The painted figure, which takes the place of the parts. */
  private readonly painted: Phaser.GameObjects.Image | null
  /** The light around Orla's lantern. */
  private readonly glow: Phaser.GameObjects.Arc | null
  private resting: Pose = REST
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
    const hasArt = sheetOf(this.type) !== null
    const images = (hasArt ? [] : CHARACTERS[this.type]).map((part) => ({
      part,
      images: [this.draw(part, 'outline'), this.draw(part, 'paint')],
    }))
    this.parts = images
    this.layers = [0, 1].map((layer) =>
      scene.add.container(0, (FEET / 100 - 1) * size, images.map((entry) => entry.images[layer])),
    )
    this.painted = hasArt ? this.paint() : null
    if (this.painted) this.layers[1].add(this.painted)
    this.glow =
      this.type === 'b'
        ? scene.add
            .circle(0, 0, size * 0.15, LANTERN_GLOW[this.color], 0.55)
            .setStrokeStyle(size * 0.1, LANTERN_GLOW[this.color], 0.25)
            .setVisible(false)
        : null
    if (this.glow) this.layers[0].addAt(this.glow, 0)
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

  play(action: Action, ms?: number): Promise<void> {
    if (action === 'rest' || action === 'move') {
      this.skip()
      return Promise.resolve()
    }
    const poseAt = this.painted ? paintedActionPose : actionPose
    return this.run(ms ?? ACTION_MS[action], (t) => this.apply(poseAt(this.type, action, t)))
  }

  travelTo(square: Square, ms: number, { short = 0, bend = 0 }: Route = {}): Promise<void> {
    const from = { x: this.root.x, y: this.root.y }
    const end = this.feetOn(square)
    const whole = Math.hypot(end.x - from.x, end.y - from.y) / this.size
    const squares = Math.max(0, whole - short)
    const part = whole > 0 ? squares / whole : 0
    const to = { x: from.x + (end.x - from.x) * part, y: from.y + (end.y - from.y) * part }

    const poseAt = this.painted ? paintedTravelPose : travelPose
    return this.run(ms, (t) => {
      const way = wayCovered(this.type, t)
      const aside = Math.sin(way * Math.PI) * bend * this.size
      this.root.setPosition(from.x + (to.x - from.x) * way, from.y + (to.y - from.y) * way + aside)
      this.apply(poseAt(this.type, t, squares))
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
    this.apply(this.resting)
  }

  /** How the character looks between moves: Orla's lantern on her turn, or a beaten king. */
  dress({ glowing, beaten }: { glowing: boolean; beaten: boolean }): void {
    this.glow?.setVisible(glowing)
    const kneeling = this.painted ? PAINTED_BEATEN : BEATEN
    const resting = beaten && this.type === 'k' ? kneeling : REST
    if (resting === this.resting) return
    this.resting = resting
    if (!this.playing) this.apply(resting)
  }

  /** A fading copy, in the same pose. Destroy it when it is gone. */
  leaveCopy(ms: number): PuppetCharacter {
    const copy = new PuppetCharacter(this.scene, this, this.size, this.feetOn)
    const pose = this.pose
    copy.side = this.side
    copy.root.setPosition(this.root.x, this.root.y).setDepth(this.root.depth - 0.5)
    void copy.run(ms, (t) => copy.apply({ ...pose, alpha: 0.45 * (1 - t) }))
    return copy
  }

  setDepth(depth: number): void {
    this.root.setDepth(depth)
  }

  /** Where the feet are on the ground, even in the middle of a leap. */
  get ground(): Point {
    return { x: this.root.x, y: this.root.y }
  }

  get facesRight(): boolean {
    return this.side > 0
  }

  /** The middle of the figure, where a blow lands. */
  get heart(): Point {
    return { x: this.root.x, y: this.root.y + this.body.y - this.size * 0.45 }
  }

  /** The tip of the raised hand: Orla's lantern. */
  get lantern(): Point {
    const unit = this.size / 100
    const painted = paintedLantern(this.type, this.pose.picture)
    if (painted) {
      return {
        x: this.root.x + painted.x * unit * this.side,
        y: this.root.y + this.body.y + (FEET - 100 + painted.y) * unit,
      }
    }
    return {
      x: this.root.x + (LANTERN.x - 50) * unit * this.side,
      y: this.root.y + this.body.y + (LANTERN.y - 100) * unit,
    }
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
    const { width, height } = this.resting
    for (const layer of this.layers) {
      layer.setScale(width * (1 - breath * 0.012) * this.side, height * (1 + breath * 0.022))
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
    this.painted?.setFrame(pictureName(this.color, this.type, pose.picture ?? 'rest-1'), false, false)

    for (const layer of this.layers) {
      layer.x = pose.shift * unit * this.side
      layer.angle = pose.lean * this.side
      layer.setScale(pose.width * this.side, pose.height)
    }
    const light = this.glow && paintedLantern(this.type, pose.picture)
    if (light) this.glow?.setPosition(light.x * unit, light.y * unit)
    for (const { part, images } of this.parts) {
      const { turn = 0, x = 0, y = 0 } = pose.parts[part.name] ?? {}
      const joint = this.offsetOf(part.joint, { x: 50, y: FEET })
      for (const image of images) image.setPosition(joint.x + x * unit, joint.y + y * unit).setAngle(turn)

      if (this.glow && part.name === 'arm') {
        const reach = this.offsetOf(LANTERN, part.joint)
        const { x: right, y: down } = new Phaser.Math.Vector2(reach).rotate(Phaser.Math.DegToRad(turn))
        this.glow.setPosition(joint.x + x * unit + right, joint.y + y * unit + down)
      }
    }
  }

  private draw(part: Part, layer: 'outline' | 'paint'): Phaser.GameObjects.Image {
    const origin = originOf(this.type, part, this.size)
    return this.scene.add
      .image(0, 0, CHARACTER_TEXTURE, frameName(this.color, this.type, part, layer))
      .setOrigin(origin.x, origin.y)
  }

  private paint(): Phaser.GameObjects.Image {
    const origin = feetOrigin(this.type, this.size)
    return this.scene.add
      .image(0, 0, CHARACTER_TEXTURE, pictureName(this.color, this.type, 'rest-1'))
      .setOrigin(origin.x, origin.y)
  }

  private offsetOf(point: Point, from: Point): Point {
    return { x: ((point.x - from.x) * this.size) / 100, y: ((point.y - from.y) * this.size) / 100 }
  }
}
