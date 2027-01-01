// How the code-drawn characters move. Plain maths with no Phaser code, so tests can check it.
import type { PieceSymbol } from 'chess.js'
import type { Action } from './CharacterView'

/** Angles are in degrees and turn forwards. Distances are in hundredths of a square. */
export interface Pose {
  /** How high the whole character is off the ground. */
  hop: number
  /** How far the figure leans and shifts forwards on its base. */
  lean: number
  shift: number
  /** Squash and stretch. A negative width shows the figure turned around. */
  width: number
  height: number
  alpha: number
  /** Turns or shifts single parts. */
  parts: Partial<Record<string, { turn?: number; x?: number; y?: number }>>
  /** For painted characters: which picture shows. Without one, the resting picture. */
  picture?: string
}

export const REST: Pose = { hop: 0, lean: 0, shift: 0, width: 1, height: 1, alpha: 1, parts: {} }

export const ACTION_MS: Record<Exclude<Action, 'rest' | 'move'>, number> = {
  attack: 450,
  hurt: 300,
  defeat: 400,
  special: 600,
  land: 140,
  rise: 350,
  yield: 800,
}

const TAKE_OFF = 0.3 // the knight gallops first, then leaps
const LEAP_START = 0.22 // how much of the way the gallop covers

/** How much of the way a character has covered at time `t`. Both go from 0 to 1. */
export function wayCovered(piece: PieceSymbol, t: number): number {
  switch (piece) {
    case 'n':
      return t < TAKE_OFF
        ? LEAP_START * (t / TAKE_OFF)
        : LEAP_START + (1 - LEAP_START) * ((t - TAKE_OFF) / (1 - TAKE_OFF))
    case 'q':
      return t < 0.5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4 // coils up, dashes, brakes
    case 'b':
      return smooth(t)
    default:
      return t
  }
}

/** The pose on the way to another square, `squares` away. Every way starts and ends at rest. */
export function travelPose(piece: PieceSymbol, t: number, squares: number): Pose {
  const way = wayCovered(piece, t)
  const under = fadeInOut(t)
  // Steps follow the distance, not the time, so the feet don't slide
  const step = (perSquare: number) => way * Math.max(1, Math.round(squares * perSquare)) * Math.PI

  switch (piece) {
    case 'p': {
      const running = squares >= 2
      const stride = Math.sin(step(2)) * (running ? 40 : 28)
      return {
        ...REST,
        hop: Math.abs(Math.sin(step(2))) * (running ? 9 : 6),
        lean: under * (running ? 14 : 6),
        parts: {
          legBack: { turn: stride },
          legFront: { turn: -stride },
          head: { turn: Math.sin(step(2)) * 7 }, // the helmet wobbles
          arm: { turn: under * 10 - stride / 5 },
        },
      }
    }
    case 'n': {
      if (t < TAKE_OFF) {
        const beat = Math.sin((t / TAKE_OFF) * 2 * Math.PI)
        return {
          ...REST,
          hop: Math.abs(beat) * 6,
          lean: beat * 9 - 14 * smooth(t / TAKE_OFF),
          parts: gallop(beat * 35),
        }
      }
      const leap = (t - TAKE_OFF) / (1 - TAKE_OFF)
      const height = 4 * leap * (1 - leap)
      return {
        ...REST,
        hop: height * 105,
        lean: (1 - smooth(leap)) * -14 + Math.sin(leap * Math.PI) ** 2 * (leap - 0.4) * 40,
        width: 1 - height * 0.05,
        height: 1 + height * 0.08,
        parts: gallop(-55 * height),
      }
    }
    case 'b':
      return {
        ...REST,
        hop: under * 9 + Math.sin(t * 2 * Math.PI) * under * 2,
        lean: under * 8,
        parts: { head: { turn: under * -5 }, arm: { turn: under * 12 }, torso: { turn: under * 4 } },
      }
    case 'r': {
      const tread = Math.sin(step(1))
      const landing = under * (1 - Math.abs(tread))
      return {
        ...REST,
        hop: Math.abs(tread) * 8,
        lean: Math.sin(step(1)) * 8,
        width: 1 + landing * 0.06,
        height: 1 - landing * 0.07,
        parts: {
          legBack: { turn: tread * 22 },
          legFront: { turn: tread * -22 },
          arm: { turn: tread * 25 },
          shield: { turn: tread * -10 },
        },
      }
    }
    case 'q':
      return {
        ...REST,
        hop: under * 3,
        lean: under * 26,
        width: 1 + under * 0.08,
        height: 1 - under * 0.06,
        parts: { arm: { turn: under * -105, x: under * -8 }, head: { turn: under * -10 } },
      }
    case 'k': {
      const tread = Math.sin(step(1))
      return {
        ...REST,
        hop: Math.abs(tread) * 4,
        lean: under * 5 + tread * 3,
        parts: {
          cape: { turn: under * 13 }, // it drags behind him
          crown: { turn: tread * -6 },
          arm: { turn: tread * -12, y: Math.abs(tread) * -5 }, // the sceptre is his walking stick
        },
      }
    }
  }
}

