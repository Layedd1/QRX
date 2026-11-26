import { it, expect } from 'vitest'
import { presets, startingPlan, simulate } from './presets'
import { encode, decode, levels, packMessage } from './qr'
import { breakGrid, changes } from './exhibit'

it('all presets are deterministic, use distinct cells and mark erasures before looking at values', () => {
  const qr = encode('QRX', 'M')
  for (const pattern of presets) {
    const plan = { ...startingPlan, pattern }
    const trial = simulate(qr, plan)
    expect(trial.grid).toEqual(simulate(qr, plan).grid)
    expect(new Set(trial.footprint.map((p) => p.y * 21 + p.x)).size).toBe(plan.amount)
    const inverse = { ...qr, grid: qr.grid.map((row) => row.map((bit) => !bit)) }
    expect(simulate(inverse, plan).addresses).toEqual(trial.addresses)
    expect(trial.counts.modules).toBeLessThanOrEqual(plan.amount)
  }
  const corner = simulate(qr, { ...startingPlan, pattern: 'Corner damage', x: 3, y: 3, amount: 30 })
  expect(corner.counts.modules).toBeLessThan(30)
  expect(corner.counts.structural).toBe(corner.counts.modules)
})
it('preserves each displayable encoder stage and logs a real parity division event', () => {
  const p = packMessage('A', 'M')
  expect([p.modeBits, p.countBits, p.payloadBits, p.terminator]).toEqual([
    '0100',
    '00000001',
    '01000001',
    '0000'
  ])
  expect(p.data.slice(0, 3)).toEqual([64, 20, 16])
  const q = encode('A', 'M'),
    event = q.products[0]
  expect(event.before ^ event.product).toBe(event.after)
})
it('the opening experiment flips several bits per codeword and genuinely recovers at each level', () => {
  for (const level of levels) {
    const q = encode('QRX', level),
      grid = breakGrid(q),
      c = changes(q, grid)
    expect(c.modules).toBeGreaterThan(c.words.size)
    expect(decode(grid).message).toBe('QRX')
  }
})
