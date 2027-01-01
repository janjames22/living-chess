import type { Color, PieceSymbol, Square } from 'chess.js'
import Phaser from 'phaser'
import type { GameState, PlacedPiece } from '../core/game'
import type { MoveEvent } from '../core/moveEvent'
import type { Speed } from '../core/stage'
import { BoardCamera } from './BoardCamera'
import { BoardEffects } from './BoardEffects'
import { drawCharacterTexture } from './characterTextures'
import { lengthOf, sceneFor, type Cue, type Effect, type Role } from './choreographer'
import { drawEffectsTexture } from './paintedArt'
import { feetOf, feetWhileTurning, fitBoard, type BoardLayout } from './layout'
import { PuppetCharacter } from './PuppetCharacter'
import { playSound } from './soundPlayer'

const TURN_MS = 500

// Drawing order. Characters lower on the screen stand in front of those above them
const STANDING = 10
const MOVING = 20
const IN_FRONT = 30

/** What the board needs to know to show a position. */
export type Position = Pick<GameState, 'pieces' | 'turn' | 'result'>

/** Who plays which role in a scene. */
type Cast = Partial<Record<Role, PuppetCharacter>> & { mover: PuppetCharacter; moverOn: Square }

/**
 * The characters on the board.
 *
 * chess.js decides where every piece stands. A scene only acts out how the
 * characters get there, and always ends by showing the position chess.js
 * reached. So it can be cut short at any time and the board still ends up right.
 */
export class BoardPieces {
  private readonly scene: Phaser.Scene
  private readonly effects: BoardEffects
  private readonly camera: BoardCamera
  private readonly speed: () => Speed
  private readonly closeUps: () => boolean
  private layout: BoardLayout = fitBoard(0, 0)
  /** The position once everything has stopped moving. */
  private position: Position
  private characters = new Map<Square, PuppetCharacter>()
  /** Captured characters and fading copies. They are gone by the end of the scene. */
  private leaving: PuppetCharacter[] = []
  private lifted: Square | null = null
  private scenePlaying: Phaser.Tweens.Tween | null = null
  private turning: Phaser.Tweens.Tween | null = null

  /** `speed` is asked for at the start of every scene, and `closeUps` before the camera moves in. */
  constructor(
    scene: Phaser.Scene,
    position: Position,
    speed: () => Speed,
    closeUps: () => boolean,
  ) {
    this.scene = scene
    this.position = position
    this.speed = speed
    this.closeUps = closeUps
    this.effects = new BoardEffects(scene)
    this.camera = new BoardCamera(scene)
  }

  /** Draws the characters at a new size. Nothing shows until this has been called once. */
  resize(layout: BoardLayout): void {
    this.layout = layout
    this.stop()
    for (const character of this.characters.values()) character.destroy()
    this.characters.clear()
    drawCharacterTexture(this.scene.textures, Math.max(1, layout.square))
    drawEffectsTexture(this.scene.textures, Math.max(1, layout.square))
    this.showPosition()
  }

  /** Jumps to the end of whatever is playing. False if everything was still. */
  skip(): boolean {
    if (!this.scenePlaying && !this.turning) return false
    this.finish()
    return true
  }

  /** Keeps the resting characters alive, unless animations are off. Runs on every frame. */
  breathe(time: number): void {
    const still = this.speed() === 'off'
    for (const character of this.characters.values()) character.breathe(time, still)
  }

