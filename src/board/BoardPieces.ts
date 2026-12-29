import type { Square } from 'chess.js'
import Phaser from 'phaser'
import type { PlacedPiece } from '../core/game'
import type { MoveEvent } from '../core/moveEvent'
import { UNDO_MS, travelMs } from '../core/moveTime'
import { drawCharacterTexture } from './characterTextures'
import { cellOf, feetOf, feetWhileTurning, fileAndRank, fitBoard, type BoardLayout } from './layout'
import { PuppetCharacter } from './PuppetCharacter'

const PUFF_MS = 300
const TURN_MS = 500
const DUST = 0xfff6e3
const DUST_EDGE = 0x7a5434

// Drawing order. Characters lower on the screen stand in front of those above them
const STANDING = 10
const MOVING = 20
const PUFF = 30

interface Step {
  from: Square
  to: Square
}

/**
 * The characters on the board.
 *
 * chess.js decides where every piece stands. A move only acts out how the
 * characters get there, and always ends by showing the position chess.js
 * reached. So it can be cut short at any time and the board still ends up right.
 */
export class BoardPieces {
  private readonly scene: Phaser.Scene
  private readonly stillness = window.matchMedia('(prefers-reduced-motion: reduce)')
  private layout: BoardLayout = fitBoard(0, 0)
  /** Where the pieces stand once everything has stopped moving. */
  private position: PlacedPiece[]
  private characters = new Map<Square, PuppetCharacter>()
  /** Captured characters. They are gone by the end of the move. */
  private fallen: PuppetCharacter[] = []
  private readonly dust: Phaser.GameObjects.Group
  private lifted: Square | null = null
  private turning: Phaser.Tweens.Tween | null = null
  /** Counts what the board has started to act out, so that a move that was cut short stops there. */
  private scenes = 0

  constructor(scene: Phaser.Scene, position: PlacedPiece[]) {
    this.scene = scene
    this.position = position
    this.dust = scene.add.group()
  }

  /** Draws the characters at a new size. Nothing shows until this has been called once. */
  resize(layout: BoardLayout): void {
    this.layout = layout
    this.stop()
    for (const character of this.characters.values()) character.destroy()
    this.characters.clear()
    drawCharacterTexture(this.scene.textures, Math.max(1, layout.square))
    this.showPosition()
  }

  /** Keeps the resting characters alive, unless the phone is set to reduce motion. Runs on every frame. */
  breathe(time: number): void {
    const still = this.stillness.matches
    for (const character of this.characters.values()) character.breathe(time, still)
  }

