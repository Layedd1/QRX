import type { Audience } from './Encoding'
import { useEffect, useState } from 'react'
import { Matrix } from './Matrix'
import type { Grid, DecodeResult } from './engine/qr'
import { hex, outcome, type SymbolGrid } from './engine/exhibit'
import { dataSize } from './engine/qr'

const titles = [
  'What information was received?',
  'How are bits grouped into bytes?',
  'Which bytes provide redundancy?',
  'How does the decoder detect inconsistency?',
  'How does it locate corrupted bytes?',
  'How does it calculate corrections?',
  'How does it verify the result?'
]
const notes = [
  'Read the marked modules in zigzag order, skipping structural patterns.',
  'Reverse the mask. Eight consecutive bits make one received byte.',
  'Data and parity travel together in one Reed–Solomon block.',
  'Evaluate the received polynomial at the generator roots. A nonzero syndrome exposes an inconsistent block.',
  'Berlekamp–Massey builds the locator polynomial. Chien search tests its roots against the 26 possible positions.',
  'XOR each received symbol with the magnitude obtained by solving the syndrome equations.',
  'Check the corrected block at every generator root, then compare the decoded message with the experimental reference.'
]
export function Cinematic({
  qr,
  grid,
  result,
  message,
  startPlaying = false,
  guidedStage,
  audience = 'Beginner',
  guidedPlaying = true
}: {
  qr: SymbolGrid
  grid: Grid
  result: DecodeResult
  message: string
  startPlaying?: boolean
  guidedStage?: number
  audience?: Audience
  guidedPlaying?: boolean
}) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [stage, setStage] = useState(0),
    [frame, setFrame] = useState(0)
  const [playing, play] = useState(startPlaying && !reduced),
    [speed, setSpeed] = useState(1)
  const step = guidedStage ?? stage
  const trace = result.trace
  const words = trace?.received ?? []
  const groups = result.format ? dataSize[result.format.level] : 0
  let last = 0
  if (step === 0) last = qr.positions.length - 1
  if (step === 1) last = qr.words.length - 1
  if (step === 4 || step === 5) last = Math.max(0, (trace?.positions.length ?? 0) - 1)
  const current = Math.min(frame, last)
  function go(value: number) {
    setStage(value)
    setFrame(0)
  }
  useEffect(() => {
    if (guidedStage !== undefined) {
      setFrame(0)
    }
  }, [guidedStage])
  useEffect(() => {
    if (!guidedPlaying || (!playing && guidedStage === undefined) || (reduced && guidedStage !== undefined))
      return
    const id = window.setTimeout(
      () => {
        if (current < last) setFrame(Math.min(last, current + (step === 0 ? 3 : 1)))
        else if (guidedStage === undefined) {
          if (stage === 6) play(false)
          else go(stage + 1)
        }
      },
      (current === last ? 1800 : step === 0 ? 45 : step === 1 ? 110 : 500) / speed
    )
    return () => clearTimeout(id)
  }, [playing, current, last, step, stage, speed, guidedStage, reduced, guidedPlaying])
  const word = step === 1 ? current : trace?.positions[current]
  const colors: Record<number, string> = {}
  qr.positions.forEach(([x, y], i) => {
    const index = i >>> 3
    let show = false
    if (step === 0) show = i <= current
    if (step === 1 || step === 4 || step === 5) show = index === word
    if (step === 2) show = index >= groups && Boolean(trace)
    if (show) colors[y * 21 + x] = grid[y][x] ? '#2945ad' : '#b6c8ff'
  })
  const suffix = step === 6 && result.grid ? result.grid : grid
  return (
    <div className="cinema">
      <div className="film-grid">
        <Matrix grid={suffix} colors={colors} label={'Recovery stage ' + (step + 1)} />
      </div>
      <div className="film-data">
        <span className="eyebrow">RECOVERY CINEMATIC · {step + 1} / 7</span>
        <h3>{titles[step]}</h3>
        <progress max={7} value={step + 1} aria-label="Stage progress" />
        <p>
          {audience === 'Beginner'
            ? [
                'The decoder reads the damaged squares in order.',
                'Eight unmasked bits fit in one byte.',
                'The blue region holds extra check bytes.',
                'Each check gives zero for an intact block. A nonzero value exposes damage.',
                'A calculation turns those failed checks into byte addresses.',
                'For each address, the decoder calculates which bits to flip back.',
                'First check the block again. Then the exhibit compares the decoded text to the original.'
              ][step]
            : notes[step]}
        </p>
        {step === 1 && words.length > 0 && (
          <div className="bit-row" aria-label="Eight received bits">
            {words[current]
              .toString(2)
              .padStart(8, '0')
              .split('')
              .map((b, i) => (
                <code key={i}>{b}</code>
              ))}
          </div>
        )}
        {audience === 'Mathematician' && (
          <p>
            <code>Sⱼ = R(αʲ)</code> · {trace?.syndromes.length ?? 0} evaluations in this trace.
          </p>
        )}
        {!trace ? (
          <p role="status">{result.reason} · Payload decoding stopped at format selection.</p>
        ) : (
          <div className="trace-values">
            {step === 0 && (
              <>
                Placement bit {current + 1} / 208 · column {qr.positions[current][0] + 1}, row{' '}
                {qr.positions[current][1] + 1}
              </>
            )}
            {step === 1 && (
              <>
                Word {current} · {words[current].toString(2).padStart(8, '0')} → 0x{hex(words[current])}
              </>
            )}
            {step === 2 && (
              <>
                Data [{words.slice(0, groups).map(hex).join(' ')}]<br />
                Parity [{words.slice(groups).map(hex).join(' ')}]
              </>
            )}
            {step === 3 && <>S = [{trace.syndromes.map(hex).join(' ')}]</>}
            {step === 4 && (
              <>
                Locator [{trace.locator.map(hex).join(' ')}] · roots at words{' '}
                {trace.positions.join(', ') || 'none'}
              </>
            )}
            {step === 5 &&
              (trace.corrected && word !== undefined ? (
                <>
                  Word {word}: {hex(words[word])} XOR {hex(trace.magnitudes[current])} ={' '}
                  {hex(trace.corrected[word])}
                </>
              ) : (
                (result.reason ?? 'No symbol required correction.')
              ))}
            {step === 6 && (
              <>
                Final syndromes [{trace.verified.map(hex).join(' ')}] ·{' '}
                {trace.corrected ? 'Valid block' : 'Correction unverified'}
                <br />
                {outcome(result, message)} {JSON.stringify(result.message)}
              </>
            )}
          </div>
        )}
        {result.reason && trace && <p>{result.reason}</p>}
        {guidedStage === undefined && (
          <div className="button-row">
            <button
              onClick={() => {
                if (!playing && stage === 6) go(0)
                play(!playing)
              }}
            >
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              disabled={!stage}
              onClick={() => {
                play(false)
                go(stage - 1)
              }}
            >
              Previous stage
            </button>
            <button
              disabled={stage === 6}
              onClick={() => {
                play(false)
                go(stage + 1)
              }}
            >
              Next stage
            </button>
            <button
              onClick={() => {
                go(0)
                play(false)
              }}
            >
              Restart
            </button>
            <label>
              Speed
              <select value={speed} onChange={(e) => setSpeed(+e.target.value)}>
                {[0.5, 1, 2, 4].map((s) => (
                  <option key={s} value={s}>
                    {s}×
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {guidedStage === undefined && last > 0 && (
          <label>
            Inspect {step === 0 ? 'position' : step === 1 ? 'byte' : 'location'}
            <input
              type="range"
              min={0}
              max={last}
              value={current}
              onChange={(e) => {
                play(false)
                setFrame(+e.target.value)
              }}
            />
          </label>
        )}
        <details>
          <summary>Advanced mathematics</summary>
          <p>
            Sⱼ = R(αʲ). A root of the locator at α⁻ᵏ identifies the symbol with degree k. The decoder solves
            Sⱼ = Σ EᵢXᵢʲ and checks every syndrome again.
          </p>
        </details>
      </div>
    </div>
  )
}
