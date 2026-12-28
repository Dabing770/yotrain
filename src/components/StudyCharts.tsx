import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Index } from '../data'
import { useT } from '../i18n'
import type { Db } from '../store'
import { RANGES, buckets, calendarDays, dayLevels, dayStart, scoreTrend, sessions, studySummaries, weekStart, STUDIED, type Bucket, type Range, type TrendPoint } from '../lib/activity'
import { fmtDate, fmtDay, fmtDuration, fmtShortDay, fmtWeekday, pct } from '../lib/format'
import { BOOK_SUBJECTS, SUBJECTS, SUBJECT_NAME, groupDb, otherDb, subjectDb, type Subject } from '../subjects'
import { Segmented } from './ui'

/** Upper end of the axis and its step, in minutes: round numbers, 2–4 steps. */
function axis(maxMin: number) {
  const steps = [10, 15, 30, 60, 120, 180, 240, 360, 600, 1200]
  const step = steps.find((s) => maxMin / s <= 4) ?? Math.ceil(maxMin / 4 / 60) * 60
  const n = Math.max(2, Math.ceil(maxMin / step))
  return { top: step * n, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) }
}

const edge = (f: number) => (f > 0.75 ? ' left' : f < 0.25 ? ' right' : '')

/** Maths, physics as a whole, the basic physics exercises (a part of physics), the textbooks, and other subjects (time away). */
type Row = Subject | 'harj' | 'other'
const ROWS: Row[] = ['ma', 'fy', 'harj']
/** The rows: the textbooks and other subjects only once there is time on them. */
const rowsOf = (db: Db): Row[] => [
  ...ROWS,
  ...BOOK_SUBJECTS.filter((s) => sessions(subjectDb(db, s)).length),
  ...(Object.values(db.study ?? {}).some((g) => g.subject === 'other') ? (['other'] as const) : []),
]

function useRowName() {
  const { t, lang } = useT()
  return (r: Row) => (r === 'ma' || r === 'bop' || r === 'calc' ? SUBJECT_NAME[r][lang] : r === 'fy' ? t('fyAll') : r === 'harj' ? t('groupHarj') : t('otherSubjects'))
}

/** One value per row, each with its colour; the exercises sit indented under physics. */
function BySubject({ value, rows = ROWS }: { value: (r: Row) => string; rows?: Row[] }) {
  const name = useRowName()
  return (
    <span className="by-subject small">
      {rows.map((r) => (
        <span key={r} className={r === 'harj' ? 'part' : undefined}>
          <i className={`sub-dot ${r === 'fy' ? 'fy-all' : r}`} />
          <span className="muted">{name(r)}</span>
          <b>{value(r)}</b>
        </span>
      ))}
    </span>
  )
}

const rowSec = (b: Bucket, r: Row) => (r === 'harj' ? b.harj : b.by[r])

