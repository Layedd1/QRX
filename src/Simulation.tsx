import { useState } from 'react'
import { Matrix } from './Matrix'
import { decode, type Grid } from './engine/qr'
import { presets, simulate, startingPlan, type DamagePlan, type Preset } from './engine/presets'
import { outcome, type SymbolGrid } from './engine/exhibit'

function runPrediction(qr: SymbolGrid, plan: DamagePlan, limit: number) {
  const trial = simulate(qr, plan)
  const known = trial.addresses.slice(0, limit)
  const blind = decode(trial.grid)
  const informed = decode(trial.grid, known)
  const unknown = Array.from(trial.counts.words).filter((i) => !known.includes(i)).length
  return { ...trial, known, blind, informed, unknown }
}

export function Simulation({
  qr,
  message,
  apply
}: {
  qr: SymbolGrid
  message: string
  apply: (grid: Grid) => void
}) {
  const [plan, setPlan] = useState(startingPlan)
  const [hints, setHints] = useState(8)
  const [guess, setGuess] = useState('')
  const [trial, setTrial] = useState<ReturnType<typeof runPrediction>>()
  function resetPrediction() {
    setGuess('')
    setTrial(undefined)
  }
  function update(next: Partial<DamagePlan>) {
    setPlan({ ...plan, ...next })
    resetPrediction()
  }
  function choose(pattern: Preset) {
    const anchor = pattern === 'Corner damage' ? 0 : 10
    update({ pattern, x: anchor, y: anchor })
  }
  const colors: Record<number, string> = {}
  if (trial)
    for (const { x, y } of trial.footprint) {
      const index = qr.metadata[y][x].index
      const marked = index !== undefined && trial.known.includes(index >>> 3)
      if (marked) colors[y * 21 + x] = trial.grid[y][x] ? '#83500b' : '#ffe0a0'
      else colors[y * 21 + x] = trial.grid[y][x] ? '#9d2439' : '#ffb8bf'
    }
  return (
    <section className="essay" id="predict">
      <span className="eyebrow">PREDICT BEFORE YOU BREAK</span>
      <h2>Will the QR code recover?</h2>
      <p>
        Start with the lab’s original message at level {qr.level}. Predict the result when the decoder
        receives the selected hints.
      </p>
      <div className="lesson">
        <div className="lesson-figure">
          <Matrix grid={trial?.grid ?? qr.grid} colors={colors} label="Prediction experiment matrix" />
        </div>
        <div>
          <div className="experiment-settings simulator-controls">
            <label>
              Damage preset
              <select value={plan.pattern} onChange={(e) => choose(e.target.value as Preset)}>
                {presets.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            {(
              [
                ['amount', 'Covered squares', 1, 64],
                ['x', 'Center column', 0, 20],
                ['y', 'Center row', 0, 20]
              ] as const
            ).map(([key, label, min, max]) => (
              <label key={key}>
                {label} · {plan[key]}
                <input
                  aria-label={label}
                  type="range"
                  min={min}
                  max={max}
                  value={plan[key]}
                  onChange={(e) => update({ [key]: Number(e.target.value) })}
                />
              </label>
            ))}
            <label>
              Pattern seed
              <input
                type="number"
                min={0}
                max={4294967295}
                value={Number.isFinite(plan.seed) ? plan.seed : ''}
                onChange={(e) => update({ seed: e.target.valueAsNumber })}
              />
            </label>
            <label>
              Address hints · up to {hints}
              <input
                aria-label="Address hints"
                type="range"
                min={0}
                max={26}
                value={hints}
                onChange={(e) => {
                  setHints(+e.target.value)
                  resetPrediction()
                }}
              />
            </label>
          </div>
          <fieldset className="layers">
            <legend>Your prediction</legend>
            {['Yes', 'No', 'Not sure'].map((answer) => (
              <label key={answer}>
                <input
                  type="radio"
                  name="prediction"
                  checked={guess === answer}
                  onChange={() => {
                    setGuess(answer)
                    setTrial(undefined)
                  }}
                />
                {answer}
              </label>
            ))}
          </fieldset>
          <button
            className="primary"
            disabled={!guess || !Number.isInteger(plan.seed) || plan.seed < 0 || plan.seed > 4294967295}
            onClick={() => setTrial(runPrediction(qr, plan, hints))}
          >
            Test prediction
          </button>
        </div>
      </div>
      {trial && (
        <div className="budget" aria-live="polite">
          <h3>{outcome(trial.informed, message)}</h3>
          <p>
            You predicted “{guess}”. {trial.footprint.length} squares covered · {trial.counts.modules}{' '}
            actually changed · {trial.counts.words.size} corrupted bytes · {trial.counts.structural}{' '}
            structural changes, including {trial.counts.format} format bits.
          </p>
          <p>
            Amber marks covered cells in flagged words. Known erasure addresses:{' '}
            {trial.known.join(', ') || 'none'}. These addresses came from the planned footprint, before
            comparing any bit values.
          </p>
          <div className="table-scroll">
            <table>
              <caption>Two decodes of the identical matrix</caption>
              <thead>
                <tr>
                  <th>Information supplied</th>
                  <th>2e + s / r</th>
                  <th>Measured result</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>No addresses</th>
                  <td>
                    {2 * trial.counts.words.size} / {qr.check.length}
                  </td>
                  <td>{outcome(trial.blind, message)}</td>
                </tr>
                <tr>
                  <th>{trial.known.length} addresses</th>
                  <td>
                    {2 * trial.unknown + trial.known.length} / {qr.check.length}
                  </td>
                  <td>{outcome(trial.informed, message)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            {trial.informed.reason ||
              'The decoder verified its final syndromes, then the exhibit checked the recovered text.'}{' '}
            The bound assumes readable format information. Above it, failure and miscorrection are both
            possible.
          </p>
          <button
            onClick={() => {
              apply(trial.grid)
              document.getElementById('lab')?.scrollIntoView()
            }}
          >
            Inspect in lab without hints
          </button>
        </div>
      )}
    </section>
  )
}
