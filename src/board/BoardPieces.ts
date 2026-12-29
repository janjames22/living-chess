import type { Color, PieceSymbol, Square } from 'chess.js'
import Phaser from 'phaser'
import type { PlacedPiece } from '../core/game'
import type { MoveEvent } from '../core/moveEvent'
import { cellOf, feetOf, feetWhileTurning, fileAndRank, fitBoard, type BoardLayout } from './layout'
import { drawPiece } from './pieceArt'

const SLIDE_MS = 250
const PUFF_MS = 300
const TURN_MS = 500
const DUST = 0xfff6e3
const DUST_EDGE = 0x7a5434

// Drawing order. Pieces lower on the screen stand in front of those above them
const STANDING = 10
const MOVING = 20
const PUFF = 30

interface Slide {
  from: Square
  to: Square
}

/**
 * The pieces on the board.
 *
 * chess.js decides where every piece stands. A move only slides the pictures
 * there, and always ends by showing the position chess.js reached. So a slide
 * can be cut short at any time and the board still ends up right.
 */
export class BoardPieces {
  private readonly scene: Phaser.Scene
  private layout: BoardLayout = fitBoard(0, 0)
  /** Where the pieces stand once everything has stopped moving. */
  private position: PlacedPiece[]
  private images = new Map<Square, Phaser.GameObjects.Image>()
  /** Captured pieces and dust. They are gone by the end of the move. */
  private readonly leaving: Phaser.GameObjects.Group
  private lifted: Square | null = null
  private turning: Phaser.Tweens.Tween | null = null

  constructor(scene: Phaser.Scene, position: PlacedPiece[]) {
    this.scene = scene
    this.position = position
    this.leaving = scene.add.group()
  }

  /** Draws the pieces at a new size. Nothing shows until this has been called once. */
  resize(layout: BoardLayout): void {
    this.layout = layout
    drawTextures(this.scene.textures, layout.square)
    this.finish()
  }

