import { encode, decode, type Grid, type DecodeResult } from './qr'
import { copyGrid, random } from './damage'
export type SymbolGrid = ReturnType<typeof encode>
export const hex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()
export function changes(qr: SymbolGrid, grid: Grid) {
  const words = new Set<number>()
  let structural = 0,
    modules = 0
  qr.grid.forEach((row, y) =>
    row.forEach((bit, x) => {
      if (bit === grid[y][x]) return
      modules++
      const i = qr.metadata[y][x].index
      if (i === undefined) structural++
      else words.add(i >>> 3)
    })
  )
  return { words, structural, modules }
}
export function flipBits(qr: SymbolGrid, indices: number[]) {
  const grid = copyGrid(qr.grid)
  for (const i of indices) {
    const [x, y] = qr.positions[i]
    grid[y][x] = !grid[y][x]
  }
  return grid
}
export const outcome = (result: DecodeResult, message: string) =>
  result.message === undefined
    ? 'Decode failed'
    : result.message === message
      ? 'Verified match'
      : 'Different message'
export function breakGrid(qr: SymbolGrid) {
  const bound = Math.floor(qr.check.length / 2)
  return flipBits(
    qr,
    Array.from({ length: Math.min(4, bound) }, (_, i) => 8 * (2 + i * 3) + i)
  )
}
// Use the same coordinates for each level: Version 1 has one shared placement order.
export function comparison(seed = 42) {
  const qr = encode('QRX', 'H')
  const packed = Array.from({ length: 10 }, (_, i) => i + 12)
  for (let attempt = 0; attempt < 64; attempt++) {
    const rng = random(seed + attempt)
    const spread = Array.from({ length: 10 }, (_, i) => 8 * i + Math.floor(rng() * 8))
    if (decode(flipBits(qr, spread)).message !== 'QRX' || attempt === 63)
      return { packed, spread, seed: seed + attempt }
  }
  throw new Error('Comparison search exhausted')
}
