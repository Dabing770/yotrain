import { useEffect, useState } from 'react'
import Icon from '../../components/Icon'
import { fi } from '../format'
import { mean } from '../physics/noise'
import { Stage, Sym, ticksFor } from '../player/Svg'

export type Row = { name: string; list: number[]; /** second series */ other?: boolean }

/** Results of the same measurement on a number line, a row for each series; equal ones stand on each other. */
export function Results({ rows, min, max, sym, unit, digits, right, means, label }: {
  rows: Row[]
  min: number
  max: number
  sym: string
  unit: string
  /** of the instrument: results closer than that are the same */
  digits: number
  /** the true value, when it is known */
  right?: number
  /** marks the mean of each row */
  means?: boolean
  label: string
}) {
  const ROW = 58
  return (
    <Stage height={44 + rows.length * ROW} label={`${label} ${rows.map((r) => `${r.name}: ${r.list.length ? r.list.map((x) => fi(x, digits)).join('; ') : 'ei vielä tuloksia'}.`).join(' ')}`}>
      {(w, h) => {
        const [x0, x1, y0] = [18, w - 18, h - 34]
        const X = (v: number) => x0 + ((v - min) / (max - min)) * (x1 - x0)
        const ticks = ticksFor(min, max, Math.max(3, Math.floor((x1 - x0) / 70)))
        const dec = Math.max(...ticks.map((v) => (String(v).split('.')[1] ?? '').length))
        return (
          <g className="sim-plot">
            {ticks.map((v) => (
              <g key={v}>
                <path className="grid" d={`M${X(v)} 12V${y0}`} />
                <text className="tick" x={X(v)} y={y0 + 16} textAnchor="middle">
                  {fi(v, dec)}
                </text>
              </g>
            ))}
            {right !== undefined && (
              <>
                <path className="line goal" d={`M${X(right)} 10V${y0}`} />
                <text className="sim-small" x={X(right)} y={y0 + 31} textAnchor="middle">
                  oikea arvo
                </text>
              </>
            )}
            <path className="axis" d={`M${x0 - 8} ${y0}H${x1 + 8}`} />
            <Sym x={x1 + 8} y={y0 + 31} s={sym} size={15} anchor="end">
              ({unit})
            </Sym>
            {rows.map((r, k) => {
              const base = y0 - (rows.length - 1 - k) * ROW
              // a dot that would cover another one stands on it
              const levels: number[][] = []
              const m = r.list.length ? mean(r.list) : NaN
              return (
                <g key={r.name}>
                  {k < rows.length - 1 && <path className="grid" d={`M${x0 - 8} ${base}H${x1 + 8}`} />}
                  <text className="sim-small strong" x={x0 - 6} y={base - ROW + 20}>
                    {r.name}
                  </text>
                  {means && !Number.isNaN(m) && <path className="line mark" d={`M${X(m)} ${base}v${-ROW + 26}`} />}
                  {r.list.map((v, i) => {
                    let up = levels.findIndex((l) => l.every((x) => Math.abs(x - X(v)) > 9))
                    if (up < 0) up = levels.push([]) - 1
                    levels[up].push(X(v))
                    return <circle key={i} className={`dot${r.other ? ' other' : ''}`} cx={X(v)} cy={base - 8 - up * 9} r={5.5} />
                  })}
                </g>
              )
            })}
          </g>
        )
      }}
    </Stage>
  )
}

export type Column = { sym: string; unit: string; digits: number }

/** What was measured, as a table that can be taken to a spreadsheet. */
export function Table({ cols, rows, name, onClear }: { cols: Column[]; rows: number[][]; /** what the table shows */ name: string; onClear?: () => void }) {
  const [said, setSaid] = useState('')
  useEffect(() => {
    if (!said) return
    const id = window.setTimeout(() => setSaid(''), 2500)
    return () => window.clearTimeout(id)
  }, [said])
  const copy = async () => {
    const lines = [cols.map((c) => `${c.sym}${c.unit ? ` (${c.unit})` : ''}`), ...rows.map((r) => r.map((x, i) => fi(x, cols[i].digits).replace(/\u202f/g, '').replace('−', '-')))]
    try {
      await navigator.clipboard.writeText(lines.map((x) => x.join('\t')).join('\n'))
      setSaid('Kopioitu')
    } catch {
      setSaid('Selain ei anna kopioida')
    }
  }
  if (!rows.length) return <p className="muted small">Taulukko on vielä tyhjä.</p>
  return (
    <div className="sim-data">
      <div className="sim-data-box">
        <table className="sim-table" aria-label={name}>
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c.sym} scope="col">
                  <i>{c.sym}</i>
                  {c.unit && ` (${c.unit})`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((x, k) => (
                  <td key={k}>{fi(x, cols[k].digits)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sim-row">
        <button type="button" className="btn ghost small" onClick={copy} title="Liitä taulukko esimerkiksi LibreOffice Calciin">
          <Icon name="copy" /> Kopioi taulukko
        </button>
        {onClear && (
          <button type="button" className="btn ghost small" onClick={onClear}>
            Tyhjennä
          </button>
        )}
        <span className="muted small" role="status">
          {said}
        </span>
      </div>
    </div>
  )
}

/** A weight that swings on a string, seen from the front. `px`: pixels for a metre. */
export function Swing({ x, y, l, deg, m, px, amp }: { x: number; y: number; l: number; /** now */ deg: number; /** kg */ m: number; px: number; /** how far it goes */ amp?: number }) {
  const a = (deg * Math.PI) / 180
  const r = 6 + 9 * Math.cbrt(m)
  const [bx, by] = [x + Math.sin(a) * l * px, y + Math.cos(a) * l * px]
  const far = ((amp ?? 0) * Math.PI) / 180
  const R = l * px
  return (
    <g className="sim-swing">
      <path className="bar" d={`M${x - 34} ${y}h68`} />
      {amp ? <path className="arc" d={`M${x - Math.sin(far) * R} ${y + Math.cos(far) * R}A${R} ${R} 0 0 0 ${x + Math.sin(far) * R} ${y + Math.cos(far) * R}`} /> : null}
      <path className="rest" d={`M${x} ${y}V${y + R + r + 6}`} />
      <path className="string" d={`M${x} ${y}L${bx.toFixed(1)} ${by.toFixed(1)}`} />
      <circle className="nail" cx={x} cy={y} r={3.5} />
      <circle className="bob" cx={bx.toFixed(1)} cy={by.toFixed(1)} r={r.toFixed(1)} />
    </g>
  )
}