/** Today / this week / streak / average, then bars for the chosen period, split by subject. */
export function StudyTime({ db, now }: { db: Db; now: number }) {
  const { t, lang } = useT()
  const name = useRowName()
  const [range, setRange] = useState<Range>('7d')
  const [hover, setHover] = useState<number | null>(null)
  // recompute once a minute at most, not on every clock tick
  const minute = Math.floor(now / 60000) * 60000
  const sums = useMemo(() => studySummaries(db, minute), [db, minute])
  const sum = sums.all
  const data = useMemo(() => buckets(db, range, minute), [db, range, minute])
  const rows = useMemo(() => rowsOf(db), [db])

  const dur = (sec: number) => fmtDuration(sec, lang)
  const { top, ticks } = axis(Math.max(...data.map((b) => b.sec / 60), 0))
  const tickLabel = (m: number) => (top >= 120 ? `${+(m / 60).toFixed(1)} h` : `${m}`)
  const maxI = data.reduce((best, b, i) => (b.sec > data[best].sec ? i : best), 0)
  const last = data.length - 1
  const period = (b: Bucket) => (range === '12w' ? t('studyWeekOf', { d: fmtShortDay(b.start, lang) }) : `${fmtShortDay(b.start, lang)} ${fmtWeekday(b.start, lang)}`)
  const xLabel = (b: Bucket, i: number) => {
    if (range === '7d') return i === last ? t('studyToday') : fmtWeekday(b.start, lang)
    const every = range === '30d' ? 7 : 3
    return (last - i) % every === 0 ? fmtShortDay(b.start, lang) : ''
  }
  const diff = sum.weekSec - sum.lastWeekSec
  const hb = hover !== null ? data[hover] : undefined

  return (
    <div className="study">
      <div className="study-tiles">
        <div>
          <span className="stat-label">{t('studyToday')}</span>
          <strong>{dur(sum.todaySec)}</strong>
          <BySubject rows={rows} value={(s) => dur(sums[s].todaySec)} />
        </div>
        <div>
          <span className="stat-label">{t('studyWeek')}</span>
          <strong>{dur(sum.weekSec)}</strong>
          <BySubject rows={rows} value={(s) => dur(sums[s].weekSec)} />
          <span className="muted small">
            {Math.abs(diff) < 60 ? t('studySame') : diff > 0 ? t('studyMore', { d: dur(diff) }) : t('studyLess', { d: dur(-diff) })}
          </span>
        </div>
        <div>
          <span className="stat-label">{t('studyStreak')}</span>
          <strong>{t('studyDays', { n: sum.streak })}</strong>
          <BySubject rows={rows} value={(s) => t('studyDays', { n: sums[s].streak })} />
        </div>
        <div>
          <span className="stat-label">{t('studyAvg')}</span>
          <strong>{dur(sum.avgSec)}</strong>
          <BySubject rows={rows} value={(s) => dur(sums[s].avgSec)} />
        </div>
      </div>

      <div className="study-bar">
        <Segmented
          value={range}
          onChange={(r) => {
            setRange(r)
            setHover(null)
          }}
          options={RANGES.map((r) => ({ value: r, label: t(`range${r}` as 'range7d') }))}
        />
        <div className="chart-legend small">
          <span>
            <i className="sub-dot ma" />
            {SUBJECT_NAME.ma[lang]}
          </span>
          <span>
            <i className="sub-dot fy" />
            {t('fyExams')}
          </span>
          <span>
            <i className="sub-dot harj" />
            {t('groupHarj')}
          </span>
          {BOOK_SUBJECTS.filter((s) => rows.includes(s)).map((s) => (
            <span key={s}>
              <i className={`sub-dot ${s}`} />
              {SUBJECT_NAME[s][lang]}
            </span>
          ))}
          {rows.includes('other') && (
            <span>
              <i className="sub-dot other" />
              {t('otherSubjects')}
            </span>
          )}
        </div>
      </div>

      <div className="bars" role="group" aria-label={t('studyChartLabel')}>
        <div className="bars-axis" aria-hidden>
          {ticks.map((m) => (
            <span key={m} style={{ bottom: `${(m / top) * 100}%` }}>
              {tickLabel(m)}
              {m === top && top < 120 ? ' min' : ''}
            </span>
          ))}
        </div>
        <div className="bars-plot">
          {ticks.map((m) => (
            <i key={m} className="bars-grid" style={{ bottom: `${(m / top) * 100}%` }} />
          ))}
          {/* a new range grows its bars again, left to right */}
          <div key={range} className={`bars-cols n${data.length}`}>
            {data.map((b, i) => (
              <div
                key={b.start}
                className={`bars-col${hover === i ? ' on' : ''}`}
                tabIndex={0}
                role="img"
                aria-label={`${period(b)}: ${b.sec ? `${dur(b.sec)} (${rows.map((r) => `${name(r)} ${dur(rowSec(b, r))}`).join(', ')})` : t('studyNone')}, ${t('studyAnswers', { n: b.answers })}`}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover((h) => (h === i ? null : h))}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              >
                {b.sec >= 30 && (
                  <div className="bars-bar" style={{ height: `${(b.sec / 60 / top) * 100}%`, '--i': Math.min(i, 14) } as CSSProperties}>
                    {i === maxI && hover === null && <span className="bars-val">{dur(b.sec)}</span>}
                    {/* bottom up: maths, physics exams, basic exercises (green and pink together are physics) */}
                    {b.by.ma >= 30 && <i className="bars-seg ma" style={{ flexGrow: b.by.ma }} />}
                    {b.by.fy - b.harj >= 30 && <i className="bars-seg fy" style={{ flexGrow: b.by.fy - b.harj }} />}
                    {b.harj >= 30 && <i className="bars-seg harj" style={{ flexGrow: b.harj }} />}
                    {BOOK_SUBJECTS.map((s) => b.by[s] >= 30 && <i key={s} className={`bars-seg ${s}`} style={{ flexGrow: b.by[s] }} />)}
                    {b.by.other >= 30 && <i className="bars-seg other" style={{ flexGrow: b.by.other }} />}
                  </div>
                )}
              </div>
            ))}
          </div>
          {hb && hover !== null && (
            <div
              className={`chart-tip${hb.sec / 60 / top > 0.6 ? ' below' : ''}${edge((hover + 0.5) / data.length)}`}
              style={{ left: `${((hover + 0.5) / data.length) * 100}%`, top: `${(1 - hb.sec / 60 / top) * 100}%` }}
            >
              <strong>{hb.sec ? dur(hb.sec) : t('studyNone')}</strong>
              <span className="muted">{period(hb)}</span>
              {hb.sec > 0 && <BySubject rows={rows} value={(r) => dur(rowSec(hb, r))} />}
              {hb.mockSec > 0 && <span className="muted">{t('studyMock', { d: dur(hb.mockSec) })}</span>}
              {hb.away > 0 && <span className="muted">{t('studyAway', { d: dur(hb.away) })}</span>}
              {hb.answers > 0 && (
                <span className="muted">
                  {t('studyAnswers', { n: hb.answers })}
                  {hb.avg !== undefined && ` · ${t('studyAvgScore', { p: pct(hb.avg) })}`}
                </span>
              )}
            </div>
          )}
          <div className={`bars-x n${data.length}`} aria-hidden>
            {data.map((b, i) => (
              <span key={b.start}>
                <em>{xLabel(b, i)}</em>
              </span>
            ))}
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
                {rows.map((r) => (
                  <th key={r} className="num">
                    {name(r)}
                  </th>
                ))}
                <th className="num">{t('studyTotal')}</th>
                <th className="num">{t('studyAnswersCol')}</th>
                <th className="num">{t('scoreRate')}</th>
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((b) => (
                <tr key={b.start}>
                  <td>{period(b)}</td>
                  {rows.map((r) => (
                    <td key={r} className="num">
                      {rowSec(b, r) ? dur(rowSec(b, r)) : '–'}
                    </td>
                  ))}
                  <td className="num">{b.sec ? dur(b.sec) : '–'}</td>
                  <td className="num">{b.answers || '–'}</td>
                  <td className="num">{b.avg !== undefined ? pct(b.avg) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

const WEEKS = 26

/** A calendar per subject and one for the basic exercises, each shaded against its own days. */
export function StudyCalendars({ db, now }: { db: Db; now: number }) {
  const { t, lang } = useT()
  const cals = useMemo(() => {
    const [ma, fy] = [subjectDb(db, 'ma'), subjectDb(db, 'fy')]
    return { ma, fy: groupDb(fy, false), harj: groupDb(fy, true), books: BOOK_SUBJECTS.filter((s) => rowsOf(db).includes(s)).map((s) => ({ s, db: subjectDb(db, s) })), other: rowsOf(db).includes('other') ? otherDb(db) : undefined }
  }, [db])
  return (
    <>
      <div className="cals">
        <StudyCalendar colour="ma" name={SUBJECT_NAME.ma[lang]} db={cals.ma} now={now} />
        <StudyCalendar colour="fy" name={SUBJECT_NAME.fy[lang]} db={cals.fy} now={now} />
        <StudyCalendar colour="harj" name={t('groupHarj')} db={cals.harj} now={now} />
        {cals.books.map(({ s, db: own }) => (
          <StudyCalendar key={s} colour={s} name={SUBJECT_NAME[s][lang]} db={own} now={now} />
        ))}
        {cals.other && <StudyCalendar colour="other" name={t('otherSubjects')} db={cals.other} now={now} />}
      </div>
      <p className="muted small cal-note">{t('calNote')}</p>
    </>
  )
}

/** One square per day, a column per week (Monday on top). */
function StudyCalendar({ colour, name, db, now }: { colour: Subject | 'harj' | 'other'; name: string; db: Db; now: number }) {
  const { t, lang } = useT()
  const today = dayStart(now)
  const days = useMemo(() => calendarDays(db, WEEKS, today), [db, today])
  const level = useMemo(() => dayLevels(days), [days])
  const total = days.reduce((x, d) => x + d.sec, 0)
  const active = days.filter((d) => d.sec >= STUDIED).length
  const [hover, setHover] = useState<number | null>(null)
  const h = hover !== null ? days[hover] : undefined
  const col = hover !== null ? Math.floor(hover / 7) : 0
  const row = hover !== null ? hover % 7 : 0
  // month name above the first week that starts in a new month
  const locale = lang === 'zh' ? 'zh-CN' : lang === 'fi' ? 'fi-FI' : 'en-GB'
  const months = Array.from({ length: WEEKS }, (_, w) => {
    const d = new Date(weekStart(now, w - WEEKS + 1))
    const prev = new Date(weekStart(now, w - WEEKS))
    return w > 0 && w < WEEKS - 1 && d.getMonth() !== prev.getMonth() ? d.toLocaleDateString(locale, { month: 'short' }) : ''
  })
  return (
    <div className={`cal ${colour}`}>
      <div className="cal-head">
        <h3>
          <i className={`sub-dot ${colour}`} />
          {name}
        </h3>
        <span className="muted small">{active ? t('calTotal', { d: fmtDuration(total, lang), n: active }) : t('studyNone')}</span>
      </div>
      <div className="cal-months small muted" aria-hidden>
        {months.map((m, i) => (
          <span key={i}>
            <em>{m}</em>
          </span>
        ))}
      </div>
      <div className="cal-days small muted" aria-hidden>
        {days.slice(0, 7).map((d, i) => (
          <span key={i}>{i % 2 === 0 && i < 6 ? new Date(d.start).toLocaleDateString(locale, { weekday: lang === 'zh' ? 'narrow' : 'short' }) : ''}</span>
        ))}
      </div>
      <div className="cal-box">
        <div className="cal-grid" role="img" aria-label={`${name}: ${t('calLabel')}`}>
          {days.map((d, i) => (
            <span
              key={d.start}
              className={`cal-day l${level(d.sec)}`}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover((x) => (x === i ? null : x))}
            />
          ))}
        </div>
        {h && (
          <div
            className={`chart-tip${row < 3 ? ' below' : ''}${edge((col + 0.5) / WEEKS)}`}
            style={{ left: `${((col + 0.5) / WEEKS) * 100}%`, top: `${((row + 0.5) / 7) * 100}%` }}
          >
            <strong>{h.sec >= STUDIED ? fmtDuration(h.sec, lang) : t('studyNone')}</strong>
            <span className="muted">{fmtDay(h.start, lang)}</span>
            {h.answers > 0 && <span className="muted">{t('studyAnswers', { n: h.answers })}</span>}
          </div>
        )}
      </div>
      <div className="cal-legend small muted" aria-hidden>
        {t('calLess')}
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={`cal-day l${l}`} />
        ))}
        {t('calMore')}
      </div>
    </div>
  )
}

