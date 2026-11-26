import { size } from './qr'
import { copyGrid, random } from './damage'
import { changes, type SymbolGrid } from './exhibit'

export const presets = [
  'Scratch',
  'Circular stain',
  'Rectangular obstruction',
  'Random noise',
  'Corner damage',
  'Central obstruction',
  'Concentrated bytes',
  'Distributed bytes'
] as const
export type Preset = (typeof presets)[number]
export interface DamagePlan {
  pattern: Preset
  amount: number
  x: number
  y: number
  seed: number
}
export const startingPlan: DamagePlan = { pattern: 'Distributed bytes', amount: 8, x: 20, y: 20, seed: 42 }

function rankedFootprint(qr: SymbolGrid, plan: DamagePlan) {
  const { pattern, x, y, seed } = plan
  const nextRandom = random(seed)
  const slope = (nextRandom() - 0.5) * 0.8
  const cells: { x: number; y: number; rank: number }[] = []
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const dx = column - x,
        dy = row - y
      let rank = dx * dx + dy * dy
      switch (pattern) {
        case 'Scratch':
          rank = Math.abs(dy - slope * dx) * 4 + Math.abs(dx) * 0.1
          break
        case 'Rectangular obstruction':
          rank = Math.max(Math.abs(dx), Math.abs(dy) * 2)
          break
        case 'Corner damage':
          rank = Math.abs(dx) + Math.abs(dy)
          break
        case 'Central obstruction':
          rank = Math.max(Math.abs(dx), Math.abs(dy))
          break
        case 'Random noise':
          cells.push({ x: (column + x) % size, y: (row + y) % size, rank: nextRandom() })
          continue
      }
      cells.push({ x: column, y: row, rank: rank + nextRandom() * 0.001 })
    }
  }
  cells.sort((a, b) => a.rank - b.rank)
  if (pattern === 'Concentrated bytes' || pattern === 'Distributed bytes') {
    // Start at the payload cell nearest the chosen anchor. Both orders visit each bit exactly once.
    const first = cells.find((cell) => qr.metadata[cell.y][cell.x].index !== undefined)!
    const start = qr.metadata[first.y][first.x].index!
    const ordered = []
    for (let i = 0; i < qr.positions.length; i++) {
      let offset = i
      if (pattern === 'Distributed bytes')
        offset = (i % qr.words.length) * 8 + Math.floor(i / qr.words.length)
      const [column, row] = qr.positions[(start + offset) % qr.positions.length]
      ordered.push({ x: column, y: row })
    }
    return ordered
  }
  return cells
}

/** Choose a footprint first, then alter its cells. Erasure addresses depend only on the footprint. */
export function simulate(qr: SymbolGrid, plan: DamagePlan) {
  const footprint = rankedFootprint(qr, plan).slice(0, plan.amount)
  const addresses = new Set<number>()
  for (const { x, y } of footprint) {
    const index = qr.metadata[y][x].index
    if (index !== undefined) addresses.add(Math.floor(index / 8))
  }
  const grid = copyGrid(qr.grid)
  const flip = plan.pattern === 'Random noise' || plan.pattern.endsWith('bytes')
  for (const { x, y } of footprint) {
    if (flip) grid[y][x] = !grid[y][x]
    else grid[y][x] = plan.pattern === 'Circular stain' // An opaque stain is black; other obstructions are white.
  }
  return { grid, footprint, addresses: Array.from(addresses), counts: changes(qr, grid) }
}
