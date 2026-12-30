const MOODS = [
  'Brave', 'Calm', 'Clever', 'Daring', 'Eager', 'Gentle', 'Jolly', 'Keen',
  'Lucky', 'Merry', 'Nimble', 'Noble', 'Proud', 'Quick', 'Sly', 'Witty',
]
const PIECES = ['Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King']

/** A name such as "Brave Rook 42". The same guest always has the same one, on every phone. */
export function guestName(id: string): string {
  let hash = 7
  for (const letter of id) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0
  const mood = MOODS[hash % MOODS.length]
  const piece = PIECES[Math.floor(hash / MOODS.length) % PIECES.length]
  return `${mood} ${piece} ${10 + (Math.floor(hash / 96) % 90)}`
}
