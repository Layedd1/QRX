import {alpha, div, evalDescending, mul, polyAdd, polyMul, power} from './gf'

export function generator(r: number) {
  let polynomial = [1]
  for (let i = 0; i < r; i++) polynomial = polyMul(polynomial, [alpha(i), 1])
  return polynomial.reverse()
}
export function parity(data: number[], r: number) {
  const divisor = generator(r)
  const work = [...data, ...Array<number>(r).fill(0)]
  data.forEach((_, i) => divisor.forEach((coefficient, j) => {
    // The leading coefficient is one. Skip it to keep work[i] available.
    if (j) work[i + j] ^= mul(coefficient, work[i])
  }))
  return work.slice(data.length)
}
export const syndromes = (received: number[], r: number) =>
  Array.from({length: r}, (_, i) => evalDescending(received, alpha(i)))

export interface Trace {
  received: number[]
  syndromes: number[]
  locator: number[]
  positions: number[]
  magnitudes: number[]
  verified: number[]
  corrected?: number[]
}
export function correct(received: number[], r: number): {trace: Trace; corrected?: number[]; reason?: string} {
  const trace: Trace = {received, syndromes: syndromes(received, r), locator: [1], positions: [], magnitudes: [], verified: []}
  const fail = (reason: string) => ({trace, reason, corrected: undefined})
  if (trace.syndromes.every(s => s === 0)) {
    trace.verified = trace.syndromes
    trace.corrected = [...received]
    return {trace, corrected: trace.corrected}
  }
  let locator = [1], previous = [1], degree = 0, shift = 1, last = 1
  for (let n = 0; n < r; n++) {
    let discrepancy = trace.syndromes[n]
    for (let i = 1; i <= degree; i++) discrepancy ^= mul(locator[i] ?? 0, trace.syndromes[n - i])
    if (!discrepancy) {
      shift++
      continue
    }
    const old = locator
    locator = polyAdd(locator, [...Array<number>(shift).fill(0), ...previous.map(c => mul(c, div(discrepancy, last)))])
    if (2 * degree <= n) {
      degree = n + 1 - degree
      previous = old
      last = discrepancy
      shift = 1
    } else shift++
  }
  trace.locator = locator.slice(0, degree + 1)
  if (2 * degree > r) return fail('The locator degree exceeds the correction budget.')
  const descending = [...trace.locator].reverse()
  received.forEach((_, i) => {
    if (evalDescending(descending, alpha(i + 1 - received.length)) === 0) trace.positions.push(i)
  })
  if (trace.positions.length !== degree) return fail('The locator roots do not identify enough codeword positions.')
  const locators = trace.positions.map(i => alpha(received.length - 1 - i))
  // Solve S_j = sum(E_i * X_i^j) using Gaussian elimination in GF(256).
  const equations = locators.map((_, j) => [...locators.map(x => power(x, j)), trace.syndromes[j]])
  for (let column = 0; column < degree; column++) {
    const pivot = equations.findIndex((row, i) => i >= column && row[column] !== 0)
    if (pivot < 0) return fail('The error magnitude equations have no unique solution.')
    const current = equations[column]
    equations[column] = equations[pivot]
    equations[pivot] = current
    const scale = equations[column][column]
    equations[column] = equations[column].map(value => div(value, scale))
    equations.forEach((row, i) => {
      if (i !== column) equations[i] = row.map((value, j) => value ^ mul(row[column], equations[column][j]))
    })
  }
  trace.magnitudes = equations.map(row => row[degree])
  const corrected = [...received]
  trace.positions.forEach((position, i) => { corrected[position] ^= trace.magnitudes[i] })
  trace.verified = syndromes(corrected, r)
  if (trace.verified.some(Boolean)) return fail('The corrected block still has nonzero syndromes.')
  trace.corrected = corrected
  return {trace, corrected}
}
