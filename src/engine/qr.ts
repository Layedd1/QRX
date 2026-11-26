import {correct, parity} from './rs'

export const levels = ['L', 'M', 'Q', 'H'] as const
export type Level = typeof levels[number]
export const dataSize = {L: 19, M: 16, Q: 13, H: 9}
const formatLevel = {L: 1, M: 0, Q: 3, H: 2}
export const size = 21
export type Grid = boolean[][]
export type Role = 'finder' | 'separator' | 'timing' | 'format' | 'dark' | 'data' | 'parity'
type Point = [number, number]
type Module = {role: Role; index?: number}
const axis = Array.from({length: size}, (_, i) => i)
const blank = <T,>(value: T) => axis.map(() => axis.map(() => value))
const firstFormat: Point[] = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]]
const secondFormat: Point[] = Array.from({length: 15}, (_, i) => i < 8 ? [20-i,8] : [8,6+i])
const copies = [firstFormat, secondFormat]
const bit = (value: number, index: number) => Boolean((value >>> index) & 1)
export function formatBits(level: Level, mask: number) {
  const data = (formatLevel[level] << 3) | mask
  let remainder = data
  for (let i = 0; i < 10; i++) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537)
  return ((data << 10) | remainder) ^ 0x5412
}
const maskFns = [
  (x: number, y: number) => (x+y)%2, (_x: number, y: number) => y%2,
  (x: number) => x%3, (x: number, y: number) => (x+y)%3,
  (x: number, y: number) => (Math.floor(y/2)+Math.floor(x/3))%2,
  (x: number, y: number) => x*y%2+x*y%3,
  (x: number, y: number) => (x*y%2+x*y%3)%2,
  (x: number, y: number) => ((x+y)%2+x*y%3)%2,
]
function layout(level: Level, mask: number) {
  const grid = blank(false)
  const metadata = blank<Module | undefined>(undefined)
  const set = (x: number, y: number, role: Role, value: boolean) => {
    metadata[y][x] = {role}
    grid[y][x] = value
  }
  for (const [cx, cy] of [[3,3],[17,3],[3,17]]) {
    for (let y = Math.max(0, cy-4); y <= Math.min(20, cy+4); y++)
      for (let x = Math.max(0, cx-4); x <= Math.min(20, cx+4); x++) {
        const distance = Math.max(Math.abs(x-cx), Math.abs(y-cy))
        set(x, y, distance === 4 ? 'separator' : 'finder', distance !== 2 && distance !== 4)
      }
  }
  for (let i = 8; i <= 12; i++) {
    set(i, 6, 'timing', i%2 === 0)
    set(6, i, 'timing', i%2 === 0)
  }
  for (const copy of copies) copy.forEach(([x,y], i) => set(x,y,'format',bit(formatBits(level, mask),i)))
  set(8,13,'dark',true)
  const positions: Point[] = []
  let up = true
  for (let right = 20; right >= 1; right -= 2) {
    if (right === 6) right--
    for (const row of axis) {
      const y = up ? 20-row : row
      for (const x of [right, right-1]) if (!metadata[y][x]) {
        const index = positions.length
        metadata[y][x] = {role: index < dataSize[level]*8 ? 'data' : 'parity', index}
        positions.push([x,y])
      }
    }
    up = !up
  }
  return {grid, metadata: metadata as Module[][], positions}
}
function matrix(level: Level, mask: number, words: number[]) {
  const result = layout(level, mask)
  result.positions.forEach(([x,y], i) => {
    result.grid[y][x] = bit(words[i >>> 3], 7-i%8) !== (maskFns[mask](x,y) === 0)
  })
  return result
}
export function penalty(grid: Grid) {
  let score = 0
  const lines = [...grid, ...axis.map(x => grid.map(row => row[x]))]
  for (const line of lines) {
    const digits = line.map(Number).join('')
    for (const run of digits.match(/0+|1+/g) ?? []) if (run.length >= 5) score += run.length-2
    for (let i = 0; i <= size-11; i++) {
      const sample = digits.slice(i,i+11)
      if (sample === '00001011101' || sample === '10111010000') score += 40
    }
  }
  for (let y = 1; y < size; y++) for (let x = 1; x < size; x++) {
    const value = grid[y][x]
    if (value === grid[y-1][x] && value === grid[y][x-1] && value === grid[y-1][x-1]) score += 3
  }
  const dark = grid.flat().filter(Boolean).length
  return score + Math.floor(Math.abs(dark*20-size*size*10)/(size*size))*10
}
export const capacity = (level: Level) => dataSize[level]-2
export function encode(message: string, level: Level, forcedMask?: number) {
  if (!levels.includes(level)) throw new RangeError('Unsupported error correction level.')
  if (forcedMask !== undefined && (!Number.isInteger(forcedMask) || forcedMask < 0 || forcedMask > 7)) throw new RangeError('Invalid mask.')
  const bytes = new TextEncoder().encode(message)
  if (bytes.length > capacity(level)) throw new RangeError('Message exceeds the byte capacity.')
  const bits: number[] = []
  const append = (value: number, width: number) => {
    for (let i = width-1; i >= 0; i--) bits.push(Number(bit(value,i)))
  }
  append(4,4)
  append(bytes.length,8)
  bytes.forEach(byte => append(byte,8))
  append(0,4)
  const data = Array.from({length: bits.length/8}, (_, i) => bits.slice(i*8,i*8+8).reduce((value,b) => value*2+b,0))
  for (let pad = 0; data.length < dataSize[level]; pad++) data.push(pad%2 ? 0x11 : 0xec)
  const check = parity(data,26-data.length)
  const words = [...data,...check]
  const candidates = (forcedMask === undefined ? axis.slice(0,8) : [forcedMask]).map(mask => {
    const symbol = matrix(level,mask,words)
    return {...symbol, mask, score: penalty(symbol.grid)}
  })
  const winner = candidates.reduce((best, current) => current.score < best.score ? current : best)
  return {...winner, scores: candidates.map(candidate => candidate.score), words, data, check, level, bytes: [...bytes]}
}
function selectFormat(grid: Grid) {
  const votes = copies.map(copy => {
    let best: {level: Level; mask: number} | undefined
    for (const level of levels) for (let mask = 0; mask < 8; mask++) {
      const word = formatBits(level,mask)
      const distance = copy.filter(([x,y], i) => grid[y][x] !== bit(word,i)).length
      if (distance <= 3) best = {level,mask}
    }
    return best
  })
  const [a,b] = votes
  if (a && b && (a.level !== b.level || a.mask !== b.mask)) return
  return a ?? b
}
export interface DecodeResult {
  message?: string
  reason?: string
  format?: {level: Level; mask: number}
  trace?: ReturnType<typeof correct>['trace']
  grid?: Grid
}
export function decode(grid: Grid): DecodeResult {
  if (grid.length !== size || grid.some(row => row.length !== size || row.some(value => typeof value !== 'boolean')))
    return {reason:'Expected a 21 × 21 boolean matrix.'}
  const format = selectFormat(grid)
  if (!format) return {reason:'Format copies are unreadable or disagree.'}
  const {level,mask} = format
  const words = Array<number>(26).fill(0)
  layout(level,mask).positions.forEach(([x,y], i) => {
    if (grid[y][x] !== (maskFns[mask](x,y) === 0)) words[i >>> 3] |= 1 << (7-i%8)
  })
  const {corrected,trace,reason} = correct(words,26-dataSize[level])
  if (!corrected) return {format,trace,reason}
  const base = {format,trace,grid:matrix(level,mask,corrected).grid}
  if ((corrected[0] >>> 4) !== 4) return {...base,reason:'The corrected block does not start in byte mode.'}
  const count = ((corrected[0]&15)<<4) | (corrected[1]>>>4)
  if (count > capacity(level)) return {...base,reason:'The corrected byte count exceeds Version 1 capacity.'}
  const bytes = Uint8Array.from({length:count}, (_, i) => ((corrected[i+1]&15)<<4) | (corrected[i+2]>>>4))
  try {
    return {...base,message:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
  } catch {
    return {...base,reason:'The corrected payload is not valid UTF-8.'}
  }
}