  /** Walks every character to its square on a board that has been turned around. */
  turn(layout: BoardLayout): void {
    this.layout = layout
    this.finish()
    if (this.speed() === 'off') return

    const walk = (progress: number) => {
      for (const [square, character] of this.characters) {
        const { x, y } = feetWhileTurning(layout, square, progress)
        character.standAt({ x, y }, this.depthAt(y))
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
    const still = this.speed() === 'off'
    if (before && before !== square) this.characters.get(before)?.raise(0, still)
    if (square) this.characters.get(square)?.raise(this.liftOf(square), still)
  }

  /** Jumps to a position without acting, for a new game. */
  show(position: Position): void {
    this.position = position
    this.finish()
  }

  /** Acts out one move. */
  act(event: MoveEvent, position: Position): void {
    this.finish()
    this.position = position
    this.dress(false)

    const { from, to, castle, captured, color } = event
    const cast = this.cast(from, to, castle && { from: castle.rookFrom, to: castle.rookTo }, captured?.square)
    const king = position.pieces.find((piece) => piece.type === 'k' && piece.color !== color)
    cast.king = king && this.characters.get(king.square)
    this.perform(sceneFor(event, king?.square ?? to, this.speed()), cast)
  }

  /** Slides the characters of a move back, after it has been taken back. */
  takeBack(event: MoveEvent, position: Position): void {
    this.finish()
    this.position = position
    this.dress(false)

    const { from, to, castle, captured, color, piece } = event
    // A pawn that had become another piece goes back as a pawn
    this.place({ square: to, type: piece, color })
    const cast = this.cast(to, from, castle && { from: castle.rookTo, to: castle.rookFrom })

    // The captured character is back at once, and the other one slides off it
    if (captured) {
      const rival = color === 'w' ? 'b' : 'w'
      this.place({ square: captured.square, type: captured.piece, color: rival })
    }
    this.perform(sceneFor(event, to, this.speed(), true), cast)
  }

  /** Books the characters of a move on their new squares, and gives them their roles. */
  private cast(from: Square, to: Square, rookStep?: { from: Square; to: Square }, rivalOn?: Square): Cast {
    const rival = rivalOn && this.characters.get(rivalOn)
    if (rival) {
      this.characters.delete(rivalOn)
      this.leaving.push(rival)
    }

    const mover = this.characters.get(from)!
    const rook = rookStep && this.characters.get(rookStep.from)
    this.characters.delete(from)
    if (rookStep) this.characters.delete(rookStep.from)
    this.characters.set(to, mover)
    if (rookStep && rook) this.characters.set(rookStep.to, rook)
    return { mover, rook, rival: rival || undefined, moverOn: to }
  }

  /** Plays a scene, then shows the real position. */
  private perform(cues: Cue[], cast: Cast): void {
    const end = lengthOf(cues)
    let next = 0
    const playUntil = (now: number) => {
      while (next < cues.length && cues[next].at <= now) this.play(cues[next++], cast)
      this.sortByDepth(cast)
    }

    playUntil(0)
    this.scenePlaying = this.scene.tweens.addCounter({
      from: 0,
      to: end,
      duration: end,
      onUpdate: (clock) => playUntil(clock.getValue() ?? end),
      onComplete: () => {
        this.scenePlaying = null
        this.showPosition() // the last dust may settle after the scene
      },
    })
  }

  private play(cue: Cue, cast: Cast): void {
    switch (cue.do) {
      case 'face': {
        const character = cast[cue.who]
        const distance = character ? this.feetOn(cue.toward).x - character.ground.x : 0
        if (Math.abs(distance) > 1) character?.face(distance < 0 ? 'left' : 'right')
        break
      }
      case 'travel': {
        // Around the king means towards the middle of the board: there is no room behind him
        const inwards = this.feetOn(cue.to).y > this.layout.top + this.layout.size / 2 ? -1 : 1
        const bend = cue.around ? inwards * 0.55 : 0
        void cast[cue.who]?.travelTo(cue.to, cue.ms, { short: cue.short, bend })
        break
      }
      case 'slide':
        void cast[cue.who]?.slideTo(cue.to, cue.ms)
        break
      case 'play':
        void cast[cue.who]?.play(cue.action, cue.ms)
        break
      case 'become': {
        const { mover, moverOn } = cast
        const piece = { type: cue.type, color: mover.color }
        cast.mover = this.create(piece)
        cast.mover.standAt(mover.ground, MOVING)
        this.characters.set(moverOn, cast.mover)
        mover.destroy()
        break
      }
      case 'bolt': {
        const { mover, rival } = cast
        if (!rival) break
        this.effects.bolt(mover.lantern, rival.heart, this.layout.square, mover.color, IN_FRONT, cue.ms)
        break
      }
      case 'zoom': {
        if (!cue.on) {
          this.camera.zoomOut(cue.ms)
          break
        }
        if (!this.closeUps()) break
        const { x, y } = this.feetOn(cue.on)
        this.camera.zoomIn({ x, y: y - this.layout.square / 2 }, this.layout, cue.ms)
        break
      }
      case 'sound':
        playSound(cue.sound)
        break
      case 'effect': {
        const character = cast[cue.on]
        if (character) this.playEffect(cue.effect, character, cue.ms)
        break
      }
    }
  }

  private playEffect(effect: Effect, character: PuppetCharacter, ms: number): void {
    const { effects } = this
    const { square } = this.layout
    const { ground, heart, color } = character

    switch (effect) {
      case 'dust':
        return effects.dust(ground, square, this.depthAt(ground.y) + 0.4, ms)
      case 'puff':
        return effects.puff(ground, square, IN_FRONT, ms)
      case 'hit':
        return effects.hit(heart, square, IN_FRONT, ms)
      case 'slash': {
        const { x, y } = heart
        const side = character.facesRight ? 1 : -1
        return effects.slash({ x: x + side * square * 0.35, y }, square, side > 0, IN_FRONT, ms)
      }
      case 'light':
        return effects.light(character.lantern, square, color, this.depthAt(ground.y) - 0.1, ms)
      case 'burst':
        return effects.burst(heart, square, color, this.depthAt(ground.y) - 0.1, ms)
      case 'afterimage':
        this.leaving.push(character.leaveCopy(ms))
        return
      case 'shake':
        return this.camera.shake(ms)
    }
  }

  /** Characters lower on the screen are in front, also on their way. A leaping knight is in front of everyone. */
  private sortByDepth({ mover, rook, rival }: Cast): void {
    mover.setDepth(mover.type === 'n' ? MOVING : this.depthAt(mover.ground.y) + 0.2)
    rook?.setDepth(this.depthAt(rook.ground.y) + 0.1)
    rival?.setDepth(this.depthAt(rival.ground.y))
  }

  private depthAt(y: number): number {
    return STANDING + (y - this.layout.top) / Math.max(1, this.layout.square) - 1
  }

  /** Jumps to the end of whatever is moving. */
  private finish(): void {
    this.stop()
    this.showPosition()
  }

  private stop(): void {
    this.scenePlaying?.stop()
    this.scenePlaying = null
    this.turning?.stop()
    this.turning = null
    this.effects.clear()
    this.camera.reset()
  }

  /** Puts every character where chess.js says it stands. */
  private showPosition(): void {
    for (const character of this.leaving) character.destroy()
    this.leaving = []

    const occupied = new Set(this.position.pieces.map(({ square }) => square))
    for (const [square, character] of this.characters) {
      if (occupied.has(square)) continue
      character.destroy()
      this.characters.delete(square)
    }
    for (const piece of this.position.pieces) this.place(piece)
    this.dress(true)
  }

  /** Stands one character on its square, with a new one if another piece stood there. */
  private place(piece: PlacedPiece): void {
    const { square, type, color } = piece
    let character = this.characters.get(square)
    if (character?.type !== type || character.color !== color) {
      character?.destroy()
      character = this.create(piece)
      this.characters.set(square, character)
    }

    const feet = this.feetOn(square)
    character.standAt(feet, this.depthAt(feet.y))
    if (square === this.lifted) character.raise(this.liftOf(square), true)
  }

  private create(piece: { type: PieceSymbol; color: Color }): PuppetCharacter {
    return new PuppetCharacter(this.scene, piece, this.layout.square, (to) => this.feetOn(to))
  }

  /** Lights the lanterns of the side to move. Once a scene has ended, a king who is mated kneels. */
  private dress(ended: boolean): void {
    const { turn, result } = this.position
    for (const character of this.characters.values()) {
      const theirTurn = character.color === turn
      character.dress({
        glowing: theirTurn && !result,
        beaten: ended && theirTurn && result?.reason === 'checkmate',
      })
    }
  }

  private feetOn(square: Square): { x: number; y: number } {
    return feetOf(this.layout, square, false)
  }

  private liftOf(square: Square): number {
    return this.feetOn(square).y - feetOf(this.layout, square, true).y
  }
}
