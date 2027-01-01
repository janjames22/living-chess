// The sounds, made from plain maths when the app opens. There are no sound files, so
// nothing has to load, and nothing here belongs to anyone else. soundPlayer.ts plays them.

export const SAMPLE_RATE = 32000

/** One struck or sung note that dies away. */
interface Note {
  /** When it starts, in milliseconds. */
  at?: number
  hz: number
  /** Slides to this pitch while it fades. */
  to?: number
  /** After this many milliseconds it is about a third as loud. */
  fade: number
  /** Swells for this long first. Struck things have next to none. */
  swell?: number
  loud: number
}

/** A rush of air, or the scrape and crack of a blow. */
interface Rush {
  at?: number
  ms: number
  /** The middle of the band of noise, at the start and at the end. */
  hz: number
  to?: number
  /** Below 1 is a narrow band, which whistles. Above 1 is wide. */
  width?: number
  /** Where it is loudest, from 0 (a blow) to 1. */
  peak?: number
  loud: number
}

interface Recipe {
  ms: number
  /** How loud it is beside the others, from 0 to 1. */
  loud: number
  /** Plays a little higher or lower each time, so that steps don't sound like a machine. Not for music. */
  varies?: boolean
  /** Presses the sound together, which adds higher tones. A phone's small speaker can't play deep ones. */
  drive?: number
  notes?: Note[]
  rushes?: Rush[]
}

/** A bell: its own note and the crooked ones above it. */
const bell = (at: number, hz: number, fade: number, loud: number): Note[] => [
  { at, hz, fade, loud, swell: 2 },
  { at, hz: hz * 2.01, fade: fade * 0.55, loud: loud * 0.4, swell: 2 },
  { at, hz: hz * 3.02, fade: fade * 0.3, loud: loud * 0.16, swell: 2 },
]

/** A hoof on wood is hollow and bright, like two halves of a coconut. */
const hoof = (at: number, loud: number, pitch = 1): Note[] => [
  { at, hz: 760 * pitch, to: 700 * pitch, fade: 22, loud },
  { at, hz: 1320 * pitch, fade: 13, loud: loud * 0.6 },
  { at, hz: 2230 * pitch, fade: 6, loud: loud * 0.35 },
]

