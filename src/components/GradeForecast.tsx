import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Index } from '../data'
import { useT } from '../i18n'
import { dayStart } from '../lib/activity'
import { forecast, ODDS_GRADES, type Forecast, type Outlook } from '../lib/forecast'
import { pct } from '../lib/format'
import { useDb } from '../store'
import { EXAM_SUBJECTS, SUBJECT_NAME, type ExamSubject } from '../subjects'
import { GradeBadge } from './GradeBadge'

/** Whole per cents that add up to 100: the largest remainders are rounded up. */
function percents(odds: number[]) {
  const out = odds.map((p) => Math.floor(p * 100))
  const rest = odds.map((p, i) => ({ i, r: p * 100 - out[i] })).sort((a, b) => b.r - a.r)
  const missing = 100 - out.reduce((a, b) => a + b, 0)
  for (const { i } of rest.slice(0, missing)) out[i]++
  return out
}
const show = (percent: number, p: number) => (percent === 0 && p >= 0.0005 ? '<1%' : `${percent}%`)
const orBetter = (whole: number[], i: number) => `${whole.slice(0, i + 1).reduce((a, b) => a + b, 0)}%`

/** The chance of every grade if the exam were today, for both subjects. */
export default function GradeForecast({ index, now }: { index: Index; now: number }) {
  const { t, lang } = useT()
  const db = useDb()
  // old results fade day by day, so once a day is often enough
  const today = dayStart(now)
  const list = useMemo(() => EXAM_SUBJECTS.map((subject) => ({ subject, f: forecast(index, db, subject, today) })), [index, db, today])
  const known = list.flatMap(({ subject, f }) => (f.outlook ? [{ subject, f, ...f.outlook, whole: percents(f.outlook.odds), national: index.national[subject] }] : []))
  // one scale for both, so that the columns can be compared
  const top = Math.max(0.3, ...known.flatMap((x) => [...x.odds, ...x.national]))

  return (
    <section className="card forecast">
      <div className="study-bar">
        <h2>{t('fcTitle')}</h2>
        {known.length > 0 && (
          <div className="chart-legend small">
            <span>
              <i className="odds-key" /> {t('fcNation')}
            </span>
          </div>
        )}
      </div>
      <p className="muted forecast-sub">{t('fcSub')}</p>

      <div className="forecast-subjects">
        {list.map(({ subject, f }) => (
          <div key={subject} className={`forecast-subject ${subject}`}>
            <h3>
              <i className={`sub-dot ${subject}`} /> {SUBJECT_NAME[subject][lang]}
            </h3>
            {f.outlook ? <Grades subject={subject} f={f} {...f.outlook} national={index.national[subject]} top={top} /> : f.missing > 0 && <p className="muted">{t('fcMissing', { n: f.missing })}</p>}
          </div>
        ))}
      </div>
      {known.some((x) => !x.f.counts.mock) && <p className="muted small forecast-tip">{t('fcNoMock')}</p>}

      <details className="forecast-more small">
        <summary>{t('fcHow')}</summary>
        <ul>
          <li>{t('fcHowLevel')}</li>
          <li>{t('fcHowYou')}</li>
          <li>{t('fcHowOdds')}</li>
          <li>{t('fcHowNote')}</li>
        </ul>
      </details>
      {known.length > 0 && (
        <details className="chart-table small">
          <summary>{t('studyTable')}</summary>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th rowSpan={2}>{t('fcGrade')}</th>
                  {known.map(({ subject }) => (
                    <th key={subject} colSpan={3} scope="colgroup">
                      {SUBJECT_NAME[subject][lang]}
                    </th>
                  ))}
                </tr>
                <tr>
                  {known.flatMap(({ subject }) =>
                    (['fcChance', 'fcOrBetter', 'fcNation'] as const).map((k) => (
                      <th key={subject + k} className="num">
                        {t(k)}
                      </th>
                    )),
                  )}
                </tr>
              </thead>
              <tbody>
                {ODDS_GRADES.map((g, i) => (
                  <tr key={g}>
                    <th scope="row">{g}</th>
                    {known.flatMap(({ subject, odds, whole, national }) => [
                      <td key={subject} className="num">
                        {show(whole[i], odds[i])}
                      </td>,
                      <td key={`${subject}+`} className="num">
                        {orBetter(whole, i)}
                      </td>,
                      <td key={`${subject}*`} className="num muted">
                        {pct(national[i])}
                      </td>,
                    ])}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  )
}

/** One subject: the likeliest grade, a column for each, and what the results are worth. */
function Grades({ subject, f, odds, best: likeliest, range, national, top }: Outlook & { subject: ExamSubject; f: Forecast; national: number[]; top: number }) {
  const { t, lang } = useT()
  const [at, setAt] = useState<number | null>(null)
  const whole = percents(odds)
  const best = ODDS_GRADES.indexOf(likeliest)
  const last = ODDS_GRADES.length - 1

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setAt(Math.min(last, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * ODDS_GRADES.length))))
  }
  const onKey = (e: KeyboardEvent) => {
    const i = at ?? best
    const to = { ArrowLeft: i - 1, ArrowDown: i - 1, ArrowRight: i + 1, ArrowUp: i + 1, Home: 0, End: last }[e.key]
    if (to === undefined) return
    e.preventDefault()
    setAt(Math.min(last, Math.max(0, to)))
  }
  const words = (i: number) =>
    [`${ODDS_GRADES[i]}: ${show(whole[i], odds[i])}`, i > 0 && i < last && `${t('fcAtLeast', { g: ODDS_GRADES[i] })}: ${orBetter(whole, i)}`, `${t('fcNation')}: ${pct(national[i])}`]
      .filter(Boolean)
      .join(', ')

  return (
    <>
      <div className="forecast-best">
        <GradeBadge grade={likeliest} size="lg" />
        <p>
          <strong>{t('fcBest', { p: show(whole[best], odds[best]) })}</strong>
          <span className="muted small">{t('fcRange', { a: range[0], b: range[1] })}</span>
        </p>
      </div>

      <div
        className="odds"
        tabIndex={0}
        role="slider"
        aria-label={`${SUBJECT_NAME[subject][lang]}: ${t('fcTitle')}`}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={at ?? best}
        aria-valuetext={words(at ?? best)}
        onPointerDown={follow}
        onPointerMove={follow}
        onPointerLeave={() => setAt(null)}
        onPointerCancel={() => setAt(null)}
        onKeyDown={onKey}
        onBlur={() => setAt(null)}
      >
        {ODDS_GRADES.map((g, i) => (
          <div key={g} className={`odds-col${i === best ? ' best' : ''}${i === at ? ' on' : ''}`}>
            <span className="odds-plot">
              <i className="odds-bar" style={{ height: `${(odds[i] / top) * 100}%` }} />
              <i className="odds-mark" style={{ bottom: `${(national[i] / top) * 100}%` }} />
            </span>
            <b>{g}</b>
            <span className="small">{show(whole[i], odds[i])}</span>
          </div>
        ))}
        {at !== null && (
          <div className={`chart-tip${at > 4 ? ' left' : at < 2 ? ' right' : ''}`} style={{ left: `${((at + 0.5) / ODDS_GRADES.length) * 100}%` }}>
            <span className="by-subject">
              <span>
                <span className="muted">{at === last ? t('fcFail') : t('fcExactly', { g: ODDS_GRADES[at] })}</span>
                <b>{show(whole[at], odds[at])}</b>
              </span>
              {at > 0 && at < last && (
                <span>
                  <span className="muted">{t('fcAtLeast', { g: ODDS_GRADES[at] })}</span>
                  <b>{orBetter(whole, at)}</b>
                </span>
              )}
              <span>
                <span className="muted">{t('fcNation')}</span>
                <b>{pct(national[at])}</b>
              </span>
            </span>
          </div>
        )}
      </div>

      {f.own !== undefined && f.national !== undefined && <p className="small">{t('fcBasis', { n: f.counts.exam, own: pct(f.own), nation: pct(f.national) })}</p>}
      {f.rough && <p className="muted small">{t('fcRough')}</p>}
    </>
  )
}
