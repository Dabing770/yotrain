import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useT } from '../i18n'
import { dayStart } from '../lib/activity'
import { fmtDay, fmtShortDay, pct } from '../lib/format'
import type { SubjectProgress } from '../lib/progress'
import { SUBJECT_NAME } from '../subjects'
import { Segmented } from './ui'

/** Every range is drawn with the same number of points, so one line can turn into the next. */
const N = 84
const DAYS = { '4w': 28, '12w': 84 }
type Range = '4w' | '12w' | 'all'
/** Always four steps: the grid stays put and only its figures change. */
const TOPS = [0.04, 0.08, 0.2, 0.4, 0.6, 0.8, 1]
const TICKS = [0, 1, 2, 3, 4]
/** Plot height in px, the same as in the styles; keeps the two end labels apart. */
const HEIGHT = 200

/**
 * Follows `target` with a critically damped spring. A change on the way starts from where the line
 * is, at the speed it has.
 */
function useGlide(target: number[]) {
  const [shown, setShown] = useState(() => target.map(() => 0))
  const state = useRef({ x: shown, v: target.map(() => 0) })
  const key = target.join()
  useEffect(() => {
    const s = state.current
    const finish = () => {
      state.current = { x: target, v: target.map(() => 0) }
      setShown(target)
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
    const w = (2 * Math.PI) / 0.45
    let before = performance.now()
    let id = requestAnimationFrame(function step(at) {
      const dt = Math.min(Math.max(at - before, 0) / 1000, 0.05)
      before = at
      const e = Math.exp(-w * dt)
      let moving = false
      s.x = s.x.map((x, i) => {
        const d = x - target[i]
        const c = s.v[i] + w * d
        s.v[i] = (s.v[i] - w * c * dt) * e
        const next = (d + c * dt) * e
        if (Math.abs(next) > 0.0005 || Math.abs(s.v[i]) > 0.005) moving = true
        return target[i] + next
      })
      if (!moving) return finish()
      setShown(s.x)
      id = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return shown
}

/** Heights for the labels of `ys`: at least `gap` apart, each group that has to spread stays centred, none below 0. */
function spread(ys: number[], gap: number) {
  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b])
  const groups: { sum: number; n: number }[] = []
  const mid = (g: { sum: number; n: number }) => Math.max(g.sum / g.n, 0)
  order.forEach((i, rank) => {
    groups.push({ sum: ys[i] - rank * gap, n: 1 })
    while (groups.length > 1 && mid(groups[groups.length - 2]) > mid(groups[groups.length - 1])) {
      const g = groups.pop()!
      groups[groups.length - 1].sum += g.sum
      groups[groups.length - 1].n += g.n
    }
  })
  const out = [...ys]
  groups.flatMap((g) => Array<number>(g.n).fill(mid(g))).forEach((base, rank) => (out[order[rank]] = base + rank * gap))
  return out
}

/** Share of the questions done, day by day: the past exams of each subject, and the basic exercises. */
export default function ProgressChart({ subjects, now }: { subjects: SubjectProgress[]; now: number }) {
  const { t, lang } = useT()
  const [range, setRange] = useState<Range>('12w')
  const [hover, setHover] = useState<number | null>(null)
  const series = useMemo(
    () =>
      subjects.flatMap((p) => [
        { key: p.subject as string, name: SUBJECT_NAME[p.subject][lang], firstAt: p.exams.firstAt, total: p.exams.share.total },
        ...(p.practice ? [{ key: 'harj', name: t('groupHarj'), firstAt: p.practice.firstAt, total: p.practice.share.total }] : []),
      ]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subjects, lang],
  )
  const today = dayStart(now)
  const start = Math.min(...series.flatMap((p) => p.firstAt.slice(0, 1)))
  const age = Number.isFinite(start) ? Math.round((today - dayStart(start)) / 86400000) + 1 : 0
  const days = range === 'all' ? Math.max(age, N) : DAYS[range]

  const { lines, at, stride } = useMemo(() => {
    const stride = days < N ? N / days : 1
    // a point stands for the end of its day
    const day = (i: number) => dayStart(today, Math.round((i / N) * days) - days)
    const at = Array.from({ length: N + 1 }, (_, i) => day(i))
    const lines = series.map((p) => {
      const count = (i: number) => {
        const end = dayStart(day(i), 1)
        const n = p.firstAt.findIndex((x) => x >= end)
        return n < 0 ? p.firstAt.length : n
      }
      return at.map((_, i) => {
        const a = Math.floor(i / stride) * stride
        const n = count(a)
        return a === i ? n : n + ((count(a + stride) - n) * (i - a)) / stride
      })
    })
    return { lines, at, stride }
  }, [series, today, days])

  const ratio = (s: number, i: number) => lines[s][i] / series[s].total
  const most = Math.max(...series.map((_, s) => ratio(s, N)))
  const top = TOPS.find((x) => most <= x) ?? 1
  const flat = useGlide(series.flatMap((_, s) => lines[s].map((_, i) => ratio(s, i) / top)))
  const y = (s: number, i: number) => flat[s * (N + 1) + i]

  // the figures at the ends must not cover each other
  const ends = spread(series.map((_, s) => y(s, N)), 20 / HEIGHT)

  // the range may have become shorter than what was hovered
  useLayoutEffect(() => setHover(null), [range])

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.round((((e.clientX - r.left) / r.width) * N) / stride) * stride
    setHover(Math.min(Math.max(i, 0), N))
  }
  const onKey = (e: KeyboardEvent) => {
    const i = hover ?? N
    const to = { ArrowLeft: i - stride, ArrowDown: i - stride, ArrowRight: i + stride, ArrowUp: i + stride, Home: 0, End: N }[e.key]
    if (to === undefined) return
    e.preventDefault()
    setHover(Math.min(Math.max(to, 0), N))
  }
  const words = (i: number) =>
    `${fmtDay(at[i], lang)}: ${series.map((p, s) => `${p.name} ${pct(ratio(s, i))} (${lines[s][i]}/${p.total})`).join(', ')}`

  const ranges: Range[] = age > N ? ['4w', '12w', 'all'] : ['4w', '12w']
  const label = { '4w': t('range4w'), '12w': t('range12w'), all: t('rangeAll') }
  const rows = Array.from({ length: 13 }, (_, i) => N - i * (N / 12)).filter((i) => i % stride === 0)

  return (
    <section className="card progress-chart">
      <div className="study-bar">
        <h2>{t('progChart')}</h2>
        {age > 0 && <Segmented value={range} onChange={setRange} options={ranges.map((r) => ({ value: r, label: label[r] }))} />}
      </div>
      {age === 0 ? (
        <p className="muted">{t('progChartEmpty')}</p>
      ) : (
        <>
          <div className="chart-legend small">
            {series.map((p) => (
              <span key={p.key}>
                <i className={`line-key ${p.key}`} />
                {p.name}
              </span>
            ))}
          </div>
          <div className="line-chart">
            <div className="bars-axis" aria-hidden>
              {TICKS.map((k) => (
                <span key={k} style={{ bottom: `${k * 25}%` }}>
                  {pct((top * k) / 4)}
                </span>
              ))}
            </div>
            <div
              className="line-plot"
              tabIndex={0}
              role="slider"
              aria-label={t('progChart')}
              aria-valuemin={0}
              aria-valuemax={N}
              aria-valuenow={hover ?? N}
              aria-valuetext={words(hover ?? N)}
              onPointerDown={follow}
              onPointerMove={follow}
              onPointerLeave={() => setHover(null)}
              onPointerCancel={() => setHover(null)}
              onKeyDown={onKey}
              onBlur={() => setHover(null)}
            >
              {TICKS.map((k) => (
                <i key={k} className="bars-grid" style={{ bottom: `${k * 25}%` }} />
              ))}
              {hover !== null && <i className="line-cross" style={{ left: `${(hover / N) * 100}%` }} />}
              <svg viewBox={`0 0 ${N} 1`} preserveAspectRatio="none" aria-hidden>
                {series.map((p, s) => (
                  <polyline key={p.key} className={p.key} points={at.map((_, i) => `${i},${1 - y(s, i)}`).join(' ')} />
                ))}
              </svg>
              {series.map((p, s) => (
                <i key={p.key} className={`line-dot ${p.key}`} style={{ left: `${((hover ?? N) / N) * 100}%`, bottom: `${y(s, hover ?? N) * 100}%` }} />
              ))}
              {series.map((p, s) => (
                <b key={p.key} className="line-end small" style={{ bottom: `${ends[s] * 100}%` }} aria-hidden>
                  {pct(ratio(s, N))}
                </b>
              ))}
              {hover !== null && (
                <div
                  className={`chart-tip${hover / N > 0.7 ? ' left' : hover / N < 0.3 ? ' right' : ''}`}
                  style={{ left: `${(hover / N) * 100}%` }}
                >
                  <span className="muted">{fmtDay(at[hover], lang)}</span>
                  <span className="by-subject">
                    {series.map((p, s) => (
                      <span key={p.key}>
                        <i className={`line-key ${p.key}`} />
                        <span className="muted">{p.name}</span>
                        <b>
                          {pct(ratio(s, hover))} · {lines[s][hover]}/{p.total}
                        </b>
                      </span>
                    ))}
                  </span>
                </div>
              )}
              <div className="line-x" aria-hidden>
                <span>{days > 300 ? fmtDay(at[0], lang) : fmtShortDay(at[0], lang)}</span>
                <span>{fmtShortDay(at[N / 2], lang)}</span>
                <span>{t('studyToday')}</span>
              </div>
            </div>
          </div>
          <details className="chart-table small">
            <summary>{t('studyTable')}</summary>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('studyPeriod')}</th>
                    {series.map((p) => (
                      <th key={p.key} className="num">
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((i) => (
                    <tr key={i}>
                      <td>{fmtDay(at[i], lang)}</td>
                      {series.map((p, s) => (
                        <td key={p.key} className="num">
                          {pct(ratio(s, i))} · {lines[s][i]}/{p.total}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  )
}
