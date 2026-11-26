import {size, type Grid} from './qr'

export const patterns = ['Random', 'Rectangle', 'Scratch', 'Burst'] as const
export type Pattern = typeof patterns[number]
export type Brush = 'Erase' | 'Flip'
export const copyGrid = (grid: Grid) => grid.map(row => [...row])
export function paint(grid: Grid, x: number, y: number, brush: number, mode: Brush, visited: Set<number>) {
  const low = Math.floor((brush-1)/2)
  for (let row = y-low; row < y-low+brush; row++) {
    for (let col = x-low; col < x-low+brush; col++) {
      if (row < 0 || col < 0 || row >= size || col >= size) continue
      const index = row*size+col
      if (visited.has(index)) continue
      visited.add(index)
      grid[row][col] = mode === 'Flip' && !grid[row][col]
    }
  }
}
export function random(seed: number) {
  let value = seed >>> 0
  return () => {
    value = (Math.imul(value,1664525)+1013904223) >>> 0
    return value/4294967296
  }
}
export function damage(grid: Grid, pattern: Pattern, amount: number, seed: number, mode: Brush = 'Flip', eligible?: ReadonlySet<number>) {
  const next = copyGrid(grid)
  const rng = random(seed)
  const x = Math.floor(rng()*size), y = Math.floor(rng()*size)
  const slope = (rng()-.5)*2
  const positions = grid.flatMap((row, r) => row.map((_, c) => {
    const dx = Math.abs(c-x), dy = Math.abs(r-y)
    const jitter = rng()
    const rank = pattern === 'Random' ? jitter : pattern === 'Rectangle' ? Math.max(dx,dy*1.5) :
      pattern === 'Scratch' ? Math.abs(r-y-slope*(c-x)) : dx*dx+dy*dy
    return {r,c,rank,jitter}
  }))
  const candidates=eligible ? positions.filter(({r,c})=>eligible.has(r*size+c)) : positions
  candidates.sort((a,b) => a.rank-b.rank || a.jitter-b.jitter)
  const visited = new Set<number>()
  candidates.slice(0,amount).forEach(({r,c}) => paint(next,c,r,1,mode,visited))
  return next
}
