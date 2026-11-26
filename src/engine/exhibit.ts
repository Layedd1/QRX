import { encode, decode, type Grid, type DecodeResult } from './qr'
import { copyGrid, random } from './damage'
export type SymbolGrid = ReturnType<typeof encode>
export const hex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()
export function changes(qr: SymbolGrid, grid: Grid) {
  const words = new Set<number>()
  let structural = 0,
    modules = 0,
    format = 0
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if (grid[y][x] === qr.grid[y][x]) continue
      modules++
      const cell = qr.metadata[y][x]
      if (cell.role === 'format') format++
      if (cell.index === undefined) structural++
      else words.add(Math.floor(cell.index / 8))
    }
  }
  return { words, structural, modules, format }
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
  const bits: number[] = []
  for (let i = 0; i < Math.min(4, bound); i++) {
    const word = 2 + i * 3
    // Several damaged squares share this address. The decoder pays for one symbol.
    for (let bit = 0; bit <= i; bit++) bits.push(word * 8 + bit)
  }
  return flipBits(qr, bits)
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
