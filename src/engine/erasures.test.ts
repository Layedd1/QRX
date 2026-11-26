import { it, expect } from 'vitest'
import { encode, levels, decode } from './qr'
import { correct, parity } from './rs'
import { random } from './damage'
import { flipBits } from './exhibit'

it('recovers every feasible errors-and-erasures count, including the exact bound', () => {
  const rng = random(3918)
  for (const level of levels) {
    const qr = encode('QRX', level),
      r = qr.check.length
    for (let s = 0; s <= r; s++)
      for (let e = 0; 2 * e + s <= r; e++)
        for (let trial = 0; trial < 6; trial++) {
          const positions = new Set<number>()
          while (positions.size < s + e) positions.add(Math.floor(rng() * qr.words.length))
          const addresses = [...positions],
            received = [...qr.words]
          for (const index of addresses) received[index] ^= 1 + Math.floor(rng() * 255)
          expect(correct(received, r, addresses.slice(0, s)).corrected).toEqual(qr.words)
        }
  }
})
it('checks invalid erasures before accepting clean syndromes', () => {
  const q = encode('QRX', 'L')
  for (const invalid of [[1, 1], [-1], [26], [0.5], [NaN], Array.from({ length: 8 }, (_, i) => i)])
    expect(correct(q.words, 7, invalid).reason).toBeTruthy()
  expect(correct(q.words, 7, [0, 1]).corrected).toEqual(q.words)
})
it('compares the same damaged matrix with and without independently specified addresses', () => {
  const q = encode('QRX', 'M'),
    indices = Array.from({ length: 8 }, (_, i) => i * 8 + i)
  const grid = flipBits(q, indices)
  expect(
    decode(
      grid,
      indices.map((i) => i >>> 3)
    ).message
  ).toBe('QRX')
  expect(decode(grid).message).not.toBe('QRX')
})
it('can converge on a different valid block beyond the mixed bound', () => {
  const q = encode('QRX', 'L'),
    next = [...q.data]
  next[0] ^= 1
  const alternative = next.concat(parity(next, 7)),
    received = [...q.words]
  const different = alternative.map((word, i) => (word !== received[i] ? i : -1)).filter((i) => i >= 0)
  for (const i of different.slice(0, 6)) received[i] = alternative[i]
  expect(correct(received, 7, different.slice(0, 1)).corrected).toEqual(alternative)
})