const RECIPES = {
  /** A piece is picked up. */
  lift: {
    ms: 90, loud: 0.3, varies: true,
    notes: [{ hz: 880, to: 1040, fade: 16, loud: 0.8 }, { hz: 1760, fade: 7, loud: 0.3 }],
  },
  /** A wooden piece is put down, when animations are off. */
  place: {
    ms: 200, loud: 0.6, varies: true,
    notes: [{ hz: 390, to: 360, fade: 34, loud: 1 }, { hz: 1040, fade: 17, loud: 0.5 }, { hz: 2150, fade: 7, loud: 0.3 }],
    rushes: [{ ms: 14, hz: 2400, width: 1.5, peak: 0, loud: 0.5 }],
  },
  /** Pip's little boots, and Vesna's. */
  step: {
    ms: 110, loud: 0.42, varies: true,
    notes: [{ hz: 300, to: 220, fade: 18, loud: 1 }, { hz: 640, fade: 11, loud: 0.6 }],
    rushes: [{ ms: 30, hz: 1500, width: 1.4, peak: 0.05, loud: 0.55 }],
  },
  hoof: {
    ms: 130, loud: 0.45, varies: true,
    notes: hoof(0, 1),
    rushes: [{ ms: 12, hz: 2600, width: 1.4, peak: 0, loud: 0.3 }],
  },
  /** Bram's horse takes off. */
  leap: {
    ms: 420, loud: 0.3, varies: true,
    rushes: [{ ms: 420, hz: 420, to: 1500, width: 0.9, peak: 0.45, loud: 1 }],
  },
  /** All four hooves come down. */
  gallopEnd: {
    ms: 320, loud: 0.75, varies: true, drive: 2,
    notes: [...hoof(0, 0.5), ...hoof(48, 0.65, 0.88), { hz: 180, to: 90, fade: 55, loud: 1 }, { hz: 360, to: 260, fade: 30, loud: 0.5 }],
    rushes: [{ ms: 130, hz: 600, width: 1.3, peak: 0.03, loud: 0.9 }],
  },
  /** One of Dolm's stone feet. */
  stomp: {
    ms: 420, loud: 0.8, varies: true, drive: 3,
    notes: [{ hz: 150, to: 70, fade: 75, loud: 1 }, { hz: 330, to: 215, fade: 42, loud: 0.7 }, { hz: 560, to: 430, fade: 22, loud: 0.35 }],
    rushes: [
      { ms: 180, hz: 480, to: 300, width: 1.4, peak: 0.03, loud: 1.2 },
      { ms: 240, at: 20, hz: 1500, to: 800, width: 1.2, peak: 0.1, loud: 0.3 }, // grit
    ],
  },
  /** One slow step of Aldric, and his cape behind him. */
  tread: {
    ms: 380, loud: 0.6, varies: true, drive: 2,
    notes: [{ hz: 190, to: 120, fade: 40, loud: 1 }, { hz: 410, to: 340, fade: 24, loud: 0.6 }],
    rushes: [{ ms: 340, at: 30, hz: 1300, to: 700, width: 1, peak: 0.3, loud: 0.4 }],
  },
  /** Orla floats by. */
  glide: {
    ms: 950, loud: 0.3,
    notes: [
      { hz: 587, fade: 260, swell: 160, loud: 0.6 },
      { at: 70, hz: 880, fade: 240, swell: 160, loud: 0.45 },
      { at: 150, hz: 1175, fade: 220, swell: 140, loud: 0.3 },
    ],
    rushes: [{ ms: 800, hz: 3200, to: 4200, width: 0.8, peak: 0.4, loud: 0.12 }],
  },
  /** Vesna is gone before you hear her. */
  dash: {
    ms: 330, loud: 0.42, varies: true,
    rushes: [{ ms: 330, hz: 700, to: 2600, width: 0.8, peak: 0.55, loud: 1 }],
  },
  /** Pip's spear. */
  jab: {
    ms: 200, loud: 0.9, varies: true, drive: 1.5,
    notes: [{ hz: 420, to: 220, fade: 34, loud: 1 }, { hz: 2840, fade: 28, loud: 0.16 }, { hz: 4210, fade: 18, loud: 0.1 }],
    rushes: [{ ms: 45, hz: 2000, width: 1.5, peak: 0.02, loud: 0.7 }],
  },
  /** Vesna's blade. */
  slash: {
    ms: 480, loud: 0.6, varies: true,
    notes: [{ at: 40, hz: 2960, fade: 110, loud: 0.2 }, { at: 40, hz: 4430, fade: 85, loud: 0.14 }, { at: 40, hz: 5870, fade: 60, loud: 0.1 }],
    rushes: [{ ms: 190, hz: 5200, to: 1500, width: 1, peak: 0.25, loud: 1 }],
  },
  /** Orla throws her bolt. */
  cast: {
    ms: 260, loud: 0.45,
    notes: [{ hz: 1760, to: 590, fade: 75, swell: 8, loud: 0.8 }, { hz: 2640, to: 880, fade: 50, swell: 8, loud: 0.35 }],
    rushes: [{ ms: 160, hz: 3800, to: 2000, width: 0.9, peak: 0.2, loud: 0.3 }],
  },
  /** And it lands. */
  zap: {
    ms: 520, loud: 0.6,
    notes: [...bell(0, 1175, 120, 0.5), ...bell(25, 1760, 90, 0.3), { hz: 420, to: 130, fade: 45, loud: 1 }],
    rushes: [{ ms: 70, hz: 2800, to: 1200, width: 1.4, peak: 0.02, loud: 0.5 }],
  },
  /** Dolm's shoulder. */
  slam: {
    ms: 520, loud: 0.85, varies: true, drive: 3.5,
    notes: [{ hz: 170, to: 66, fade: 90, loud: 1 }, { hz: 390, to: 250, fade: 52, loud: 0.8 }, { hz: 640, to: 510, fade: 30, loud: 0.5 }],
    rushes: [{ ms: 190, hz: 900, to: 380, width: 1.4, peak: 0.02, loud: 1.6 }],
  },
  /** Aldric's sceptre on a helmet. */
  bonk: {
    ms: 330, loud: 0.75, varies: true,
    notes: [{ hz: 430, to: 330, fade: 75, loud: 1 }, { hz: 1130, to: 950, fade: 32, loud: 0.4 }, { hz: 1990, fade: 14, loud: 0.2 }],
    rushes: [{ ms: 14, hz: 1800, width: 1.4, peak: 0, loud: 0.5 }],
  },
  /** A captured character is gone in a puff of dust. */
  puff: {
    ms: 380, loud: 0.6, varies: true,
    notes: [{ hz: 300, to: 150, fade: 40, swell: 8, loud: 0.12 }],
    rushes: [{ ms: 380, hz: 850, to: 380, width: 1.1, peak: 0.12, loud: 1 }],
  },
  /** Dolm plants his shield beside the king. */
  shield: {
    ms: 620, loud: 0.8, drive: 1.6,
    notes: [
      { hz: 165, to: 95, fade: 65, loud: 1 }, { hz: 419, fade: 130, loud: 0.5 }, { hz: 633, fade: 100, loud: 0.38 },
      { hz: 1207, fade: 70, loud: 0.15 }, { hz: 1874, fade: 42, loud: 0.1 },
    ],
    rushes: [{ ms: 90, hz: 900, width: 1.5, peak: 0.02, loud: 0.5 }],
  },
  /** Pip stands up as someone new. */
  promote: {
    ms: 1300, loud: 0.6,
    notes: [587, 740, 880, 1175, 1480].flatMap((hz, i) => bell(i * 65, hz, 260 + i * 25, 0.5)),
    rushes: [{ ms: 700, hz: 3500, to: 5500, width: 0.9, peak: 0.45, loud: 0.1 }],
  },
  /** The king is in danger. */
  check: {
    ms: 700, loud: 0.65,
    notes: [...bell(0, 587, 110, 0.8), ...bell(130, 880, 190, 0.9)],
  },
  /** Somebody has won. */
  end: {
    ms: 2200, loud: 0.8,
    notes: [
      { hz: 147, fade: 420, loud: 0.5 },
      ...[294, 440, 587, 740, 880].flatMap((hz, i) => bell(i * 75, hz, 620, 0.42)),
    ],
    rushes: [{ ms: 200, hz: 300, width: 1.4, peak: 0.02, loud: 0.25 }],
  },
  /** Nobody has. */
  draw: {
    ms: 1500, loud: 0.55,
    notes: [...bell(0, 440, 260, 0.6), ...bell(0, 587, 260, 0.45), ...bell(260, 392, 420, 0.6), ...bell(260, 587, 420, 0.45)],
  },
} satisfies Record<string, Recipe>

