import {describe, expect, it} from 'vitest'
import QRCode from 'qrcode'
import {add, alpha, div, inverse, mul, polyAdd, polyMul, power} from './gf'
import {correct, parity, syndromes} from './rs'
import {capacity, decode, encode, levels, type Grid} from './qr'
import {damage, random} from './damage'

describe('GF(256)', () => {
  it('matches field identities across all nonzero elements', () => {
    expect(new Set(Array.from({length:255}, (_, i) => alpha(i))).size).toBe(255)
    for (let a = 1; a < 256; a++) {
      expect(add(a,a)).toBe(0)
      expect(mul(a,inverse(a))).toBe(1)
      expect(div(mul(a,173),173)).toBe(a)
      expect(power(a,255)).toBe(1)
    }
    expect(() => div(1,0)).toThrow()
    expect(polyAdd([1,2],[1,3,4])).toEqual([0,1,4])
    expect(polyMul([1,2],[1,3])).toEqual([1,1,6])
  })
})
describe('Reed–Solomon', () => {
  it('matches a published QR parity vector', () => {
    // Thonky's Version 1-M HELLO WORLD alphanumeric example.
    const data = [32,91,11,120,209,114,220,77,67,64,236,17,236,17,236,17]
    expect(parity(data,10)).toEqual([196,35,39,119,235,215,231,226,93,23])
    expect(syndromes([...data,...parity(data,10)],10)).toEqual(Array(10).fill(0))
  })
  it('corrects seeded errors at each count through the bound', () => {
    const rng = random(4827)
    for (const level of levels) {
      const qr = encode('QRX',level)
      for (let trial = 0; trial < 70; trial++) {
        const count = trial % (1+Math.floor(qr.check.length/2))
        const damaged = [...qr.words]
        const positions = new Set<number>()
        while (positions.size < count) positions.add(Math.floor(rng()*26))
        positions.forEach(i => { damaged[i] ^= 1+Math.floor(rng()*255) })
        expect(correct(damaged,qr.check.length).corrected).toEqual(qr.words)
      }
    }
  })
  it('can reject an over-budget block or converge on another valid block', () => {
    const original = encode('QRX','L').words
    const otherData = [...original.slice(0,19)]
    otherData[2] ^= 1
    const other = [...otherData,...parity(otherData,7)]
    const halfway = [...original]
    original.map((value,i) => value === other[i] ? -1 : i).filter(i => i >= 0)
      .slice(0,5).forEach(i => { halfway[i] = other[i] })
    expect(correct(halfway,7).corrected).toEqual(other)
    const rejected = original.map((word,i) => i < 8 ? word ^ (i+1) : word)
    expect(correct(rejected,7).corrected).toBeUndefined()
  })
})
describe('QR Version 1', () => {
  it('matches independent node-qrcode matrices at every mask and level', () => {
    for (const level of levels) for (const mask of [0,1,2,3,4,5,6,7] as const) {
      const reference = QRCode.create([{data:new TextEncoder().encode('QRX'),mode:'byte'}],{version:1,errorCorrectionLevel:level,maskPattern:mask})
      expect(encode('QRX',level,mask).grid.flat().map(Number)).toEqual([...reference.modules.data])
    }
  })
  it('round-trips empty, UTF-8, BOM and capacity inputs at every level', () => {
    for (const level of levels) for (const message of ['', 'é🙂', '\uFEFFQRX', 'x'.repeat(capacity(level))]) {
      const qr = encode(message,level)
      expect(qr.scores[qr.mask]).toBe(Math.min(...qr.scores))
      expect(decode(qr.grid).message).toBe(message)
    }
  })
  it('checks capacity, invalid matrices, unsupported levels and masks', () => {
    expect(() => encode('🙂🙂','H')).toThrow()
    expect(() => encode('QRX','H',8)).toThrow()
    expect(() => encode('QRX','X' as 'H')).toThrow()
    expect(decode([]).reason).toMatch(/21/)
  })
  it('corrects damaged format and payload and rebuilds damaged structural modules', () => {
    const qr = encode('QRX','M')
    const grid: Grid = qr.grid.map(row => [...row])
    const [x,y] = qr.positions[0]
    grid[y][x] = !grid[y][x]
    grid[0][8] = !grid[0][8]
    grid[0][0] = !grid[0][0]
    const result = decode(grid)
    expect(result.message).toBe('QRX')
    expect(result.trace?.positions).toEqual([0])
    expect(result.grid).toEqual(qr.grid)
  })
  it('applies each damage pattern reproducibly', () => {
    const qr = encode('QRX','H')
    for (const type of ['Random','Rectangle','Scratch','Burst'] as const) {
      const result = damage(qr.grid,type,15,42)
      expect(result).toEqual(damage(qr.grid,type,15,42))
      expect(result.flat().filter((value,i) => value !== qr.grid.flat()[i])).toHaveLength(15)
    }
  })
})
