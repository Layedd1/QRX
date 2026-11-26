import { alpha, div, evalDescending, mul, polyAdd, polyMul, power } from './gf'

/** Return the monic divisor with roots alpha^0 through alpha^(parityCount-1). */
export function generator(parityCount: number) {
  let coefficients = [1]
  for (let i = 0; i < parityCount; i++) coefficients = polyMul(coefficients, [alpha(i), 1])
  return coefficients.reverse()
}

export interface ProductTrace {
  coefficient: number
  leading: number
  product: number
  before: number
  after: number
}
/** Append room for check symbols, divide by the generator, and keep the remainder. */
export function parity(
  data: number[],
  parityCount: number,
  recordFirstProduct?: (event: ProductTrace) => void
) {
  const divisor = generator(parityCount)
  const work = [...data, ...Array<number>(parityCount).fill(0)]
  for (let position = 0; position < data.length; position++) {
    const leading = work[position]
    for (let term = 0; term < divisor.length; term++) {
      const product = mul(leading, divisor[term])
      const before = work[position + term]
      work[position + term] = before ^ product
      if (position === 0 && term === 1)
        recordFirstProduct?.({
          coefficient: divisor[term],
          leading,
          product,
          before,
          after: work[position + term]
        })
    }
  }
  return work.slice(data.length)
}

/** Evaluate the received polynomial at each generator root. A valid block gives all zeros. */
export function syndromes(received: number[], parityCount: number) {
  const values: number[] = []
  for (let i = 0; i < parityCount; i++) values.push(evalDescending(received, alpha(i)))
  return values
}

/** Find the shortest recurrence in the syndrome sequence (Berlekamp–Massey). */
export function findLocator(sequence: number[]) {
  let locator = [1]
  let previous = [1]
  let degree = 0
  let shift = 1
  let lastDiscrepancy = 1
  for (let index = 0; index < sequence.length; index++) {
    // A discrepancy measures how far the current recurrence misses this sample.
    let discrepancy = sequence[index]
    for (let term = 1; term <= degree; term++) {
      discrepancy ^= mul(locator[term] ?? 0, sequence[index - term])
    }
    if (discrepancy === 0) {
      shift++
      continue
    }
    const oldLocator = locator
    const scale = div(discrepancy, lastDiscrepancy)
    const adjustment = Array<number>(shift).fill(0)
    for (const coefficient of previous) adjustment.push(mul(coefficient, scale))
    locator = polyAdd(locator, adjustment)
    // An inconsistency before 2L samples requires a longer recurrence.
    if (2 * degree <= index) {
      degree = index + 1 - degree
      previous = oldLocator
      lastDiscrepancy = discrepancy
      shift = 1
    } else shift++
  }
  return locator.slice(0, degree + 1)
}

/** Build S_j = sum(E_i * X_i^j) and solve for the unknown XOR magnitudes E_i. */
function solveMagnitudes(locations: number[], checkValues: number[]) {
  const count = locations.length
  const rows: number[][] = []
  for (let j = 0; j < count; j++) {
    const row: number[] = []
    for (const location of locations) row.push(power(location, j))
    row.push(checkValues[j])
    rows.push(row)
  }
  for (let column = 0; column < count; column++) {
    let pivot = column
    while (pivot < count && rows[pivot][column] === 0) pivot++
    if (pivot === count) return undefined
    const pivotRow = rows[pivot]
    rows[pivot] = rows[column]
    rows[column] = pivotRow
    const scale = pivotRow[column]
    for (let j = column; j <= count; j++) pivotRow[j] = div(pivotRow[j], scale)
    for (let i = 0; i < count; i++) {
      if (i === column) continue
      const factor = rows[i][column]
      for (let j = column; j <= count; j++) rows[i][j] ^= mul(factor, pivotRow[j])
    }
  }
  return rows.map((row) => row[count])
}

export interface Trace {
  received: number[]
  syndromes: number[]
  locator: number[]
  positions: number[]
  magnitudes: number[]
  verified: number[]
  corrected?: number[]
  repairs: { position: number; received: number; magnitude: number; corrected: number }[]
}

/** Correct one block. Optional erasures contain addresses only. No reference values enter here. */
export function correct(
  received: number[],
  parityCount: number,
  erasures: readonly number[] = []
): { trace: Trace; corrected?: number[]; reason?: string } {
  const trace: Trace = {
    received,
    syndromes: syndromes(received, parityCount),
    locator: [1],
    positions: [],
    magnitudes: [],
    verified: [],
    repairs: []
  }
  const fail = (reason: string) => ({ trace, reason })
  const unique = new Set(erasures)
  if (
    unique.size !== erasures.length ||
    erasures.some((i) => !Number.isInteger(i) || i < 0 || i >= received.length)
  )
    return fail('Erasure positions must be distinct codeword addresses in this block.')
  if (erasures.length > parityCount) return fail('Too many known erasures for this parity budget.')
  let remaining = trace.syndromes
  let knownLocator = [1]
  for (const position of erasures) {
    const location = alpha(received.length - 1 - position)
    knownLocator = polyMul(knownLocator, [1, location])
    // For a known X, S_(j+1) + X*S_j cancels its entire contribution E*X^(j+1).
    const filtered: number[] = []
    for (let j = 0; j + 1 < remaining.length; j++)
      filtered.push(remaining[j + 1] ^ mul(location, remaining[j]))
    remaining = filtered
  }
  const unknownLocator = findLocator(remaining)
  const unknownCount = unknownLocator.length - 1
  trace.locator = polyMul(knownLocator, unknownLocator)
  if (2 * unknownCount + erasures.length > parityCount)
    return fail('The locator degree exceeds the correction budget.')
  // Chien search: evaluate at the inverse of each position's location value.
  const highestFirst = [...trace.locator].reverse()
  const locations: number[] = []
  for (let position = 0; position < received.length; position++) {
    const degree = received.length - 1 - position
    if (evalDescending(highestFirst, alpha(-degree)) === 0) {
      trace.positions.push(position)
      locations.push(alpha(degree))
    }
  }
  if (locations.length !== trace.locator.length - 1)
    return fail('The locator roots do not identify enough codeword positions.')
  const magnitudes = solveMagnitudes(locations, trace.syndromes)
  if (!magnitudes) return fail('The error magnitude equations have no unique solution.')
  trace.magnitudes = magnitudes
  const corrected = [...received]
  for (let i = 0; i < magnitudes.length; i++) {
    const position = trace.positions[i]
    const correctedByte = received[position] ^ magnitudes[i]
    corrected[position] = correctedByte
    trace.repairs.push({
      position,
      received: received[position],
      magnitude: magnitudes[i],
      corrected: correctedByte
    })
  }
  trace.verified = syndromes(corrected, parityCount)
  if (trace.verified.some(Boolean)) return fail('The corrected block still has nonzero syndromes.')
  trace.corrected = corrected
  return { trace, corrected }
}
