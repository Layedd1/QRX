import { correct, parity, type ProductTrace } from './rs'
import {
  BLOCK_WORDS,
  dataSize,
  levels,
  size,
  matrix,
  layout,
  selectFormat,
  maskFlips,
  penalty,
  type Grid,
  type Level
} from './matrixLayout'
export { dataSize, levels, size, penalty, formatBits, type Level, type Grid, type Role } from './matrixLayout'
export const capacity = (level: Level) => dataSize[level] - 2
const BYTE_MODE = 4
const PAD_BYTES = [0xec, 0x11]

/** Pack UTF-8 bytes and their header into the data portion of a Version 1 block. */
export function packMessage(message: string, level: Level) {
  const bytes = Array.from(new TextEncoder().encode(message))
  if (bytes.length > capacity(level)) throw new RangeError('Message exceeds the byte capacity.')
  const modeBits = '0100'
  const countBits = bytes.length.toString(2).padStart(8, '0')
  const payloadBits = bytes.map((byte) => byte.toString(2).padStart(8, '0')).join('')
  // Version 1 byte mode always leaves four bits for this terminator.
  const terminator = '0000'
  const bits = modeBits + countBits + payloadBits + terminator
  const data: number[] = []
  for (let offset = 0; offset < bits.length; offset += 8) {
    data.push(parseInt(bits.slice(offset, offset + 8), 2))
  }
  const padding: number[] = []
  while (data.length < dataSize[level]) {
    const pad = PAD_BYTES[padding.length % PAD_BYTES.length]
    padding.push(pad)
    data.push(pad)
  }
  return { bytes, data, modeBits, countBits, payloadBits, terminator, padding }
}

/** Build each candidate matrix and keep the lowest penalty; ties keep the earlier mask. */
export function encode(message: string, level: Level, forcedMask?: number) {
  if (!levels.includes(level)) throw new RangeError('Unsupported error correction level.')
  if (forcedMask !== undefined && (!Number.isInteger(forcedMask) || forcedMask < 0 || forcedMask > 7))
    throw new RangeError('Invalid mask.')
  const packed = packMessage(message, level)
  const products: ProductTrace[] = []
  const check = parity(packed.data, BLOCK_WORDS - packed.data.length, (event) => products.push(event))
  const words = packed.data.concat(check)
  const masks = forcedMask === undefined ? [0, 1, 2, 3, 4, 5, 6, 7] : [forcedMask]
  const candidates = masks.map((mask) => {
    const symbol = matrix(level, mask, words)
    return { ...symbol, mask, score: penalty(symbol.grid) }
  })
  let winner = candidates[0]
  for (const candidate of candidates) {
    if (candidate.score < winner.score) winner = candidate
  }
  return {
    ...winner,
    ...packed,
    level,
    products,
    check,
    words,
    scores: candidates.map((candidate) => candidate.score)
  }
}
export interface DecodeResult {
  message?: string
  reason?: string
  format?: { level: Level; mask: number }
  trace?: ReturnType<typeof correct>['trace']
  grid?: Grid
}
export function decode(grid: Grid, erasures: readonly number[] = []): DecodeResult {
  if (
    grid.length !== size ||
    grid.some((row) => row.length !== size || row.some((value) => typeof value !== 'boolean'))
  )
    return { reason: 'Expected a 21 × 21 boolean matrix.' }
  const format = selectFormat(grid)
  if (!format) return { reason: 'Format copies are unreadable or disagree.' }
  const { level, mask } = format
  const words = Array<number>(BLOCK_WORDS).fill(0)
  layout(level, mask).positions.forEach(([x, y], i) => {
    if (grid[y][x] !== maskFlips(mask, x, y)) words[i >>> 3] |= 1 << (7 - (i % 8))
  })
  const { corrected, trace, reason } = correct(words, BLOCK_WORDS - dataSize[level], erasures)
  if (!corrected) return { format, trace, reason }
  const base = { format, trace, grid: matrix(level, mask, corrected).grid }
  if (corrected[0] >>> 4 !== BYTE_MODE)
    return { ...base, reason: 'The corrected block does not start in byte mode.' }
  const count = ((corrected[0] & 15) << 4) | (corrected[1] >>> 4)
  if (count > capacity(level))
    return { ...base, reason: 'The corrected byte count exceeds Version 1 capacity.' }
  // The header is 12 bits. Each message byte straddles two packed codewords.
  const bytes = new Uint8Array(count)
  for (let i = 0; i < count; i++) bytes[i] = ((corrected[i + 1] & 15) << 4) | (corrected[i + 2] >>> 4)
  try {
    return { ...base, message: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) }
  } catch {
    return { ...base, reason: 'The corrected payload is not valid UTF-8.' }
  }
}