/** The same way for a painted character. Its legs are in the pictures, which follow the distance too. */
export function paintedTravelPose(piece: PieceSymbol, t: number, squares: number): Pose {
  const pose = travelPose(piece, t, squares)
  if (t <= 0 || t >= 1) return pose
  if (piece === 'n') return paintedLeap(pose, t)

  // Two pictures for every step: feet apart when he is down, and together when he is up
  // Vesna is so fast that more steps would only flicker, and she leans in her pictures already.
  // Orla takes no steps: her pictures show her robe swaying, which is slower
  const sways = piece === 'q' || piece === 'b'
  const steps = sways ? Math.max(2, Math.round(squares / 2)) : Math.max(1, Math.round(squares * (piece === 'p' ? 2 : 1)))
  const picture = Math.floor(wayCovered(piece, t) * steps * 2 + 0.5) % 4
  return { ...pose, lean: sways ? pose.lean / 3 : pose.lean, picture: `move-${picture + 1}` }
}

/** One round of gallop pictures. Then the horse rears up, leaps, and comes down with its front legs first. */
function paintedLeap(pose: Pose, t: number): Pose {
  if (t < TAKE_OFF) {
    return { ...pose, lean: pose.lean / 3, picture: `move-${Math.floor((t / TAKE_OFF) * 4) + 1}` }
  }
  const leap = (t - TAKE_OFF) / (1 - TAKE_OFF)
  return { ...pose, lean: pose.lean / 2, picture: leap < 0.14 ? 'attack-1' : leap < 0.65 ? 'special-1' : 'attack-2' }
}

/** An action for a painted character. The picture shows the pose, so the figure itself bends less. */
export function paintedActionPose(piece: PieceSymbol, action: Exclude<Action, 'move'>, t: number): Pose {
  const pose = actionPose(piece, action, t)
  switch (action) {
    case 'attack': {
      const picture = t < 0.35 ? 'attack-1' : t < 0.65 ? 'attack-2' : 'attack-3'
      // Vesna spins while she winds up, so that she faces her rival when the slash lands
      const width = piece === 'q' ? Math.cos(smooth(t / 0.35) * 2 * Math.PI) : pose.width
      return { ...pose, width, lean: pose.lean / 3, picture: t <= 0 || t > 0.9 ? undefined : picture }
    }
    case 'hurt':
      return { ...pose, lean: pose.lean / 2, picture: t <= 0 || t >= 1 ? undefined : 'hurt-1' }
    case 'defeat':
      return {
        ...pose,
        lean: pose.lean / 8,
        width: 1,
        height: 1,
        picture: t < 0.35 ? 'hurt-1' : 'defeat-1',
      }
    case 'special':
      if (piece === 'q') return { ...pose, lean: pose.lean / 4, picture: t > 0.12 && t < 0.88 ? 'special-1' : undefined }
      // Dolm's picture has the shield in it, and he plants it as he leans in
      if (piece === 'r') return { ...pose, picture: t > 0.12 && t < 0.88 ? 'special-1' : undefined }
      if (piece === 'k') return { ...pose, lean: pose.lean / 3, picture: t > 0.12 && t < 0.88 ? 'special-1' : undefined }
      // The pawn stays on his knees until he becomes the new piece
      return piece === 'p' && t > 0.3 ? { ...REST, picture: 'special-1' } : pose
    case 'yield': {
      // He clutches his crown once more, then sinks to his knees and puts it down
      if (t < 0.4) return { ...REST, picture: t > 0.08 ? 'special-1' : undefined }
      const settling = Math.sin(smooth((t - 0.4) / 0.35) * Math.PI)
      return { ...PAINTED_BEATEN, width: 1 + settling * 0.05, height: 1 - settling * 0.08 }
    }
    default:
      return pose
  }
}

/** How a king stands who has lost: on his knees, with his crown on the ground. */
export const BEATEN: Pose = yieldPose(1)
export const PAINTED_BEATEN: Pose = { ...REST, picture: 'special-2' }

/** The pose at time `t` of an action. Defeat and yield end as they are, the others at rest. */
export function actionPose(piece: PieceSymbol, action: Exclude<Action, 'move'>, t: number): Pose {
  switch (action) {
    case 'rest':
      return REST
    case 'attack':
      return attackPose(piece, t)
    case 'special':
      return specialPose(piece, t)
    case 'hurt': {
      const jolt = Math.sin(t * Math.PI)
      return { ...REST, lean: jolt * -20, shift: jolt * -8, width: 1 - jolt * 0.08, height: 1 + jolt * 0.05 }
    }
    case 'land': {
      const squash = Math.sin(t * Math.PI)
      return { ...REST, width: 1 + squash * 0.1, height: 1 - squash * 0.12 }
    }
    case 'rise':
      return { ...REST, height: 0.5 + 0.5 * smooth(t) + Math.sin(t * Math.PI) * 0.12, width: 1.15 - 0.15 * smooth(t) }
    case 'yield':
      return yieldPose(t)
    case 'defeat': {
      const fall = 1 - (1 - t) ** 2
      return {
        ...REST,
        hop: 4 * t * (1 - t) * 22,
        lean: fall * -85,
        shift: fall * -34,
        width: 1 - fall * 0.25,
        height: 1 - fall * 0.25,
        alpha: 1 - smooth((t - 0.5) * 2),
      }
    }
  }
}

