import { useEffect, useMemo, useRef, useState } from 'react'
import { Matrix } from './Matrix'
import WorkerRunner from './experiment.worker?worker&inline'
import { capacity, encode, type Grid, type Level, levels } from './engine/qr'
import { damage, patterns } from './engine/damage'
import { intensities, testedLevels, wilson, type Settings, type Trial } from './engine/experiment'

const colors = { L: '#525b65', M: '#364dca', Q: '#a34b18', H: '#137550' }
const initial: Settings = {
  message: 'QRX',
  scope: 'All modules',
  level: 'All',
  pattern: 'Random',
  maximum: 60,
  trials: 30,
  seed: 42
}

export function Experiment({
  openTrial
}: {
  openTrial: (message: string, level: Level, grid: Grid) => void
}) {
  const [settings, setSettings] = useState(initial)
  const [rows, setRows] = useState<Trial[]>([])
  const [plan, setPlan] = useState<Settings>()
  const [active, setActive] = useState(false)
  const [selected, setSelected] = useState(0)
  const worker = useRef<Worker | null>(null)
  const [fault, setFault] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  const total = plan ? testedLevels(plan.level).length * intensities(plan.maximum).length * plan.trials : 0
  const groups = useMemo(
    () =>
      plan
        ? testedLevels(plan.level).map((level) => ({
            level,
            points: intensities(plan.maximum).map((amount) => {
              const group = rows.filter((row) => row.amount === amount && row.level === level)
              const wins = group.filter((row) => row.outcome === 'Verified').length
              return {
                amount,
                count: group.length,
                rate: group.length ? wins / group.length : undefined,
                interval: plan.sampleSeeds && group.length ? wilson(wins, group.length) : undefined
              }
            })
          }))
        : [],
    [plan, rows]
  )
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !plan) return
    ctx.clearRect(0, 0, 720, 270)
    ctx.font = '16px monospace'
    ctx.textAlign = 'right'
    const left = 70,
      top = 20,
      width = 625,
      height = 205
    for (const percent of [0, 25, 50, 75, 100]) {
      const y = top + height * (1 - percent / 100)
      ctx.strokeStyle = '#d6dcd7'
      ctx.beginPath()
      ctx.moveTo(left, y)
      ctx.lineTo(left + width, y)
      ctx.stroke()
      ctx.fillStyle = '#46544e'
      ctx.fillText(percent + '%', left - 8, y + 5)
    }
    ctx.textAlign = 'center'
    for (const amount of intensities(plan.maximum))
      ctx.fillText(String(amount), left + (width * amount) / plan.maximum, 251)
    for (const { level, points } of groups) {
      const plotted = points.flatMap(({ amount, rate }) =>
        rate === undefined ? [] : [[left + (width * amount) / plan.maximum, top + height * (1 - rate)]]
      )
      ctx.fillStyle = ctx.strokeStyle = colors[level]
      ctx.lineWidth = 2.5
      ctx.beginPath()
      plotted.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.stroke()
      plotted.forEach(([x, y]) => {
        ctx.beginPath()
        ctx.arc(x, y, 4, 0, Math.PI * 2)
        ctx.fill()
      })
    }
  }, [groups, plan])
  function run() {
    worker.current?.terminate()
    const runner = new WorkerRunner()
    worker.current = runner
    setPlan(settings)
    setRows([])
    setSelected(0)
    setActive(true)
    setFault('')
    runner.onmessage = (event: MessageEvent<{ batch: Trial[]; done?: boolean }>) => {
      if (worker.current !== runner) return
      setRows((previous) => previous.concat(event.data.batch))
      if (event.data.done) {
        runner.terminate()
        worker.current = null
        setActive(false)
      }
    }
    runner.onerror = () => {
      runner.terminate()
      worker.current = null
      setActive(false)
      setFault('The trial worker stopped unexpectedly. You can restart the run.')
    }
    runner.postMessage(settings)
  }
  function exportCsv() {
    const columns = [
      'level',
      'amount',
      'seed',
      'outcome',
      'words',
      'corrections',
      'elapsed',
      'detail'
    ] as const
    const escape = (value: unknown) => '"' + String(value).replaceAll('"', '""') + '"'
    const csv = [
      'start_seed,sample_seeds,max_intensity,trials_per_point,levels,message_utf8_hex,scope,pattern,' +
        columns.join(','),
      ...rows.map((row) =>
        [
          plan?.seed,
          Boolean(plan?.sampleSeeds),
          plan?.maximum,
          plan?.trials,
          plan?.level,
          Array.from(new TextEncoder().encode(plan?.message), (n) => n.toString(16).padStart(2, '0')).join(
            ''
          ),
          plan?.scope,
          plan?.pattern,
          ...columns.map((key) => row[key])
        ]
          .map(escape)
          .join(',')
      )
    ].join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'qrx-trials.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const limit = Math.min(...testedLevels(settings.level).map(capacity))
  const byteCount = new TextEncoder().encode(settings.message).length
  const valid =
    byteCount <= limit &&
    settings.seed >= 0 &&
    settings.seed <= 4294967295 &&
    Number.isInteger(settings.maximum) &&
    settings.maximum >= 1 &&
    settings.maximum <= (settings.scope === 'Payload only' ? 208 : 441) &&
    Number.isInteger(settings.trials) &&
    settings.trials >= 1 &&
    settings.trials <= 200 &&
    Number.isSafeInteger(settings.seed)
  const trial = rows[selected]
  const inspected = useMemo(() => {
    if (!plan || !trial) return
    const q = encode(plan.message, trial.level)
    return damage(
      q.grid,
      plan.pattern,
      trial.amount,
      trial.seed,
      'Flip',
      plan.scope === 'Payload only' ? new Set(q.positions.map(([x, y]) => y * 21 + x)) : undefined
    )
  }, [plan, trial])
  const percentage = (outcome: Trial['outcome']) =>
    ((100 * rows.filter((row) => row.outcome === outcome).length) / rows.length).toFixed(1) + '%'
  const average = (key: 'words' | 'corrections') =>
    (rows.reduce((sum, row) => sum + row[key], 0) / rows.length).toFixed(2)
  return (
    <section className="essay" id="experiments">
      <span className="eyebrow">
        <i /> BREAKING POINT
      </span>
      <h2>Where does recovery fail?</h2>
      <p>
        Run seeded damage trials on your message. The same number of changed modules can hit different numbers
        of codewords, or damage the format information that the decoder needs first.
      </p>
      <div className="experiment-settings">
        <label>
          Experiment message
          <input
            value={settings.message}
            onChange={(e) => setSettings({ ...settings, message: e.target.value })}
          />
          <small>
            {byteCount}/{limit} UTF-8 bytes
          </small>
        </label>
        <label>
          Damage scope
          <select
            value={settings.scope}
            onChange={(e) => setSettings({ ...settings, scope: e.target.value as Settings['scope'] })}
          >
            <option>All modules</option>
            <option>Payload only</option>
          </select>
        </label>
        <label>
          Level
          <select
            value={settings.level}
            onChange={(e) => setSettings({ ...settings, level: e.target.value as Settings['level'] })}
          >
            {['All', ...levels].map((level) => (
              <option key={level}>{level}</option>
            ))}
          </select>
        </label>
        <label>
          Pattern
          <select
            value={settings.pattern}
            onChange={(e) => setSettings({ ...settings, pattern: e.target.value as Settings['pattern'] })}
          >
            {patterns.map((pattern) => (
              <option key={pattern}>{pattern}</option>
            ))}
          </select>
        </label>
        {(
          [
            ['maximum', 'Max flipped modules', 1, 441],
            ['trials', 'Trials per point', 1, 200],
            ['seed', 'Starting seed', 0, 4294967295]
          ] as const
        ).map(([key, label, min, max]) => (
          <label key={key}>
            {label}
            <input
              type="number"
              min={min}
              max={max}
              value={Number.isFinite(settings[key]) ? settings[key] : ''}
              onChange={(e) => setSettings({ ...settings, [key]: e.target.valueAsNumber })}
            />
          </label>
        ))}
      </div>
      <label className="inline-choice">
        <input
          type="checkbox"
          checked={Boolean(settings.sampleSeeds)}
          onChange={(e) => setSettings({ ...settings, sampleSeeds: e.target.checked })}
        />{' '}
        Sample pseudorandom seeds and show 95% Monte Carlo intervals
      </label>
      <div className="button-row experiment-actions">
        <button className="primary" disabled={active || !valid} onClick={run}>
          Run experiment
        </button>
        <button
          disabled={!active}
          onClick={() => {
            worker.current?.terminate()
            worker.current = null
            setActive(false)
          }}
        >
          Cancel
        </button>
        <button disabled={!rows.length} onClick={exportCsv}>
          Export CSV
        </button>
      </div>
      {!valid && (
        <p role="alert">
          Use a message within the byte limit, a whole seed from 0 to 4294967295, 1–200 trials, and an
          intensity from 1 to {settings.scope === 'Payload only' ? 208 : 441}.
        </p>
      )}
      {fault && <p role="alert">{fault}</p>}
      {plan && (
        <div className="experiment-results">
          <p role="status">
            {rows.length} / {total} trials{' '}
            {active ? 'running' : rows.length === total ? 'complete' : 'completed before cancellation'} ·{' '}
            {plan.pattern}
          </p>
          {rows.length > 0 && (
            <>
              <dl className="metrics experiment-metrics">
                {[
                  ['Verified', percentage('Verified')],
                  ['Failed', percentage('Failed')],
                  ['Incorrect', percentage('Incorrect')],
                  ['Mean changed words', average('words')],
                  ['Mean corrections', average('corrections')],
                  ['Measured trial time', rows.reduce((sum, row) => sum + row.elapsed, 0).toFixed(1) + ' ms']
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <h3>Verified recovery vs. flipped modules</h3>
              <canvas
                ref={canvas}
                width="720"
                height="270"
                aria-label="Recovery by intensity. Data is provided in the heatmap table below."
              />
              <div className="legend">
                {groups.map(({ level }) => (
                  <span key={level} style={{ color: colors[level] }}>
                    ■ {level}
                  </span>
                ))}
              </div>
              <p>
                {plan.sampleSeeds
                  ? 'Intervals are approximate 95% Wilson intervals for individual cells, under an independent seed-draw model. Levels and intensities reuse the draws for paired comparisons.'
                  : 'Rates describe the selected consecutive seeds. Levels and intensities reuse those seeds for paired comparisons.'}
              </p>
              <div className="table-scroll">
                <table>
                  <caption>Verified recovery heatmap by flipped modules</caption>
                  <thead>
                    <tr>
                      <th>Level</th>
                      {intensities(plan.maximum).map((amount) => (
                        <th key={amount}>{amount}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map(({ level, points }) => (
                      <tr key={level}>
                        <th>{level}</th>
                        {points.map(({ amount, count, rate, interval }) => (
                          <td
                            key={amount}
                            style={{
                              background:
                                rate === undefined
                                  ? undefined
                                  : 'rgb(30 126 84 / ' + (0.08 + rate * 0.38) + ')'
                            }}
                            title={count + ' trials'}
                          >
                            {rate === undefined ? '—' : Math.round(rate * 100) + '%'}
                            <small className="cell-detail">
                              n={count}
                              {interval && ' · ' + interval.map((v) => Math.round(v * 100) + '%').join('–')}
                            </small>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <label className="trial-picker">
                Inspect trial number
                <input
                  type="number"
                  min="1"
                  max={rows.length}
                  value={selected + 1}
                  onChange={(e) =>
                    setSelected(
                      Math.max(0, Math.min(rows.length - 1, Math.trunc(e.target.valueAsNumber || 1) - 1))
                    )
                  }
                />
              </label>
              {inspected && plan && trial && (
                <div className="trial-image">
                  <Matrix grid={inspected} label="Selected trial matrix" />
                  <button onClick={() => openTrial(plan.message, trial.level, inspected)}>
                    Open trial in lab
                  </button>
                </div>
              )}
              {trial && (
                <p className="inspection">
                  {trial.outcome} · level {trial.level} · seed {trial.seed} · {trial.amount} flipped modules ·{' '}
                  {trial.words} changed codewords · {trial.corrections} corrections ·{' '}
                  {trial.elapsed.toFixed(3)} ms · {trial.detail}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  )
}
