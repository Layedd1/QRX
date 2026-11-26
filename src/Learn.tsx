import { useState } from 'react'
import { Matrix, type Point } from './Matrix'
import { size, type DecodeResult, type Role, type Grid, encode } from './engine/qr'
import { correct, generator } from './engine/rs'

type Symbol = ReturnType<typeof encode>
const hex = (n: number) => n.toString(16).toUpperCase().padStart(2, '0')
const roles: Record<Role, [string, string]> = {
  finder: ['Finder', '#844483'],
  separator: ['Separator', '#757175'],
  timing: ['Timing', '#98631b'],
  format: ['Format', '#174395'],
  dark: ['Fixed dark', '#4e5750'],
  data: ['Data', '#14776d'],
  parity: ['Parity', '#384ccc']
}
export function Anatomy({ qr, grid, result }: { qr: Symbol; grid: Grid; result: DecodeResult }) {
  const [layers, setLayers] = useState<Role[]>(['finder', 'timing', 'format', 'parity'])
  const [[x, y], select] = useState<Point>([20, 20])
  const cell = qr.metadata[y][x]
  const colors: Record<number, string> = {}
  qr.metadata.forEach((row, r) =>
    row.forEach((module, c) => {
      if (layers.includes(module.role))
        colors[r * size + c] = roles[module.role][1] + (qr.grid[r][c] ? '' : '40')
    })
  )
  const index = cell.index
  const word = index === undefined ? undefined : index >>> 3
  const t = result.trace
  const formatMatches = result.format?.level === qr.level && result.format.mask === qr.mask
  if (word !== undefined)
    for (const [cx, cy] of qr.positions.slice(word * 8, word * 8 + 8))
      colors[cy * size + cx] = grid[cy][cx] ? '#1949a0' : '#a4c8ff'
  return (
    <section className="essay" id="anatomy">
      <span className="eyebrow">
        <i /> QR X-RAY / ANATOMY
      </span>
      <h2>Every square has a job.</h2>
      <div className="lesson">
        <div className="lesson-figure">
          <Matrix
            grid={grid}
            label="QR anatomy. Use arrow keys to inspect modules."
            colors={colors}
            inspect={select}
          />
        </div>
        <div>
          <p>
            Codeword bits start at the bottom right and weave through pairs of columns, skipping reserved
            modules. Mask {qr.mask} flips selected modules to avoid patterns that are hard to scan.
          </p>
          <fieldset className="layers">
            <legend>Highlight roles</legend>
            {Object.entries(roles).map(([role, [label, color]]) => (
              <label key={role}>
                <input
                  type="checkbox"
                  checked={layers.includes(role as Role)}
                  onChange={(event) =>
                    setLayers(
                      event.target.checked
                        ? [...layers, role as Role]
                        : layers.filter((item) => item !== role)
                    )
                  }
                />
                <i style={{ background: color }} />
                {label}
              </label>
            ))}
          </fieldset>
          <p className="inspection" aria-live="polite">
            <strong>{roles[cell.role][0]}</strong> · Column {x + 1}, row {y + 1} · displayed bit{' '}
            {Number(grid[y][x])}
            {index !== undefined && (
              <>
                {' '}
                · word index {index >>> 3} (0x{hex(qr.words[index >>> 3])}) · received unmasked bit{' '}
                {t ? (t.received[index >>> 3] >>> (7 - (index % 8))) & 1 : 'unavailable'}
              </>
            )}
          </p>
          <p>
            Select a byte to highlight its eight modules. Each column shows original / received / corrected,
            in hex. Word indices start at zero.
          </p>
          {!formatMatches && (
            <p>
              Format unreadable or different from reference. Reference roles and decoder bytes may differ.
            </p>
          )}
          <div className="word-strip">
            {qr.words.map((orig, i) => {
              const recv = t?.received[i],
                fixed = t?.corrected?.[i]
              const label =
                fixed !== undefined && fixed !== recv
                  ? 'Repaired'
                  : recv !== undefined && recv !== orig
                    ? 'Changed'
                    : i >= qr.data.length
                      ? 'Parity'
                      : 'Data'
              return (
                <button
                  key={i}
                  data-kind={label}
                  aria-pressed={word === i}
                  onClick={() => select(qr.positions[i * 8])}
                >
                  <small>
                    W{i} · {i >= qr.data.length ? 'P' : 'D'}
                  </small>
                  <code>
                    {hex(orig)}/{recv === undefined ? '—' : hex(recv)}/
                    {fixed === undefined ? '—' : hex(fixed)}
                  </code>
                  <small>{label}</small>
                </button>
              )
            })}
          </div>
          <p className="muted">Version 1 has zero alignment patterns and zero remainder bits.</p>
        </div>
      </div>
    </section>
  )
}
function Bytes({ values }: { values?: number[] }) {
  return values?.length ? (
    <div className="bytes">
      {values.map((value, i) => (
        <code key={i}>{hex(value)}</code>
      ))}
    </div>
  ) : (
    <p className="muted">No values at this stage.</p>
  )
}
const demo = [7, 12]
const demoParity = demo[0] + demo[1]
const stages = [
  [
    'Information becomes numbers',
    'A UTF-8 encoder translates characters into bytes. Mode, length, and padding are added to form data codewords.'
  ],
  [
    'Calculate extra parity',
    'A generator polynomial divides the shifted data polynomial. Its remainder supplies the parity bytes.'
  ],
  [
    'Receive corrupted symbols',
    'The decoder reads the damaged matrix and reverses the mask, then groups the recovered bits into bytes.'
  ],
  [
    'Measure the syndromes',
    'Evaluate the received block at the generator roots. Any nonzero result means the block violates at least one parity check.'
  ],
  [
    'Locate the errors',
    'Berlekamp–Massey finds the locator polynomial. Chien search tests which codeword positions correspond to its roots.'
  ],
  [
    'Calculate the error magnitudes',
    'Solve a finite-field linear system to learn which XOR value to apply at each located codeword.'
  ],
  [
    'Verify the corrected data',
    'Evaluate the corrected block at the same roots again. A zero vector confirms that the corrected block satisfies the parity checks.'
  ]
]
export function Microscope({ qr, result }: { qr: Symbol; result: DecodeResult }) {
  const [stage, setStage] = useState(0)
  const trace = result.trace
  const [title, description] = stages[stage]
  const values = [
    qr.bytes,
    qr.check,
    trace?.received,
    trace?.syndromes,
    trace?.locator,
    trace?.magnitudes,
    trace?.verified
  ]
  const names = [
    'UTF-8 input',
    'Parity codewords',
    'Received codewords',
    'Syndromes',
    'Locator coefficients (lowest degree first)',
    'XOR magnitudes',
    'Verification syndromes'
  ]
  return (
    <section className="essay" id="microscope">
      <span className="eyebrow">
        <i /> MATHEMATICAL MICROSCOPE
      </span>
      <h2>How parity remembers.</h2>
      <p>
        In a small teaching model, store {demo[0]} and {demo[1]} with their sum, {demoParity}. If you know the
        second value disappeared, subtraction restores it: {demoParity} − {demo[0]} = {demo[1]}. QR codes use
        related polynomial checks to locate and repair unknown errors.
      </p>
      <div className="stepper">
        <div className="step-tabs" aria-label="Recovery stages">
          {stages.map(([name], i) => (
            <button
              key={name}
              aria-label={name}
              aria-current={stage === i ? 'step' : undefined}
              onClick={() => setStage(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <h3>{title}</h3>
        <p>{description}</p>
        <strong className="mono">{names[stage]} · HEX</strong>
        <Bytes values={values[stage]} />
        {stage === 0 && (
          <>
            <strong className="mono">PACKED DATA CODEWORDS</strong>
            <Bytes values={qr.data} />
          </>
        )}
        {stage === 1 && (
          <>
            <strong className="mono">GENERATOR COEFFICIENTS · HIGHEST DEGREE FIRST</strong>
            <Bytes values={generator(qr.check.length)} />
          </>
        )}
        {stage === 4 && trace && (
          <p>Located codeword positions (zero-based): {trace.positions.join(', ') || 'none'}</p>
        )}
        {stage === 6 && trace?.corrected && (
          <>
            <strong className="mono">CORRECTED BLOCK · HEX</strong>
            <Bytes values={trace.corrected} />
          </>
        )}
        {stage >= 2 && !trace && <p>The decoder stopped before reading the codewords. {result.reason}</p>}
        {stage >= 4 && trace && result.reason && <p>{result.reason}</p>}
        <div className="button-row">
          <button disabled={stage === 0} onClick={() => setStage(stage - 1)}>
            Previous
          </button>
          <button disabled={stage === 6} onClick={() => setStage(stage + 1)}>
            Next
          </button>
        </div>
      </div>
      <details>
        <summary>Correction bound and formulas</summary>
        <p>
          <code>2e + s ≤ r</code> with <em>e</em> unknown symbol errors, <em>s</em> known erasures and{' '}
          <em>r</em> parity symbols. The lab treats all altered codewords as unknown errors, including edits
          made with the Erase brush.
        </p>
        <p>
          Pixels render modules. Each payload module holds a masked bit. Eight bits make one codeword, which
          is one Reed–Solomon symbol. Version 1 places all 26 codewords in one block.
        </p>
        <p>
          QR uses GF(256) with reduction polynomial <code>0x11D</code> and primitive element α = 2. Addition
          is XOR. The generator is <code>∏(x − αⁱ)</code> for <code>i = 0…r−1</code>. The decoder computes{' '}
          <code>Sᵢ = R(αⁱ)</code> and solves <code>Sᵢ = Σ Eⱼ Xⱼⁱ</code> after locating the errors.
        </p>
        <p>
          The original block has {correct(qr.words, qr.check.length).trace.syndromes.filter(Boolean).length}{' '}
          nonzero syndromes. Above the bound, a received block can fall closer to a different valid block.
        </p>
      </details>
    </section>
  )
}
