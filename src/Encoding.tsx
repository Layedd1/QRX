import { useState } from 'react'
import { Matrix } from './Matrix'
import { formatBits, type DecodeResult } from './engine/qr'
import { maskFlips } from './engine/matrixLayout'
import { hex, type SymbolGrid } from './engine/exhibit'
import qrSource from './engine/qr.ts?raw'
import matrixSource from './engine/matrixLayout.ts?raw'
import fieldSource from './engine/gf.ts?raw'
import rsSource from './engine/rs.ts?raw'

export const audiences = ['Beginner', 'Programmer', 'Mathematician'] as const
export type Audience = (typeof audiences)[number]
const stages = [
  ['Text', 'Choose a short message. The same message powers this matrix and the damage lab.'],
  ['UTF-8 bytes', 'A character can occupy several bytes. Each byte is a number from 0 to 255.'],
  ['Binary', 'Eight binary digits describe each UTF-8 byte.'],
  ['Mode and length', 'The first four bits announce byte mode. The next eight count the message bytes.'],
  [
    'Termination and padding',
    'The terminator ends the message. Alternating pad bytes fill the remaining data space.'
  ],
  ['Parity', 'Division by the generator polynomial produces extra bytes that protect the whole block.'],
  [
    'Placement',
    'Read the highlighted byte from most to least significant bit. Data starts at the bottom right and zigzags around reserved patterns.'
  ],
  ['Mask', 'The chosen mask reverses certain squares. The decoder applies the same rule to undo it.'],
  ['Format information', 'Two copies of a protected label tell the decoder the level and mask.'],
  [
    'Final matrix',
    'The finished symbol carries the message, the checks, and the structural patterns a scanner needs.'
  ]
]
export function Encoding({
  qr,
  message,
  audience,
  edit
}: {
  qr: SymbolGrid
  message: string
  audience: Audience
  edit: () => void
}) {
  const [stage, setStage] = useState(0),
    [word, setWord] = useState(0)
  const format = formatBits(qr.level, qr.mask).toString(2).padStart(15, '0')
  const values = [
    JSON.stringify(message),
    qr.bytes.map(hex).join(' ') || 'Empty byte array',
    qr.payloadBits.match(/.{8}/g)?.join(' ') || 'Zero message bits',
    qr.modeBits + ' | ' + qr.countBits,
    qr.terminator + ' | ' + (qr.padding.map(hex).join(' ') || 'No pad bytes needed'),
    qr.check.map(hex).join(' '),
    'Word ' + word + ' = ' + qr.words[word].toString(2).padStart(8, '0'),
    'Mask ' + qr.mask + ' · candidate penalties ' + qr.scores.join(' / '),
    format,
    '21 × 21 · level ' + qr.level + ' · mask ' + qr.mask
  ]
  const colors: Record<number, string> = {}
  const grid = qr.grid.map((row) => [...row])
  for (let bit = 0; bit < qr.positions.length; bit++) {
    const [x, y] = qr.positions[bit]
    const byte = Math.floor(bit / 8)
    const header = bit < 12
    const messageBit = !header && bit < 12 + 8 * qr.bytes.length
    if (stage === 6) grid[y][x] = Boolean(qr.words[byte] & (1 << (7 - (bit % 8))))
    let highlight = false
    if (stage === 1 || stage === 2) highlight = messageBit
    if (stage === 3) highlight = header
    if (stage === 4) highlight = bit >= 12 + qr.bytes.length * 8 && byte < qr.data.length
    if (stage === 5) highlight = byte >= qr.data.length
    if (stage === 6) highlight = byte === word
    if (stage === 7) highlight = maskFlips(qr.mask, x, y)
    if (highlight) colors[y * 21 + x] = grid[y][x] ? '#21429c' : '#ccdaff'
  }
  if (stage === 8)
    qr.metadata.forEach((row, y) =>
      row.forEach((m, x) => {
        if (m.role === 'format') colors[y * 21 + x] = grid[y][x] ? '#21429c' : '#ccdaff'
      })
    )
  return (
    <section className="essay" id="encode">
      <span className="eyebrow">FROM TEXT TO QR</span>
      <h2>Follow the message.</h2>
      <div className="lesson">
        <div className="lesson-figure">
          <Matrix label="Encoding stage matrix" grid={grid} colors={colors} />
        </div>
        <div>
          <span className="mono">{stage + 1} / 10</span>
          <h3>{stages[stage][0]}</h3>
          <p>{stages[stage][1]}</p>
          <div className="trace-values">{values[stage]}</div>
          {stage === 0 && <button onClick={edit}>Edit lab message</button>}
          {stage === 6 && (
            <label>
              Placement word {word}
              <input
                type="range"
                min={0}
                max={qr.words.length - 1}
                value={word}
                onChange={(e) => setWord(+e.target.value)}
              />
            </label>
          )}
          {audience === 'Programmer' && (
            <p>
              Inspect the returned arrays below. For this input <code>bytes.length = {qr.bytes.length}</code>{' '}
              and <code>words.length = {qr.words.length}</code>.
            </p>
          )}
          {audience === 'Mathematician' && (
            <p>
              The generator has degree {qr.check.length}. The data polynomial is shifted by that degree before
              division in GF(256). Format information has a separate binary BCH remainder.
            </p>
          )}
          <details>
            <summary>Bit offsets and codeword arrays</summary>
            <p>
              Bits 0–3 hold mode, bits 4–11 hold byte count. The payload starts at bit 12. At placement the
              matrix shows unmasked bits. All other views use the selected mask.
            </p>
            <code>
              {qr.data.map(hex).join(' ')} | {qr.check.map(hex).join(' ')}
            </code>
          </details>
          <div className="button-row">
            <button disabled={stage === 0} onClick={() => setStage(stage - 1)}>
              Previous encoding step
            </button>
            <button disabled={stage === 9} onClick={() => setStage(stage + 1)}>
              Next encoding step
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

const topics = [
  ['Message encoding', qrSource, 'packMessage'],
  ['XOR', fieldSource, 'add'],
  ['Field multiplication', fieldSource, 'mul'],
  ['Parity generation', rsSource, 'parity'],
  ['Module placement', matrixSource, 'layout'],
  ['Syndromes', rsSource, 'syndromes'],
  ['Error location', rsSource, 'findLocator'],
  ['Error correction', rsSource, 'correct']
] as const
/** Source comes from the same TypeScript files as the bundle. Show a bounded, verbatim excerpt. */
function excerpt(source: string, name: string) {
  const lines = source.split('\n')
  const start = lines.findIndex((line) => line.startsWith('export function ' + name + '('))
  let end = start + 1
  while (end < lines.length && lines[end] !== '}') end++
  if (name === 'correct') {
    const repair = lines.findIndex((line) => line.includes('const correctedByte'))
    return lines.slice(repair - 2, repair + 5).join('\n')
  }
  if (name === 'layout') {
    const zigzag = lines.findIndex((line) => line.includes('let up = true'))
    return lines.slice(zigzag, zigzag + 18).join('\n')
  }
  return lines.slice(start, Math.min(start + 22, end + 1)).join('\n')
}
export function CodeExplorer({ qr, result }: { qr: SymbolGrid; result: DecodeResult }) {
  const [topic, setTopic] = useState(0)
  const [title, source, name] = topics[topic]
  const product = qr.products[0],
    trace = result.trace,
    repair = trace?.repairs[0]
  const outputs = [
    qr.modeBits + ' | ' + qr.countBits + ' | ' + qr.payloadBits + ' | ' + qr.terminator,
    product.before + ' XOR ' + product.product + ' = ' + product.after,
    product.leading + ' × ' + product.coefficient + ' = ' + product.product + ' in GF(256)',
    qr.check.map(hex).join(' '),
    qr.positions
      .slice(0, 8)
      .map(([x, y]) => '(' + x + ', ' + y + ')')
      .join(' '),
    trace?.syndromes.map(hex).join(' '),
    trace
      ? 'Locator ' +
        trace.locator.map(hex).join(' ') +
        ' · roots at ' +
        (trace.positions.join(', ') || 'none')
      : undefined,
    repair
      ? 'word ' +
        repair.position +
        ' · ' +
        hex(repair.received) +
        ' XOR ' +
        hex(repair.magnitude) +
        ' = ' +
        hex(repair.corrected)
      : undefined
  ]
  return (
    <details className="code-explorer" id="code">
      <summary>Inside the Code</summary>
      <label>
        Operation
        <select value={topic} onChange={(e) => setTopic(+e.target.value)}>
          {topics.map(([t], i) => (
            <option key={t} value={i}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <h3>{title}</h3>
      <pre tabIndex={0}>
        <code>{excerpt(source, name)}</code>
      </pre>
      <p className="trace-values">
        {outputs[topic] ??
          result.reason ??
          'No repair event. Break a codeword in the lab to see this operation.'}
      </p>
      <p>
        {topic === 7
          ? 'The decoder combines the received byte with the calculated error magnitude using XOR.'
          : topic === 1 || topic === 2
            ? 'Operands come from the first non-leading generator term during parity division.'
            : 'Values come from the current encoder or decoder trace.'}
      </p>
    </details>
  )
}