  /** Walks every character to its square on a board that has been turned around. */
  turn(layout: BoardLayout): void {
    this.layout = layout
    this.finish()
    if (this.stillness.matches) return

    const walk = (progress: number) => {
      for (const [square, character] of this.characters) {
        const { x, y } = feetWhileTurning(layout, square, progress)
        character.standAt({ x, y }, STANDING + (y - layout.top) / layout.square - 1)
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

  /** Raises one character off the board, and puts the last one down. */
  lift(square: Square | null): void {
    const before = this.lifted
    this.lifted = square
    const still = this.stillness.matches
    if (before && before !== square) this.characters.get(before)?.raise(0, still)
    if (square) this.characters.get(square)?.raise(this.liftOf(square), still)
  }

  /** Jumps to a position without acting, for a new game. */
  show(position: PlacedPiece[]): void {
    this.position = position
    this.finish()
  }

  /** Acts out one move. Each character crosses the board in its own way. */
  act(event: MoveEvent, position: PlacedPiece[]): void {
    this.finish()
    this.position = position

    const { captured } = event
    const rival = captured && this.characters.get(captured.square)
    if (captured && rival) {
      this.characters.delete(captured.square)
      this.fallen.push(rival)
    }

    const steps = stepsOf(event)
    const movers = this.reassign(steps)
    if (this.stillness.matches) {
      void this.untilDone(movers.map((mover, i) => mover.slideTo(steps[i].to, UNDO_MS)))
      return
    }

    const goesLeft = movers.map((mover, i) => this.feetOn(steps[i].to).x < mover.x)
    movers.forEach((mover, i) => mover.face(goesLeft[i] ? 'left' : 'right'))
    rival?.face(goesLeft[0] ? 'right' : 'left')

    const travel = movers.map((mover, i) =>
      mover.travelTo(steps[i].to, travelMs(mover.type, steps[i].from, steps[i].to)),
    )
    void this.untilDone(travel, captured && (() => {
      this.puff(captured.square)
      return [movers[0].play('attack'), rival?.play('defeat')]
    }))
  }

  /** Slides the characters of a move back, after it has been taken back. */
  takeBack(event: MoveEvent, position: PlacedPiece[]): void {
    this.finish()
    this.position = position

    const { color, piece, captured } = event
    const steps = stepsOf(event).map(({ from, to }) => ({ from: to, to: from }))
    // A pawn that had become another piece goes back as a pawn
    this.place({ square: event.to, type: piece, color })
    const movers = this.reassign(steps)

    // The captured character is back at once, and the other one slides off it
    if (captured) {
      const rival = color === 'w' ? 'b' : 'w'
      this.place({ square: captured.square, type: captured.piece, color: rival })
    }
    void this.untilDone(movers.map((mover, i) => mover.slideTo(steps[i].to, UNDO_MS)))
  }

  /** Waits for the actions, then the next ones, and ends on the real position. */
  private async untilDone(
    actions: Promise<void>[],
    next?: () => (Promise<void> | undefined)[],
  ): Promise<void> {
    const scene = ++this.scenes
    await Promise.all(actions)
    if (scene !== this.scenes) return // something newer has started
    if (next) {
      await Promise.all(next())
      if (scene !== this.scenes) return
    }
    this.showPosition()
  }

  /** Books the moving characters on their new squares, and draws them in front. */
  private reassign(steps: Step[]): PuppetCharacter[] {
    const movers = steps.map(({ from }) => this.characters.get(from)!)
    for (const { from } of steps) this.characters.delete(from)
    movers.forEach((mover, i) => {
      this.characters.set(steps[i].to, mover)
      mover.setDepth(MOVING - i) // castling's rook passes behind the king
    })
    return movers
  }

  /** Jumps to the end of whatever is moving. */
  private finish(): void {
    this.stop()
    this.showPosition()
  }

  private stop(): void {
    this.scenes++
    this.turning?.stop()
    this.turning = null
    for (const character of [...this.characters.values(), ...this.fallen]) character.skip()
    this.scene.tweens.killTweensOf(this.dust.getChildren())
    this.dust.clear(true, true)
  }

  /** Puts every character where chess.js says it stands. */
  private showPosition(): void {
    for (const character of this.fallen) character.destroy()
    this.fallen = []

    const occupied = new Set(this.position.map(({ square }) => square))
    for (const [square, character] of this.characters) {
      if (occupied.has(square)) continue
      character.destroy()
      this.characters.delete(square)
    }
    for (const piece of this.position) this.place(piece)
  }

  /** Stands one character on its square, with a new one if another piece stood there. */
  private place(piece: PlacedPiece): void {
    const { square, type, color } = piece
    let character = this.characters.get(square)
    if (character?.type !== type || character.color !== color) {
      character?.destroy()
      character = new PuppetCharacter(this.scene, piece, this.layout.square, (to) => this.feetOn(to))
      this.characters.set(square, character)
    }

    const { file, rank } = fileAndRank(square)
    character.standAt(this.feetOn(square), STANDING + cellOf(this.layout, file, rank).row)
    if (square === this.lifted) character.raise(this.liftOf(square), true)
  }

  private feetOn(square: Square): { x: number; y: number } {
    return feetOf(this.layout, square, false)
  }

  private liftOf(square: Square): number {
    return this.feetOn(square).y - feetOf(this.layout, square, true).y
  }

  /** A captured character vanishes in a puff of dust. */
  private puff(square: Square): void {
    const { x, y } = feetOf(this.layout, square, false)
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
      this.dust.add(cloud)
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

/** The characters a move takes across the board: one, or two when castling. */
function stepsOf({ from, to, castle }: MoveEvent): Step[] {
  return castle
    ? [{ from, to }, { from: castle.rookFrom, to: castle.rookTo }]
    : [{ from, to }]
}
