import { Encoding, CodeExplorer, audiences, type Audience } from './Encoding'
import { Simulation } from './Simulation'
import { breakGrid, changes } from './engine/exhibit'
import { Cinematic } from './Cinematic'
import { Compare, Tour, Field, ExportGrid, UnderHood } from './Exhibits'
import { useEffect, useMemo, useRef, useState } from 'react'
import { capacity, decode, encode, levels, size, type Grid, type Level } from './engine/qr'
import { copyGrid, damage, paint, patterns, type Brush } from './engine/damage'
import { Matrix, type Point } from './Matrix'
import { Anatomy, Microscope } from './Learn'
import { Experiment } from './Experiment'

interface Stroke {
  grid: Grid
  visited: Set<number>
  last: Point
}
const defaultMessage = 'QRX'
function difference(first: Grid, second: Grid) {
  return first.flatMap((row, y) => row.flatMap((value, x) => (value !== second[y][x] ? [y * size + x] : [])))
}

export function Lab() {
  const [audience, setAudience] = useState<Audience>('Beginner')
  const [input, setInput] = useState(defaultMessage)
  const [message, setMessage] = useState(defaultMessage)
  const [level, setLevel] = useState<Level>('M')
  const [history, setHistory] = useState<Grid[]>([])
  const [index, setIndex] = useState(0)
  const [draft, setDraft] = useState<Grid>()
  const [brush, setBrush] = useState(1)
  const [mode, setMode] = useState<Brush>('Erase')
  const [amount, setAmount] = useState(8)
  const [seed, setSeed] = useState(42)
  const [challenge, setChallenge] = useState(false)
  const [best, setBest] = useState(0)
  const stroke = useRef<Stroke | null>(null)
  const qr = useMemo(() => encode(message, level), [message, level])
  const [warning, warn] = useState('')
  const [tour, setTour] = useState(false),
    [film, launch] = useState(0)
  const frame = useRef<number | undefined>(undefined)
  useEffect(() => () => cancelAnimationFrame(frame.current ?? 0), [])
  const baseGrid = history[index] ?? qr.grid
  const grid = draft ?? baseGrid
  const result = useMemo(() => decode(grid), [grid])
  const bytes = new TextEncoder().encode(input).length
  const changed = difference(qr.grid, grid)
  const matched = result.message === message
  const counts = changes(qr, grid)
  const wordChanges = counts.words.size
  const paintColors: Record<number, string> = {}
  for (const position of changed) {
    const row = Math.floor(position / size)
    paintColors[position] = grid[row][position % size] ? '#a41c2e' : '#ffafb5'
  }
  const repaired = result.grid
  const recoveryColors: Record<number, string> = {}
  if (repaired) {
    for (const position of difference(grid, repaired)) {
      const row = Math.floor(position / size),
        column = position % size
      const dark = repaired[row][column]
      const structural = qr.metadata[row][column].index === undefined
      if (structural) recoveryColors[position] = dark ? '#344690' : '#c7d6ff'
      else recoveryColors[position] = dark ? '#12683f' : '#a8e4bf'
    }
  }
  function commit(next: Grid) {
    if (!difference(baseGrid, next).length) return
    setHistory([...(history.length ? history.slice(0, index + 1) : [qr.grid]), next])
    setIndex(index + 1)
    if (challenge) {
      const block = decode(next).trace?.corrected
      if (block?.every((v, i) => v === qr.words[i]))
        setBest((value) => Math.max(value, changes(qr, next).words.size))
    }
  }
  function generate() {
    if (bytes > capacity(level)) return
    clearStroke()
    warn('')
    // TextEncoder replaces lone surrogates with U+FFFD.
    setMessage(new TextDecoder('utf-8', { ignoreBOM: true }).decode(new TextEncoder().encode(input)))
    setHistory([])
    setIndex(0)
    setBest(0)
  }
  function chooseLevel(next: Level) {
    if (Math.max(qr.bytes.length, bytes) > capacity(next)) {
      warn(
        'Level ' +
          next +
          ' holds ' +
          capacity(next) +
          ' UTF-8 bytes. Shorten the message and press Generate before switching. The lab is still using level ' +
          level +
          '.'
      )
      return
    }
    warn('')
    clearStroke()
    setLevel(next)
    setHistory([])
    setIndex(0)
    setBest(0)
  }
  function clearStroke() {
    cancelAnimationFrame(frame.current ?? 0)
    frame.current = undefined
    stroke.current = null
    setDraft(undefined)
  }
  function liveFrame() {
    if (frame.current !== undefined) return
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined
      if (stroke.current) setDraft(copyGrid(stroke.current.grid))
    })
  }
  function start(point: Point) {
    const next = copyGrid(grid)
    const visited = new Set<number>()
    paint(next, ...point, brush, mode, visited)
    stroke.current = { grid: next, visited, last: point }
    liveFrame()
  }
  function move(point: Point) {
    const current = stroke.current
    if (!current) return
    const [x, y] = current.last
    const dx = point[0] - x,
      dy = point[1] - y
    const steps = Math.max(Math.abs(dx), Math.abs(dy), 1)
    for (let i = 1; i <= steps; i++) {
      paint(
        current.grid,
        Math.round(x + (i * dx) / steps),
        Math.round(y + (i * dy) / steps),
        brush,
        mode,
        current.visited
      )
    }
    current.last = point
    liveFrame()
  }
  function end() {
    if (stroke.current) commit(stroke.current.grid)
    clearStroke()
  }
  const status = matched
    ? 'Verified match'
    : result.message === undefined
      ? 'Decode failed'
      : 'Decoded a different message'
  const metrics = [
    ['Changed modules', changed.length],
    ['Changed codewords', wordChanges],
    ['Parity codewords', qr.check.length],
    ['Nonzero syndromes', result.trace?.syndromes.filter(Boolean).length ?? '—'],
    ['Corrected symbols', repaired ? (result.trace?.positions.length ?? 0) : '—']
  ] as const
  return (
    <>
      <section className="opening">
        <span className="eyebrow">QRX / REED–SOLOMON LABORATORY</span>
        <h1 id="headline">
          How can information survive <em>destruction?</em>
        </h1>
        <p className="first-result" aria-live="polite">{changed.length===0?'Paint over a square or try a repeatable break.':
            changed.length+' changed squares · '+wordChanges+' damaged bytes · '+status.toLowerCase()+'.'}</p>
        <div className="button-row">
          <button
            className="primary"
            onClick={() => {
              clearStroke()
              commit(breakGrid(qr))
            }}
          >
            Try to destroy it.
          </button>
          <button
            onClick={() => {
              launch((v) => v + 1)
              document.getElementById('film')?.scrollIntoView()
            }}
          >
            Show me how
          </button>
          <button
            onClick={() => {
              setTour(true)
              requestAnimationFrame(() => document.getElementById('tour')?.scrollIntoView())
            }}
          >
            90-second demo
          </button>
        </div>
      </section>
      {tour && <Tour close={() => setTour(false)} />}
      <section className="lab" id="lab" aria-labelledby="lab-title">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              <i /> INTERACTIVE EXPERIMENT
            </span>
            <h2 id="lab-title">Destruction lab</h2>
          </div>
          <span className="spec">V1 · 21 × 21 GRID</span>
        </div>
        <div className="instrument">
          <div className="matrices">
            <figure>
              <figcaption>
                <span>Original</span>
                <small>REFERENCE</small>
              </figcaption>
              <Matrix grid={qr.grid} label="Original QR code" />
            </figure>
            <figure className="target">
              <figcaption>
                <span>Damaged</span>
                <small>EDITABLE</small>
              </figcaption>
              <Matrix
                grid={draft ?? grid}
                colors={paintColors}
                label="Damage grid. Use arrow keys and Space to edit."
                start={start}
                move={move}
                end={end}
              />
              <div className="matrix-reading">
                <strong>{status}</strong> · {changed.length} squares / {wordChanges} bytes
              </div>
            </figure>
            <figure>
              <figcaption>
                <span>Reconstructed</span>
                <small>DECODER OUTPUT</small>
              </figcaption>
              {repaired ? (
                <Matrix grid={repaired} colors={recoveryColors} label="Reconstructed QR code" />
              ) : (
                <div className="no-grid">No verified block</div>
              )}
            </figure>
          </div>
          <aside className="controls" aria-label="Damage controls">
            <form
              onSubmit={(event) => {
                event.preventDefault()
                generate()
              }}
            >
              <label htmlFor="message">Message</label>
              <div className="input-row">
                <input id="message" value={input} onChange={(e) => setInput(e.target.value)} />
                <button className="primary" disabled={bytes > capacity(level)}>
                  Generate
                </button>
              </div>
              <div className={bytes > capacity(level) ? 'byte-count invalid' : 'byte-count'}>
                {bytes} / {capacity(level)} UTF-8 bytes
              </div>
            </form>
            <div className="control-pair">
              <label>
                Correction
                <select value={level} onChange={(e) => chooseLevel(e.target.value as Level)}>
                  {levels.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              {warning && <p role="alert">{warning}</p>}
            </div>
            <div className="control-pair">
              <label>
                Brush size
                <select value={brush} onChange={(e) => setBrush(+e.target.value)}>
                  {[1, 2, 3, 5].map((value) => (
                    <option key={value} value={value}>
                      {value} × {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Manual tool
                <select value={mode} onChange={(e) => setMode(e.target.value as Brush)}>
                  <option>Erase</option>
                  <option>Flip</option>
                </select>
              </label>
            </div>
            <div className="button-row history">
              <button disabled={index === 0} onClick={() => setIndex(index - 1)}>
                Undo
              </button>
              <button disabled={index >= history.length - 1} onClick={() => setIndex(index + 1)}>
                Redo
              </button>
              <button disabled={!changed.length} onClick={() => commit(qr.grid)}>
                Reset
              </button>
            </div>
          </aside>
        </div>
        <div className="result" data-match={matched} role="status">
          <div>
            <span className="result-tag">
              <i />
              {status}
            </span>
            {changed.length > 0 && (
              <strong className="surprise">
                You damaged {changed.length} {changed.length === 1 ? 'square' : 'squares'}, affecting{' '}
                {wordChanges} {wordChanges === 1 ? 'byte' : 'bytes'}.
              </strong>
            )}
            <p>
              {result.reason ??
                (wordChanges
                  ? wordChanges +
                    ' changed codewords · located indices ' +
                    (result.trace?.positions.join(', ') || 'none') +
                    ' · ' +
                    (result.trace?.positions.length ?? 0) +
                    ' symbols corrected.'
                  : 'Decoder output compared with the original message.')}
            </p>
          </div>
          <div className="readout">
            <span>
              Original <code>{JSON.stringify(message)}</code>
            </span>
            <span>
              Recovered <code>{result.message === undefined ? '—' : JSON.stringify(result.message)}</code>
            </span>
          </div>
        </div>
        <dl className="metrics">
          {metrics.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <label className="audience">
          Explanation level
          <select value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
            {audiences.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <div className="budget">
          <p>
            {audience === 'Beginner'
              ? 'A byte is eight bits. Several broken squares can belong to just one byte.'
              : audience === 'Programmer'
                ? 'Floor(bitIndex / 8) gives a byte address. A Set counts each damaged address once.'
                : 'Each corrupted coefficient contributes an exponential term to the syndrome sequence over GF(256).'}
          </p>
          <div>
            <strong>Live recovery budget</strong>
            <p>
              {qr.data.length} data + {qr.check.length} parity bytes · {wordChanges} of{' '}
              {Math.floor(qr.check.length / 2)} guaranteed unknown errors · {counts.structural} structural
              changes.
            </p>
          </div>
          <div className="budget-bars" aria-hidden="true">
            {qr.check.map((_, i) => (
              <i key={i} className={i < 2 * wordChanges ? 'used' : ''} />
            ))}
          </div>
          <p>
            <code>2e ≤ r</code> · 2 × {wordChanges} {2 * wordChanges <= qr.check.length ? '≤' : '>'}{' '}
            {qr.check.length}. The reference reveals the true error count only to the experiment. Beyond the
            bound, recovery may fail or return a different valid block.
          </p>
          <p>
            Located word indices: {result.trace?.positions.join(', ') || 'none'} · {status}
          </p>
        </div>
        <ExportGrid
          grids={[
            ['Original', qr.grid],
            ['Damaged', grid],
            ['Reconstructed', repaired]
          ]}
        />
        <div className="damage-bar">
          <div>
            <strong>Apply damage</strong>
            <p>Patterns flip the selected modules.</p>
          </div>
          <label>
            Modules
            <input
              aria-label="Damage modules"
              type="number"
              min="1"
              max="441"
              value={amount}
              onChange={(e) => setAmount(e.target.valueAsNumber || 0)}
            />
          </label>
          <label>
            Seed
            <input
              aria-label="Damage seed"
              type="number"
              min="0"
              max="4294967295"
              step="1"
              value={Number.isFinite(seed) ? seed : ''}
              onChange={(e) => setSeed(e.target.valueAsNumber)}
            />
          </label>
          <div className="button-row">
            {patterns.map((pattern) => (
              <button
                key={pattern}
                disabled={
                  amount < 1 ||
                  amount > 441 ||
                  !Number.isInteger(amount) ||
                  !Number.isInteger(seed) ||
                  seed < 0 ||
                  seed > 4294967295
                }
                onClick={() => commit(damage(grid, pattern, amount, seed))}
              >
                {pattern}
              </button>
            ))}
          </div>
        </div>
        <div className="lab-note">
          <p>
            Red marks damage. Green marks corrected codeword bits. Blue marks restored structure, including
            format and finder patterns. The grid is already aligned, so damaged finder patterns do not
            simulate a camera scan.
          </p>
          <a href="#anatomy">Explore the anatomy ↗</a>
        </div>
      </section>
      <Encoding
        qr={qr}
        message={message}
        audience={audience}
        edit={() => document.getElementById('message')?.focus()}
      />
      <Simulation key={level + '|' + message} qr={qr} message={message} apply={commit} />
      <section id="film" className="essay">
        <h2>Recovery, frame by frame.</h2>
        <Cinematic
          key={film}
          startPlaying={film > 0}
          qr={qr}
          grid={grid}
          result={result}
          message={message}
          audience={audience}
        />
      </section>
      <CodeExplorer qr={qr} result={result} />
      <Anatomy qr={qr} grid={grid} result={result} />
      <section className="essay" id="compare">
        <Compare />
      </section>
      <Microscope qr={qr} result={result} />
      <Field qr={qr} received={result.trace?.received} />
      <Experiment
        openTrial={(text, l, damaged) => {
          clearStroke()
          warn('')
          setInput(text)
          setMessage(text)
          setLevel(l)
          setBest(0)
          setHistory([encode(text, l).grid, damaged])
          setIndex(1)
          window.location.hash = 'lab'
        }}
      />
      <section id="challenge" className="essay">
        <span className="eyebrow">
          <i /> CHALLENGE
        </span>
        <h2>How much can you remove?</h2>
        <p>
          Start with a clean matrix and try to change as many codewords as possible while keeping a verified
          match. Compare a tight cluster with the same number of scattered edits.
        </p>
        <button
          className="primary"
          onClick={() => {
            setChallenge(!challenge)
            setBest(0)
            if (!challenge) {
              setHistory([])
              setIndex(0)
              window.location.hash = 'lab'
            }
          }}
        >
          {challenge ? 'End challenge' : 'Start challenge'}
        </button>
        {challenge && (
          <p aria-live="polite">
            Best verified attempt: {best} changed codewords. Current attempt: {status}. {wordChanges}{' '}
            codewords changed; level {level} guarantees correction of up to {Math.floor(qr.check.length / 2)}{' '}
            unknown errors when format is readable.
          </p>
        )}
      </section>
      <section className="essay relevance">
        <span className="eyebrow">
          <i /> REAL-WORLD RELEVANCE
        </span>
        <h2>Redundancy travels with the data.</h2>
        <p>
          QR payments, transport tickets, and product labels use QR parity to help recover data from worn or
          dirty symbols after the reader locates the grid. Storage and digital communication use related
          error-correcting codes to recover corrupted symbols in sectors or transmitted blocks.
        </p>
      </section>
      <UnderHood />
    </>
  )
}
