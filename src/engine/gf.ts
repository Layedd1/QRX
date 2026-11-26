const exp = new Uint8Array(510)
const log = new Uint8Array(256)
for (let i = 0, value = 1; i < 255; i++) {
  exp[i] = exp[i + 255] = value
  log[value] = i
  value <<= 1
  if (value & 256) value ^= 0x11d
}
export const alpha = (power: number) => exp[((power % 255) + 255) % 255]
export const add = (a: number, b: number) => a ^ b
export const mul = (a: number, b: number) => a && b ? exp[log[a] + log[b]] : 0
export function div(a: number, b: number) {
  if (!b) throw new RangeError('Division by zero in GF(256)')
  return a ? alpha(log[a] - log[b]) : 0
}
export const inverse = (a: number) => div(1, a)
export const power = (a: number, n: number) => n === 0 ? 1 : a ? alpha(log[a] * n) : n > 0 ? 0 : inverse(a)

// Shared polynomial operations use coefficients in ascending degree order.
export const polyAdd = (a: number[], b: number[]) =>
  Array.from({length: Math.max(a.length, b.length)}, (_, i) => (a[i] ?? 0) ^ (b[i] ?? 0))
export function polyMul(a: number[], b: number[]) {
  const result = Array<number>(a.length + b.length - 1).fill(0)
  a.forEach((x, i) => b.forEach((y, j) => { result[i + j] ^= mul(x, y) }))
  return result
}
export const evalDescending = (coefficients: number[], x: number) =>
  coefficients.reduce((value, coefficient) => mul(value, x) ^ coefficient, 0)