  /** Walks every piece to its square on a board that has been turned around. */
  turn(layout: BoardLayout): void {
    this.layout = layout
    this.finish()
    if (reducedMotion()) return

    const walk = (progress: number) => {
      for (const [square, image] of this.images) {
        const { x, y } = feetWhileTurning(layout, square, progress)
        image.setPosition(x, y).setDepth(STANDING + (y - layout.top) / layout.square - 1)
      }
    }
    walk(0)
    this.turning = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: TURN_MS,
      ease: 'Sine.easeInOut',
      onUpdate: (tween) => walk(tween.getValue() ?? 1),
      onComplete: () => this.finish(),
    })
  }

  /** Raises one piece off the board, and puts the last one down. */
  lift(square: Square | null): void {
    const before = this.lifted
    this.lifted = square
    if (before) this.moveHome(before)
    if (square) this.moveHome(square)
  }

  /** Jumps to a position without sliding, for a new game. */
  show(position: PlacedPiece[]): void {
    this.position = position
    this.finish()
  }

  /** Slides the pieces of one move to where they now stand. */
  act(event: MoveEvent, position: PlacedPiece[]): void {
    this.finish()
    this.position = position

    const { captured } = event
    const rival = captured && this.images.get(captured.square)
    if (captured && rival) {
      this.images.delete(captured.square)
      this.leaving.add(rival)
    }
    this.slide(slidesOf(event), () => {
      if (captured) this.puff(captured.square)
    })
  }

  /** Slides the pieces of a move back, after it has been taken back. */
  takeBack(event: MoveEvent, position: PlacedPiece[]): void {
    this.finish()
    this.position = position

    const { color, piece, captured } = event
    // A pawn that had become another piece walks back as a pawn
    this.images.get(event.to)?.setTexture(textureKey(piece, color))
    this.slide(slidesOf(event).map(({ from, to }) => ({ from: to, to: from })))

    // The captured piece is back at once, and the other piece slides off it
    if (captured) {
      const rival = color === 'w' ? 'b' : 'w'
      this.place({ square: captured.square, type: captured.piece, color: rival })
    }
  }

  private slide(slides: Slide[], onArrival?: () => void): void {
    const moving: { image: Phaser.GameObjects.Image; x: number; y: number }[] = []
    for (const slide of slides) {
      const image = this.images.get(slide.from)
      if (!image) continue
      this.images.delete(slide.from)
      this.images.set(slide.to, image)
      image.setDepth(MOVING - moving.length) // castling's rook passes behind the king
      moving.push({ image, ...this.homeOf(slide.to) })
    }

    this.scene.tweens.add({
      targets: moving.map(({ image }) => image),
      x: (_target: unknown, _key: string, _value: number, index: number) => moving[index].x,
      y: (_target: unknown, _key: string, _value: number, index: number) => moving[index].y,
      duration: SLIDE_MS,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.showPosition()
        onArrival?.()
      },
    })
  }

  /** Jumps to the end of whatever is moving. */
  private finish(): void {
    this.turning?.stop()
    this.turning = null
    this.scene.tweens.killTweensOf([...this.images.values(), ...this.leaving.getChildren()])
    this.showPosition()
  }

  /** Puts every piece where chess.js says it stands. */
  private showPosition(): void {
    this.leaving.clear(true, true)

    const occupied = new Set(this.position.map(({ square }) => square))
    for (const [square, image] of this.images) {
      if (occupied.has(square)) continue
      image.destroy()
      this.images.delete(square)
    }
    for (const piece of this.position) this.place(piece)
  }

  /** Stands one piece on its square, with a new picture if the square has none. */
  private place({ square, type, color }: PlacedPiece): void {
    const key = textureKey(type, color)
    const image = this.images.get(square) ?? this.scene.add.image(0, 0, key)
    const { file, rank } = fileAndRank(square)
    const { row } = cellOf(this.layout, file, rank)
    // The texture changes when a pawn is promoted, and its size with the board's
    image.setTexture(key).setOrigin(0.5, 1).setDepth(STANDING + row)
    this.images.set(square, image)
    this.moveHome(square)
  }

  private moveHome(square: Square): void {
    const { x, y } = this.homeOf(square)
    this.images.get(square)?.setPosition(x, y)
  }

  private homeOf(square: Square): { x: number; y: number } {
    return feetOf(this.layout, square, square === this.lifted)
  }

  /** A captured piece turns into a puff of dust, unless the phone is set to reduce motion. */
  private puff(square: Square): void {
    if (reducedMotion()) return

    const { x, y } = this.homeOf(square)
    const size = this.layout.square
    const clouds = 7

    for (let i = 0; i < clouds; i++) {
      const angle = (i / clouds) * Math.PI * 2
      const middle = { x, y: y - size * 0.4 }
      const reach = { x: Math.cos(angle) * size, y: Math.sin(angle) * size }
      const cloud = this.scene.add
        .circle(middle.x + reach.x * 0.2, middle.y + reach.y * 0.2, size * 0.17, DUST)
        .setStrokeStyle(size * 0.03, DUST_EDGE)
        .setDepth(PUFF)
      this.leaving.add(cloud)
      this.scene.tweens.add({
        targets: cloud,
        x: middle.x + reach.x * 0.5,
        y: middle.y + reach.y * 0.4,
        scale: 0.3,
        alpha: 0,
        duration: PUFF_MS,
        ease: 'Quad.easeOut',
        onComplete: () => cloud.destroy(),
      })
    }
  }
}

/** The pieces a move slides: one, or two when castling. */
function slidesOf({ from, to, castle }: MoveEvent): Slide[] {
  return castle
    ? [{ from, to }, { from: castle.rookFrom, to: castle.rookTo }]
    : [{ from, to }]
}

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function textureKey(type: PieceSymbol, color: Color): string {
  return `piece-${color}${type}`
}

/** Draws all twelve pieces at the size they are shown, so they stay sharp on any screen. */
function drawTextures(textures: Phaser.Textures.TextureManager, square: number): void {
  const size = Math.max(1, square)

  for (const color of ['w', 'b'] as const) {
    for (const type of ['p', 'n', 'b', 'r', 'q', 'k'] as const) {
      const key = textureKey(type, color)
      const texture = textures.exists(key)
        ? (textures.get(key) as Phaser.Textures.CanvasTexture)
        : textures.createCanvas(key, size, size)
      if (!texture) continue

      texture.setSize(size, size)
      texture.context.clearRect(0, 0, size, size)
      drawPiece(texture.context, type, color, size)
      texture.refresh()
    }
  }
}