export type Sound = keyof typeof RECIPES
export const SOUNDS = Object.keys(RECIPES) as Sound[]

export const varies = (sound: Sound): boolean => (RECIPES[sound] as Recipe).varies ?? false

/** Works out a sound: one number from -1 to 1 for every moment. The same every time. */
export function render(sound: Sound): Float32Array<ArrayBuffer> {
  const { ms, loud, drive, notes = [], rushes = [] }: Recipe = RECIPES[sound]
  const samples = new Float32Array(Math.ceil((ms / 1000) * SAMPLE_RATE))
  for (const note of notes) addNote(samples, note)
  rushes.forEach((rush, i) => addRush(samples, rush, i + 1))

  if (drive) {
    const top = loudest(samples)
    samples.forEach((value, i) => (samples[i] = Math.tanh((value / top) * drive)))
  }

  // No click at the end, and as loud as the recipe says
  const tail = Math.min(samples.length, Math.round(0.03 * SAMPLE_RATE))
  for (let i = 0; i < tail; i++) samples[samples.length - 1 - i] *= i / tail
  const top = loudest(samples)
  return samples.map((value) => (value / top) * loud)
}

const loudest = (samples: Float32Array) => samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0)

function addNote(samples: Float32Array, { at = 0, hz, to = hz, fade, swell = 0.8, loud }: Note): void {
  const start = Math.round((at / 1000) * SAMPLE_RATE)
  let turn = 0
  for (let i = start; i < samples.length; i++) {
    const ms = ((i - start) / SAMPLE_RATE) * 1000
    const left = Math.exp(-ms / fade)
    turn += (to + (hz - to) * left) / SAMPLE_RATE
    samples[i] += Math.sin(turn * 2 * Math.PI) * left * Math.min(1, ms / swell) * loud
  }
}

/** Noise through a filter that lets one band through, and can slide up or down. */
function addRush(samples: Float32Array, { at = 0, ms, hz, to = hz, width = 1, peak = 0.1, loud }: Rush, seed: number): void {
  const start = Math.round((at / 1000) * SAMPLE_RATE)
  const length = Math.min(samples.length - start, Math.round((ms / 1000) * SAMPLE_RATE))
  const random = randomFrom(seed)
  const filter = { low: 0, band: 0, low2: 0, band2: 0 } // twice the same, or too much hiss gets through
  for (let i = 0; i < length; i++) {
    const t = i / length
    const f = 2 * Math.sin((Math.PI * (hz * (to / hz) ** t)) / SAMPLE_RATE)
    filter.low += f * filter.band
    filter.band += f * (random() * 2 - 1 - filter.low - width * filter.band)
    filter.low2 += f * filter.band2
    filter.band2 += f * (filter.band * width - filter.low2 - width * filter.band2)
    const swell = t < peak ? t / peak : ((1 - t) / (1 - peak)) ** 2
    samples[start + i] += filter.band2 * width * swell * loud * 2
  }
}

/** The same noise every time, so that a sound never changes by itself. */
function randomFrom(seed: number): () => number {
  let state = seed * 0x9e3779b9
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}
