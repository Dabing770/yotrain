import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useT, type TKey } from '../i18n'
import { dayKey, FLAME_GOAL, type WeekDay } from '../lib/activity'
import { flameFor } from '../lib/flame'
import { fmtWeekday } from '../lib/format'
import { useStreak } from '../lib/streak'
import Icon from './Icon'
import RestDays from './RestDays'

const GLYPH = 'M12.6 1.6c.5 3.6-1.3 5.4-3 7.3C7.9 10.8 6 12.8 6 15.9 6 19.6 8.7 22.4 12 22.4s6-2.8 6-6.3c0-2.5-1.2-4.6-2.4-6.2-.3 1.4-.9 2.3-1.8 2.9.5-4-.1-8.3-1.2-11.2Z'
const Glyph = () => (
  <svg className="flame-glyph" viewBox="5 1 14 22" aria-hidden focusable="false">
    <path d={GLYPH} />
  </svg>
)

/** True from the moment the day is lit while on screen: plays the burst once. */
function useIgnited(today: boolean) {
  const before = useRef(today)
  const [ignited, setIgnited] = useState(false)
  useEffect(() => {
    if (today !== before.current) setIgnited(today)
    before.current = today
  }, [today])
  return ignited
}

/** Always in the top bar, so the day lighting up is seen while answering. */
export function StreakChip() {
  const { t } = useT()
  const { n, today, rest, minutes } = useStreak()
  const ignited = useIgnited(today)
  const { hint, style } = flameFor(n, today, rest)
  const label = `${n ? t('streakNow', { n }) : t('streakCold')} · ${t(hint)}${today || rest ? '' : ` (${t('streakMinutes', { n: minutes, m: GOAL })})`}`
  return (
    <>
      <Link to="/" className={`streak-chip heat${ignited ? ' ignited' : ''}`} style={style as CSSProperties} aria-label={label} title={label}>
        <Glyph />
        <span>{n}</span>
      </Link>
      <span className="sr-only" role="status">
        {ignited ? label : ''}
      </span>
    </>
  )
}

// x offset · y start · z size · h climb · u period (s) · p phase
const TONGUES: [number, number, number, number, number, number][][] = [
  [
    [-9, 84, 88, 178, 2, 0],
    [10, 84, 86, 178, 2, 0.17],
    [-7, 84, 90, 178, 2, 0.34],
    [12, 84, 86, 178, 2, 0.5],
    [-12, 84, 88, 178, 2, 0.67],
    [6, 84, 88, 178, 2, 0.84],
    [-46, 62, 56, 118, 1.7, 0.1],
    [46, 64, 56, 128, 2.3, 0.55],
  ],
  [
    [-6, 60, 56, 120, 1.6, 0],
    [7, 60, 54, 120, 1.6, 0.25],
    [-7, 60, 56, 120, 1.6, 0.5],
    [5, 60, 54, 120, 1.6, 0.75],
    [27, 48, 34, 84, 1.9, 0.4],
  ],
  [
    [-4, 40, 32, 66, 1.3, 0],
    [5, 40, 32, 66, 1.3, 0.33],
    [-3, 40, 32, 66, 1.3, 0.67],
  ],
]
// direction (deg) · distance
const SPARKS = [[-98, 78], [-76, 104], [-57, 84], [-39, 122], [-21, 98], [-5, 132], [13, 106], [31, 126], [48, 88], [67, 112], [88, 80]]

const Flame = memo(function Flame() {
  return (
    <div className="flame" aria-hidden>
      <svg width="0" height="0" className="flame-defs">
        <filter id="flame-goo" x="-20%" y="-20%" width="140%" height="130%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="5.5" />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
        </filter>
      </svg>
      <div className="flame-stage">
        <div className="flame-glow" />
        <div className="flame-size">
          {TONGUES.map((list, i) => (
            <div key={i} className={`flame-layer l${i + 1}`} style={{ filter: 'url(#flame-goo)' }}>
              <div className="flame-body" />
              {list.map(([x, y, z, h, u, p]) => (
                <b key={`${x} ${p}`} style={{ '--x': x, '--y': y, '--z': z, '--h': h, '--u': u, '--p': p } as CSSProperties} />
              ))}
            </div>
          ))}
          <div className="flame-ember" />
        </div>
        <div className="flame-sparks">
          {SPARKS.map(([a, r]) => (
            <s key={a} style={{ '--a': a, '--r': r } as CSSProperties} />
          ))}
        </div>
      </div>
    </div>
  )
})

const GOAL = FLAME_GOAL / 60
const SEEN = 'yotrain.streak.seen'
const dayLabel = (d: WeekDay): TKey => (d.lit ? 'streakLit' : d.rest ? 'restDay' : d.when === 'past' ? 'streakMissed' : d.when === 'today' ? 'streakOpen' : 'streakAhead')

export const StreakCard = memo(function StreakCard() {
  const { t, lang } = useT()
  const s = useStreak()
  // The day usually lights up on an answer page. The first visit here afterwards starts from
  // yesterday's flame, so that it is seen to catch fire.
  const [replay, setReplay] = useState(() => s.today && localStorage.getItem(SEEN) !== dayKey(Date.now()))
  const today = s.today && !replay
  const n = replay ? s.n - 1 : s.n
  useEffect(() => {
    if (!s.today) return
    localStorage.setItem(SEEN, dayKey(Date.now()))
    if (!replay) return
    // two frames: the old flame has to be painted once for the transition to start from it
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => setReplay(false))
    })
    return () => cancelAnimationFrame(id)
  }, [s.today, replay])
  const ignited = useIgnited(today)
  const [planning, setPlanning] = useState(false)
  const { hint, milestone, style } = flameFor(n, today, s.rest)

  return (
    <>
    <section className={`card streak heat${ignited ? ' ignited' : ''}`} style={style as CSSProperties} data-milestone={milestone || undefined}>
      <div className="streak-top">
        <Flame />
        <div className="streak-text">
          <span className="stat-label">{t('studyStreak')}</span>
          <strong key={n} className={n ? 'streak-n' : 'streak-n cold'}>
            {n ? t('studyDays', { n }) : t('streakCold')}
          </strong>
          <p className="muted small">{t(hint)}</p>
          {!s.today && (!s.rest || s.minutes > 0) && (
            <p className="streak-goal small">
              <span className="bar" aria-hidden>
                <span style={{ width: `${Math.min(100, (s.minutes / GOAL) * 100)}%` }} />
              </span>
              {t('streakMinutes', { n: s.minutes, m: GOAL })}
            </p>
          )}
          {s.best > s.n && <p className="muted small">{t('streakBest', { n: s.best })}</p>}
          <button className="btn ghost small streak-rest" aria-haspopup="dialog" onClick={() => setPlanning(true)}>
            <Icon name="moon" /> {t('restDays')}
          </button>
        </div>
      </div>
      <ol className="streak-week" aria-label={t('streakWeek')}>
        {s.week.map((day) => {
          const d = replay && day.when === 'today' ? { ...day, lit: false } : day
          return (
            <li key={d.start} className={`${d.when}${d.lit ? ' lit' : d.rest ? ' day-off' : ''}`}>
              <i aria-hidden>
                {d.rest && !d.lit ? <Icon name="moon" size={17} /> : <Glyph />}
              </i>
              <span>{lang === 'zh' ? fmtWeekday(d.start, lang).slice(-1) : fmtWeekday(d.start, lang)}</span>
              <span className="sr-only">{t(dayLabel(d))}</span>
            </li>
          )
        })}
      </ol>
    </section>
    {planning && <RestDays close={() => setPlanning(false)} />}
    </>
  )
})