function attackPose(piece: PieceSymbol, t: number): Pose {
  // Winds up to -1, strikes to 1, then comes back to 0
  const blow = t < 0.35 ? -smooth(t / 0.35) : t < 0.5 ? smooth((t - 0.35) / 0.15) * 2 - 1 : 1 - smooth((t - 0.5) * 2)
  const back = Math.max(0, -blow)
  const under = fadeInOut(t)

  switch (piece) {
    case 'p': // a jab with the spear
      return { ...REST, lean: blow * 12, shift: blow * 6, parts: { arm: { turn: under * 78, x: blow * 16, y: under * -4 } } }
    case 'n': // rears up and slams down
      return {
        ...REST,
        hop: back * 14,
        lean: blow * (blow < 0 ? 26 : 12),
        height: 1 - Math.max(0, blow) * 0.1,
        parts: { ...gallop(0), legFront: { turn: back * -60 }, farLegFront: { turn: back * -75 } },
      }
    case 'b': // swings the lantern
      return { ...REST, lean: blow * 7, parts: { arm: { turn: blow * 38, y: back * -8 }, head: { turn: blow * 5 } } }
    case 'r': // shoulder first
      return { ...REST, lean: blow * 18, shift: blow * 14, parts: { arm: { turn: blow * -40 }, shield: { turn: blow * -15 } } }
    case 'q': // one spinning slash
      return { ...REST, hop: under * 5, width: Math.cos(t * 2 * Math.PI), parts: { arm: { turn: under * 45, x: under * 6 } } }
    case 'k': // a single bonk
      return { ...REST, lean: blow * 7, parts: { arm: { turn: blow < 0 ? back * -35 : blow * 80, y: under * -10 } } }
  }
}

function specialPose(piece: PieceSymbol, t: number): Pose {
  const under = fadeInOut(t)

  switch (piece) {
    case 'p': { // kneels, and stays down until he becomes the new piece
      const down = smooth(t)
      return { ...REST, height: 1 - down * 0.3, width: 1 + down * 0.1, parts: { head: { turn: down * 14, y: down * 4 } } }
    }
    case 'n': // rears up
      return {
        ...REST,
        hop: under * 5,
        lean: under * -24,
        parts: { legFront: { turn: under * -55 }, farLegFront: { turn: under * -70 }, rider: { turn: under * 8 } },
      }
    case 'b': // holds the lantern up
      return { ...REST, height: 1 + under * 0.05, parts: { arm: { y: under * -14, turn: under * 6 } } }
    case 'r': // plants the shield
      return { ...REST, lean: under * 5, height: 1 - under * 0.05, parts: { shield: { x: under * 10, y: under * 8 - Math.sin(t * Math.PI * 2) * 6 } } }
    case 'q': // points the blade
      return { ...REST, lean: under * 8, shift: under * 5, parts: { arm: { turn: under * 58, y: under * -4 } } }
    case 'k': // clutches the crown
      return {
        ...REST,
        lean: under * -7,
        parts: { arm: { turn: under * -35, x: under * -10, y: under * -14 }, crown: { turn: under * 10, y: under * 4 }, head: { turn: Math.sin(t * 6 * Math.PI) * under * 5 } },
      }
  }
}

function yieldPose(t: number): Pose {
  const down = smooth(t / 0.5)
  const away = smooth((t - 0.35) / 0.65)
  return {
    ...REST,
    height: 1 - down * 0.22,
    lean: down * 9,
    parts: {
      head: { turn: down * 14, y: down * 3 },
      crown: { turn: away * 24, x: away * 25, y: away * 52 - Math.sin(away * Math.PI) * 14 },
      arm: { turn: down * -12, x: away * -14 },
      cape: { turn: down * 6 },
    },
  }
}

/** Front legs one way, back legs the other. */
function gallop(turn: number): Pose['parts'] {
  return {
    legFront: { turn },
    farLegFront: { turn: turn * 0.7 },
    legBack: { turn: -turn },
    farLegBack: { turn: -turn * 0.7 },
    tail: { turn: Math.abs(turn) * 0.5 },
    rider: { turn: turn * -0.12 },
  }
}

/** 0 at both ends and 1 in between, without corners. */
function fadeInOut(t: number): number {
  return smooth(t / 0.25) * smooth((1 - t) / 0.25)
}

function smooth(t: number): number {
  const x = Math.min(Math.max(t, 0), 1)
  return x * x * (3 - 2 * x)
}