/** Score of each graded answer in time order, with the mean of the last five as a line. */
export function ScoreTrend({ index, db }: { index: Index; db: Db }) {
  const { t, lang } = useT()
  const navigate = useNavigate()
  const [hover, setHover] = useState<TrendPoint | null>(null)
  const qById = useMemo(() => new Map(index.questions.map((q) => [q.id, q])), [index])
  const pts = useMemo(() => scoreTrend(db).filter((p) => qById.has(p.questionId)), [db, qById])
  // on phones the chart scrolls sideways: show the newest answers first
  const wrap = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (wrap.current) wrap.current.scrollLeft = wrap.current.scrollWidth
  }, [pts.length])
  if (pts.length < 3) return <p className="muted small">{t('trendEmpty')}</p>

  const W = 640
  const H = 230
  const m = { l: 44, r: 52, t: 14, b: 26 }
  const sx = (i: number) => m.l + 8 + (i / (pts.length - 1)) * (W - m.l - m.r - 8)
  const sy = (y: number) => m.t + (1 - y) * (H - m.t - m.b)
  const end = pts[pts.length - 1]
  const hi = hover ? pts.findIndex((p) => p.id === hover.id) : -1
  const open = (p: TrendPoint) => {
    const q = qById.get(p.questionId)!
    navigate(`/practice/${q.examId}/${q.number}`)
  }
  return (
    <div className="time-analysis">
      <div className="chart-legend small">
        <span>
          <svg width="12" height="12" aria-hidden>
            <circle cx="6" cy="6" r="4" className="trend-dot" />
          </svg>{' '}
          {t('trendDot')}
        </span>
        <span>
          <svg width="16" height="12" aria-hidden>
            <line x1="0" x2="16" y1="6" y2="6" className="trend-line" />
          </svg>{' '}
          {t('trendLine')}
        </span>
      </div>
      <div className="chart-wrap" ref={wrap}>
        <div className="chart-inner">
          <svg viewBox={`0 0 ${W} ${H}`} className="scatter" role="group" aria-label={t('trendLabel')}>
            {[0, 0.25, 0.5, 0.75, 1].map((y) => (
              <g key={y}>
                <line x1={m.l} x2={W - m.r} y1={sy(y)} y2={sy(y)} className="grid" />
                <text x={m.l - 8} y={sy(y)} className="tick" textAnchor="end" dominantBaseline="middle">
                  {pct(y)}
                </text>
              </g>
            ))}
            <text x={sx(0)} y={H - 6} className="tick">
              {fmtShortDay(pts[0].at, lang)}
            </text>
            <text x={sx(pts.length - 1)} y={H - 6} className="tick" textAnchor="end">
              {fmtShortDay(end.at, lang)}
            </text>
            {pts.map((p, i) => (
              <circle key={p.id} cx={sx(i)} cy={sy(p.ratio)} r={hover?.id === p.id ? 6 : 4} className="trend-dot" />
            ))}
            <polyline points={pts.map((p, i) => `${sx(i)},${sy(p.avg)}`).join(' ')} className="trend-line" />
            <text x={sx(pts.length - 1) + 10} y={sy(end.avg)} className="trend-end" dominantBaseline="middle">
              {pct(end.avg)}
            </text>
            {pts.map((p, i) => (
              <circle
                key={p.id + 'h'}
                cx={sx(i)}
                cy={sy(p.ratio)}
                r={11}
                className="hit"
                tabIndex={0}
                role="link"
                aria-label={`${qById.get(p.questionId)!.title}: ${p.score}/${p.max}`}
                onPointerEnter={() => setHover(p)}
                onPointerLeave={() => setHover((x) => (x?.id === p.id ? null : x))}
                onFocus={() => setHover(p)}
                onBlur={() => setHover(null)}
                onClick={() => open(p)}
                onKeyDown={(e) => e.key === 'Enter' && open(p)}
              />
            ))}
          </svg>
          {hover && hi >= 0 && (
            <div
              className={`chart-tip${sy(hover.ratio) / H < 0.45 ? ' below' : ''}${edge(sx(hi) / W)}`}
              style={{ left: `${(sx(hi) / W) * 100}%`, top: `${(sy(hover.ratio) / H) * 100}%` }}
            >
              <strong>
                {hover.score}/{hover.max} · {t('trendLine')} {pct(hover.avg)}
              </strong>
              <span className="muted">{qById.get(hover.questionId)!.title}</span>
              <span className="muted">{fmtDate(hover.at, lang)}</span>
            </div>
          )}
        </div>
      </div>
      <p className="muted small">{t('trendNote')}</p>
    </div>
  )
}
