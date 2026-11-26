export const levels = ['L', 'M', 'Q', 'H'] as const
export type Level = (typeof levels)[number]
export const dataSize = { L: 19, M: 16, Q: 13, H: 9 }
export const BLOCK_WORDS = 26
const FORMAT_GENERATOR = 0x537
const FORMAT_XOR = 0x5412
const formatLevel = { L: 1, M: 0, Q: 3, H: 2 }
// Version 1 geometry and format constants are fixed by the QR specification.
export const size = 21
const TIMING_AXIS = 6
const FORMAT_CHECK_BITS = 10
const FINDER_CENTERS = [
  [3, 3],
  [17, 3],
  [3, 17]
]
export type Grid = boolean[][]
export type Role = 'finder' | 'separator' | 'timing' | 'format' | 'dark' | 'data' | 'parity'
type Point = [number, number]
type Module = { role: Role; index?: number }
const axis = Array.from({ length: size }, (_, i) => i)
const blank = <T>(value: T) => axis.map(() => axis.map(() => value))
const firstFormat: Point[] = [
  [8, 0],
  [8, 1],
  [8, 2],
  [8, 3],
  [8, 4],
  [8, 5],
  [8, 7],
  [8, 8],
  [7, 8],
  [5, 8],
  [4, 8],
  [3, 8],
  [2, 8],
  [1, 8],
  [0, 8]
]
const secondFormat: Point[] = Array.from({ length: 15 }, (_, i) => (i < 8 ? [20 - i, 8] : [8, 6 + i]))
const copies = [firstFormat, secondFormat]
const bit = (value: number, index: number) => Boolean((value >>> index) & 1)
export function formatBits(level: Level, mask: number) {
  const data = (formatLevel[level] << 3) | mask
  let remainder = data
  for (let i = 0; i < FORMAT_CHECK_BITS; i++) {
    remainder <<= 1
    if (remainder & (1 << FORMAT_CHECK_BITS)) remainder ^= FORMAT_GENERATOR
  }
  return ((data << 10) | remainder) ^ FORMAT_XOR
}
const maskFns = [
  (x: number, y: number) => (x + y) % 2,
  (_x: number, y: number) => y % 2,
  (x: number) => x % 3,
  (x: number, y: number) => (x + y) % 3,
  (x: number, y: number) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2,
  (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3),
  (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2,
  (x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2
]
export function layout(level: Level, mask: number) {
  const grid = blank(false)
  const metadata = blank<Module | undefined>(undefined)
  const set = (x: number, y: number, role: Role, value: boolean) => {
    metadata[y][x] = { role }
    grid[y][x] = value
  }
  for (const [cx, cy] of FINDER_CENTERS) {
    for (let y = Math.max(0, cy - 4); y <= Math.min(20, cy + 4); y++)
      for (let x = Math.max(0, cx - 4); x <= Math.min(20, cx + 4); x++) {
        const distance = Math.max(Math.abs(x - cx), Math.abs(y - cy))
        set(x, y, distance === 4 ? 'separator' : 'finder', distance !== 2 && distance !== 4)
      }
  }
  for (let i = 8; i <= 12; i++) {
    set(i, 6, 'timing', i % 2 === 0)
    set(6, i, 'timing', i % 2 === 0)
  }
  const formatWord = formatBits(level, mask)
  for (const copy of copies) {
    for (let i = 0; i < copy.length; i++) {
      const [x, y] = copy[i]
      set(x, y, 'format', bit(formatWord, i))
    }
  }
  set(8, 13, 'dark', true)
  const positions: Point[] = []
  // Zigzag through pairs of columns. Column six is the vertical timing pattern.
  let up = true
  for (let right = 20; right >= 1; right -= 2) {
    if (right === TIMING_AXIS) right--
    for (const row of axis) {
      const y = up ? 20 - row : row
      for (const x of [right, right - 1])
        if (!metadata[y][x]) {
          const index = positions.length
          metadata[y][x] = { role: index < dataSize[level] * 8 ? 'data' : 'parity', index }
          positions.push([x, y])
        }
    }
    up = !up
  }
  return { grid, metadata: metadata as Module[][], positions }
}
export function matrix(level: Level, mask: number, words: number[]) {
  const result = layout(level, mask)
  for (let index = 0; index < result.positions.length; index++) {
    const [x, y] = result.positions[index]
    const rawBit = bit(words[Math.floor(index / 8)], 7 - (index % 8))
    result.grid[y][x] = rawBit !== maskFlips(mask, x, y)
  }
  return result
}
export function penalty(grid: Grid) {
  let score = 0
  // N1: long runs; N3: finder-like patterns in either reading direction.
  const lines = [...grid, ...axis.map((x) => grid.map((row) => row[x]))]
  for (const line of lines) {
    const digits = line.map(Number).join('')
    for (const run of digits.match(/0+|1+/g) ?? []) if (run.length >= 5) score += run.length - 2
    for (let i = 0; i <= size - 11; i++) {
      const sample = digits.slice(i, i + 11)
      if (sample === '00001011101' || sample === '10111010000') score += 40
    }
  }
  // N2: each monochrome 2 by 2 block costs three points.
  for (let y = 1; y < size; y++)
    for (let x = 1; x < size; x++) {
      const value = grid[y][x]
      if (value === grid[y - 1][x] && value === grid[y][x - 1] && value === grid[y - 1][x - 1]) score += 3
    }
  // N4: ten points for every complete five percent away from half dark.
  const dark = grid.flat().filter(Boolean).length
  return score + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10
}

/** True when the selected mask inverts the displayed payload bit at this coordinate. */
export function maskFlips(mask: number, x: number, y: number) {
  return maskFns[mask](x, y) === 0
}
export function selectFormat(grid: Grid) {
  const votes = copies.map((copy) => {
    let best: { level: Level; mask: number } | undefined
    for (const level of levels)
      for (let mask = 0; mask < 8; mask++) {
        const word = formatBits(level, mask)
        const distance = copy.filter(([x, y], i) => grid[y][x] !== bit(word, i)).length
        if (distance <= 3) best = { level, mask }
      }
    return best
  })
  const [a, b] = votes
  if (a && b && (a.level !== b.level || a.mask !== b.mask)) return
  return a ?? b
}
