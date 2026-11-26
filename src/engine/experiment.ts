import { damage, random, type Pattern } from './damage'
import { decode, encode, levels, type Level } from './qr'

export type Outcome = 'Verified' | 'Failed' | 'Incorrect'
export interface Trial {
  level: Level
  amount: number
  seed: number
  outcome: Outcome
  words: number
  corrections: number
  elapsed: number
  detail: string
}
export interface Settings {
  sampleSeeds?: boolean
  message: string
  scope: 'All modules' | 'Payload only'
  level: Level | 'All'
  pattern: Pattern
  maximum: number
  trials: number
  seed: number
}
export const intensities = (maximum: number) => [
  ...new Set(Array.from({ length: 6 }, (_, i) => Math.round((i * maximum) / 5)))
]
export const testedLevels = (level: Settings['level']) => (level === 'All' ? levels : [level])
export function* trials(settings: Settings): Generator<Trial> {
  const message = settings.message
  const rng = random(settings.seed)
  const seeds = Array.from({ length: settings.trials }, (_, i) =>
    settings.sampleSeeds ? Math.floor(rng() * 4294967296) : (settings.seed + i) >>> 0
  )
  for (const level of testedLevels(settings.level)) {
    const qr = encode(message, level)
    const eligible =
      settings.scope === 'Payload only' ? new Set(qr.positions.map(([x, y]) => y * 21 + x)) : undefined
    for (const amount of intensities(settings.maximum))
      for (let i = 0; i < settings.trials; i++) {
        const seed = seeds[i]
        const start = performance.now()
        const grid = damage(qr.grid, settings.pattern, amount, seed, 'Flip', eligible)
        const result = decode(grid)
        const words = new Set(
          qr.positions.flatMap(([x, y], index) => (qr.grid[y][x] !== grid[y][x] ? [index >>> 3] : []))
        ).size
        yield {
          level,
          amount,
          seed,
          words,
          corrections: result.grid ? (result.trace?.positions.length ?? 0) : 0,
          outcome:
            result.message === undefined ? 'Failed' : result.message === message ? 'Verified' : 'Incorrect',
          elapsed: performance.now() - start,
          detail: result.reason ?? JSON.stringify(result.message)
        }
      }
  }
}

// Wilson score interval for a single binomial proportion (z = 1.96).
export function wilson(success: number, n: number) {
  const z = 1.96,
    p = success / n,
    denominator = 1 + (z * z) / n
  const center = (p + (z * z) / (2 * n)) / denominator
  const radius = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denominator
  return [Math.max(0, center - radius), Math.min(1, center + radius)]
}
