import { expect, it } from 'vitest'
import { decode, encode, levels } from './qr'
import { breakGrid, changes, comparison, flipBits } from './exhibit'
import { copyGrid } from './damage'
import { trials, type Settings } from './experiment'
import maskScores from './mask-fixture.json'

it('matches python-qrcode 8.2 penalty scores for all 32 forced byte-mode matrices', () => {
  levels.forEach((l, i) => expect(encode('QRX', l).scores).toEqual(maskScores[i]))
})
it('distinguishes structural changes and genuine symbol errors at each level', () => {
  for (const level of levels) {
    const qr = encode('QRX', level),
      grid = breakGrid(qr)
    grid[0][0] = !grid[0][0]
    const change = changes(qr, grid),
      result = decode(grid)
    expect(change.structural).toBe(1)
    expect(result.trace?.positions).toEqual([...change.words].sort((a, b) => a - b))
    expect(result.message).toBe('QRX')
  }
})
it('rejects conflicting readable format copies, accepts three flipped bits per copy', () => {
  const qr = encode('QRX', 'M', 0),
    other = encode('QRX', 'H', 7)
  const conflict = copyGrid(qr.grid)
  for (let i = 0; i < 15; i++) {
    const [x, y] = i < 8 ? [20 - i, 8] : [8, 6 + i]
    conflict[y][x] = other.grid[y][x]
  }
  expect(decode(conflict).reason).toMatch(/disagree/)
  const noisy = copyGrid(qr.grid)
  for (let i = 0; i < 3; i++) {
    noisy[i][8] = !noisy[i][8]
    noisy[8][20 - i] = !noisy[8][20 - i]
  }
  expect(decode(noisy).message).toBe('QRX')
})
it('compares equal bit counts across levels using fixed coordinates and measured outcomes', () => {
  const p = comparison()
  for (const level of levels) {
    const q = encode('QRX', level)
    for (const [bits, count] of [
      [p.packed, 2],
      [p.spread, 10]
    ] as const) {
      const g = flipBits(q, bits)
      expect(changes(q, g).modules).toBe(10)
      expect(changes(q, g).words.size).toBe(count)
      if (count === 2) expect(decode(g).message).toBe('QRX')
      if (level === 'H' && count === 10) expect(decode(g).message).not.toBe('QRX')
    }
  }
})
it('replays custom payload-only experiments with identical outcomes excluding timings', () => {
  const s: Settings = {
    message: 'é',
    level: 'All',
    scope: 'Payload only',
    pattern: 'Scratch',
    maximum: 10,
    trials: 2,
    seed: 23
  }
  const run = () => [...trials(s)].map(({ elapsed, ...row }) => row)
  expect(run()).toHaveLength(48)
  expect(run()).toEqual(run())
})
