import { useMemo, useState, useEffect } from 'react'
import { decode, encode, levels, type Level, type Grid } from './engine/qr'
import { breakGrid, changes, comparison, flipBits, hex, outcome, type SymbolGrid } from './engine/exhibit'
import { Matrix } from './Matrix'
import { Cinematic } from './Cinematic'
import { mul, add, evalDescending, alpha } from './engine/gf'
import { generator } from './engine/rs'

export function Compare() {
  const [level, select] = useState<Level>('M'),
    [spread, toggle] = useState(false)
  const pattern = useMemo(() => comparison(), [])
  const qr = useMemo(() => encode('QRX', level), [level])
  const cases = [pattern.packed, pattern.spread].map((indices) => {
    const grid = flipBits(qr, indices)
    return { grid, changes: changes(qr, grid), result: decode(grid) }
  })
  const active = spread ? 1 : 0
  return (
    <div className="lesson">
      <div className="lesson-figure">
        <Matrix
          grid={cases[active].grid}
          colors={Object.fromEntries(
            (spread ? pattern.spread : pattern.packed).map((i) => {
              const [x, y] = qr.positions[i]
              return [y * 21 + x, cases[active].grid[y][x] ? '#ac263b' : '#ffafb5']
            })
          )}
          label="Selected comparison matrix"
        />
      </div>
      <div>
        <h3>Same damage, different result</h3>
        <p>
          Both copies of “QRX” lose exactly ten payload bits. See how many different bytes those bits touch.
        </p>
        <div className="button-row">
          {['Concentrated', 'Distributed'].map((name, i) => (
            <button key={name} aria-pressed={active === i} onClick={() => toggle(i === 1)}>
              {name}
            </button>
          ))}
          <label>
            Comparison level
            <select value={level} onChange={(e) => select(e.target.value as Level)}>
              {levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="table-scroll">
          <table>
            <caption>
              Measured outcomes · {qr.check.length} parity bytes each · seed {pattern.seed}
            </caption>
            <thead>
              <tr>
                <th>Pattern</th>
                <th>Bits</th>
                <th>Words</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {cases.map((c, i) => (
                <tr key={i}>
                  <th>{i ? 'Distributed' : 'Concentrated'}</th>
                  <td>{c.changes.modules}</td>
                  <td>{c.changes.words.size}</td>
                  <td>{outcome(c.result, 'QRX')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>The coordinates stay fixed when you change levels. Each level has a different parity budget.</p>
      </div>
    </div>
  )
}

export function Tour({ close }: { close: () => void }) {
  const [time, tick] = useState(0),
    [run, play] = useState(true)
  const qr = useMemo(() => encode('QRX', 'M'), [])
  const damaged = useMemo(() => breakGrid(qr), [qr])
  const grid = time < 15 ? qr.grid : damaged
  const result = useMemo(() => decode(grid), [grid])
  const stops = [0, 15, 30, 55, 75, 90]
  let step = 0
  for (let scene = 1; scene < stops.length - 1; scene++) if (time >= stops[scene]) step = scene
  useEffect(() => {
    if (!run || time === 90) return
    const t = setTimeout(() => tick(time + 1), 1000)
    return () => clearTimeout(t)
  }, [run, time])
  return (
    <section id="tour" className="tour">
      <div className="section-heading">
        <div>
          <span className="eyebrow">GUIDED DEMONSTRATION</span>
          <h2>
            {
              [
                'Can information survive?',
                'Break four symbols',
                'Follow the decoder',
                'Compare equal damage',
                'Read the recovered message'
              ][step]
            }
          </h2>
        </div>
        <button onClick={close}>Exit demo</button>
      </div>
      <progress value={time} max={90} aria-label="Demo time" />
      <div className="button-row">
        <b>{time} / 90 s</b>
        <button
          onClick={() => {
            if (time === 90) tick(0)
            play(time === 90 || !run)
          }}
        >
          {time === 90 ? 'Replay demo' : run ? 'Pause demo' : 'Resume demo'}
        </button>
        <button disabled={!step} onClick={() => tick(stops[step - 1])}>
          Previous scene
        </button>
        {step===4 && <a href="#predict" onClick={()=>play(false)}>Try the advanced erasure experiment</a>}
        <button disabled={time === 90} onClick={() => tick(stops[step + 1])}>
          Skip scene
        </button>
      </div>
      {step === 2 ? (
        <Cinematic
          qr={qr}
          grid={grid}
          result={result}
          message="QRX"
          guidedStage={Math.min(6, Math.floor(((time - 30) * 7) / 25))}
          guidedPlaying={run}
        />
      ) : step === 3 ? (
        <Compare />
      ) : (
        <div className="lesson">
          <div className="lesson-figure">
            <Matrix grid={step === 4 ? (result.grid ?? grid) : grid} label="Live demo QR" />
          </div>
          <div>
            <h3>{step === 0 ? '“QRX” becomes a real QR code' : outcome(result, 'QRX')}</h3>
            <p>
              {step === 0
                ? 'Its 16 data codewords travel with ten parity codewords.'
                : step === 1
                  ? 'Ten bits across four different codewords were flipped. The decoder receives only this damaged grid.'
                  : 'The decoder located the errors, solved for their magnitudes and checked the repaired block. The original text confirms the match. A scratched ticket can survive the same way once a camera locates its grid.'}
            </p>
            <code>
              Recovered {JSON.stringify(result.message)} · {result.trace?.positions.length ?? 0} corrected
              words
            </code>
          </div>
        </div>
      )}
    </section>
  )
}

export function ExportGrid({ grids }: { grids: [string, Grid | undefined][] }) {
  const [selected, set] = useState(0)
  const [name, grid] = grids[selected]
  function save(format: 'svg' | 'png') {
    if (!grid) return
    const download = (url: string) => {
      const a = document.createElement('a')
      a.href = url
      a.download = 'QRX-' + name + '.' + format
      a.click()
    }
    if (format === 'svg') {
      const paths = grid
        .flatMap((row, y) =>
          row.flatMap((bit, x) => (bit ? ['M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'] : []))
        )
        .join('')
      const body =
        '<svg xmlns="http://www.w3.org/2000/svg" width="580" height="580" viewBox="0 0 29 29" shape-rendering="crispEdges"><rect width="29" height="29" fill="white"/><path d="' +
        paths +
        '"/></svg>'
      const url = URL.createObjectURL(new Blob([body], { type: 'image/svg+xml' }))
      download(url)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } else {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 580
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, 580, 580)
      ctx.fillStyle = 'black'
      grid.forEach((row, y) =>
        row.forEach((bit, x) => {
          if (bit) ctx.fillRect((x + 4) * 20, (y + 4) * 20, 20, 20)
        })
      )
      download(canvas.toDataURL('image/png'))
    }
  }
  return (
    <details>
      <summary>Scan or download a QR code</summary>
      <div className="lesson">
        <div className="lesson-figure">
          {grid && <Matrix grid={grid} label="Scan-ready black and white QR" />}
        </div>
        <div>
          <label>
            Scan view
            <select value={selected} onChange={(e) => set(+e.target.value)}>
              {grids.map(([label], i) => (
                <option key={label} value={i}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <p>
            {grid
              ? 'Point a phone camera at the black-and-white symbol. A four-module white margin surrounds it. Camera recognition also needs to locate the grid.'
              : 'The decoder could not reconstruct this block.'}
          </p>
          <div className="button-row">
            <button disabled={!grid} onClick={() => save('png')}>
              Download PNG
            </button>
            <button disabled={!grid} onClick={() => save('svg')}>
              Download SVG
            </button>
          </div>
        </div>
      </div>
    </details>
  )
}

function binary(n: number) {
  return n.toString(2).padStart(8, '0')
}
function polynomial(n: number) {
  return (
    Array.from({ length: 8 }, (_, i) => 7 - i)
      .filter((i) => n & (1 << i))
      .map((i) => (i === 0 ? '1' : i === 1 ? 'x' : 'x^' + i))
      .join(' + ') || '0'
  )
}
export function Field({ qr, received }: { qr: SymbolGrid; received?: number[] }) {
  const [a, setA] = useState(83),
    [b, setB] = useState(202),
    [root, setRoot] = useState(0)
  return (
    <details>
      <summary>Finite field playground</summary>
      <p>
        Each byte is a polynomial with eight on/off coefficients. Adding equal powers cancels them.
        Multiplication reduces the result modulo 0x11D so it fits in a byte.
      </p>
      {(
        [
          ['A', a, setA],
          ['B', b, setB]
        ] as const
      ).map(([label, n, set]) => (
        <label key={label}>
          {label} · {n} · {binary(n)} · {polynomial(n)}
          <input type="range" min={0} max={255} value={n} onChange={(e) => set(+e.target.value)} />
        </label>
      ))}
      <p>
        <code>
          A XOR B = {binary(add(a, b))} · A × B = 0x{hex(mul(a, b))}
        </code>
      </p>
      <details>
        <summary>Generator and syndrome evaluation</summary>
        <p>Generator coefficients, leading first: {generator(qr.check.length).map(hex).join(' ')}</p>
        <label>
          Root exponent
          <input
            type="range"
            min={0}
            max={qr.check.length - 1}
            value={Math.min(root, qr.check.length - 1)}
            onChange={(e) => setRoot(+e.target.value)}
          />
        </label>
        <code>
          R(α^{Math.min(root, qr.check.length - 1)}) ={' '}
          {received
            ? hex(evalDescending(received, alpha(Math.min(root, qr.check.length - 1))))
            : 'unavailable'}
        </code>
      </details>
    </details>
  )
}
export function UnderHood() {
  const [checks, setChecks] = useState<string[]>([])
  return (
    <section className="essay">
      <h2>Under the hood</h2>
      <p>
        QR Version 1 · one block · byte mode · L/M/Q/H. UTF-8 is encoded without ECI. External scanner
        interpretation of non-ASCII bytes can vary.
      </p>
      <p>
        Our TypeScript decoder reads BCH format information, unmasks the matrix, builds syndromes in GF(256),
        locates errors and solves their magnitudes. Finder patterns are reconstructed from geometry. The
        browser receives an aligned grid.
      </p>
      <p>
        React renders the exhibit. Codex assisted with implementation and testing. Independent matrix tests
        use node-qrcode.{' '}
        <a href="https://www.thonky.com/qr-code-tutorial/error-correction-coding">QR parity reference</a> ·{' '}
        <a href="https://github.com/soldair/node-qrcode">Reference encoder</a>
      </p>
      <button
        onClick={() =>
          setChecks(
            levels.map((l) => {
              const q = encode('QRX', l)
              const r = decode(breakGrid(q))
              return (
                l +
                ' · ' +
                (r.message === 'QRX' && r.trace?.verified.every((v) => v === 0) ? 'passed' : 'failed')
              )
            })
          )
        }
      >
        Run deterministic self-tests
      </button>
      <p role="status">{checks.join(' / ')}</p>
    </section>
  )
}
