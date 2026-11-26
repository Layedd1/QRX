// A byte is a polynomial of degree at most seven. QR reduces products by this polynomial.
const PRIMITIVE_POLYNOMIAL = 0x11d
const FIELD_SIZE = 256
const PERIOD = FIELD_SIZE - 1
const exponents = new Uint8Array(2 * PERIOD)
const logarithms = new Uint8Array(FIELD_SIZE)
let value = 1
for (let exponent = 0; exponent < PERIOD; exponent++) {
  exponents[exponent] = value
  // Repeat the table so a sum of two logs can index it directly.
  exponents[exponent + PERIOD] = value
  logarithms[value] = exponent
  value <<= 1
  if (value & FIELD_SIZE) value ^= PRIMITIVE_POLYNOMIAL
}

/** Return the field element 2 raised to an integer exponent, including negative ones. */
export function alpha(exponent: number) {
  const positiveIndex = ((exponent % PERIOD) + PERIOD) % PERIOD
  return exponents[positiveIndex]
}

/** Add two bytes by adding each polynomial coefficient modulo two. */
export function add(left: number, right: number) {
  return left ^ right
}

/** Multiply two field elements by adding their logarithms. Zero has no logarithm. */
export function mul(left: number, right: number) {
  if (left === 0 || right === 0) return 0
  return exponents[logarithms[left] + logarithms[right]]
}

export function div(numerator: number, denominator: number) {
  if (denominator === 0) throw new RangeError('Division by zero in GF(256)')
  if (numerator === 0) return 0
  return alpha(logarithms[numerator] - logarithms[denominator])
}
export function inverse(element: number) {
  return div(1, element)
}
export function power(element: number, exponent: number) {
  if (exponent === 0) return 1
  if (element !== 0) return alpha(logarithms[element] * exponent)
  if (exponent > 0) return 0
  throw new RangeError('Zero has no multiplicative inverse')
}

// These two polynomial functions use lowest-degree coefficients first.
export function polyAdd(left: number[], right: number[]) {
  const result: number[] = []
  for (let degree = 0; degree < Math.max(left.length, right.length); degree++) {
    result.push(add(left[degree] ?? 0, right[degree] ?? 0))
  }
  return result
}
export function polyMul(left: number[], right: number[]) {
  const result = Array<number>(left.length + right.length - 1).fill(0)
  for (let i = 0; i < left.length; i++) {
    for (let j = 0; j < right.length; j++) result[i + j] ^= mul(left[i], right[j])
  }
  return result
}
/** Horner evaluation consumes highest-degree coefficients first, the QR transmission order. */
export function evalDescending(coefficients: number[], point: number) {
  let result = 0
  for (const coefficient of coefficients) result = mul(result, point) ^ coefficient
  return result
}
