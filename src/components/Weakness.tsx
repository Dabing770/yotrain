import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Index } from '../data'
import { useT } from '../i18n'
import { pct } from '../lib/format'
import { MIN_GRADED, RECENT, topicLevels, WEAK_BELOW, type TopicLevel } from '../lib/weakness'
import type { Db } from '../store'
import { pickGroup, type Subject } from '../subjects'

/** What the chart needs to know about a topic; the multiple-choice sets have levels of their own. */
export type Level = Pick<TopicLevel, 'topic' | 'avg' | 'few' | 'weak'> & { recent: readonly unknown[] }

const stateOf = (l: Level) => (l.few ? 'few' : l.weak ? 'weak' : 'fine')

/** The weak topics of one subject; past exams and basic exercises are judged apart. */
export default function Weakness({ index, db, subject }: { index: Index; db: Db; subject: Subject }) {
  const { t } = useT()
  const exams = useMemo(() => topicLevels(pickGroup(index, false), db), [index, db])
  // empty for a subject without basic exercises
  const basics = useMemo(() => topicLevels(pickGroup(index, true), db), [index, db])
  if (![...exams, ...basics].some((l) => l.avg !== undefined)) return <p className="muted small">{t('weakNone')}</p>
  return (
    <>
      <p className="muted small weak-help">{t('weakHelp', { n: RECENT, m: MIN_GRADED })}</p>
      <LevelGroup key={subject} levels={exams} colour={subject} title={basics.length ? t('groupYo') : undefined} link={(id) => `/library?view=question&topic=${id}`} />
      {basics.length > 0 && <LevelGroup levels={basics} colour="harj" title={t('groupHarj')} link={(id) => `/library?group=harj&view=question&topic=${id}`} />}
    </>
  )
}

/** Radar chart and the same numbers as a list, in the colour of the group. */
export function LevelGroup({
  levels,
  colour,
  title,
  label = title,
  link,
  none,
}: {
  levels: Level[]
  colour: Subject | 'harj' | 'quiz'
  title?: string
  /** name of the chart, for screen readers */
  label?: string
  /** where the row of a topic leads */
  link?: (topic: string) => string
  /** instead of the chart while there are no results */
  none?: string
}) {
  const { t, lang } = useT()
  const tested = levels.filter((l) => l.avg !== undefined)
  const untested = levels.filter((l) => l.avg === undefined)
  // judged topics first, the weakest on top; then those with too few answers
  const ranked = [...tested].sort((a, b) => Number(a.few) - Number(b.few) || a.avg! - b.avg!)

  const head = title && (
    <h3>
      <i className={`sub-dot ${colour}`} />
      {title}
    </h3>
  )
  if (!tested.length)
    return (
      <div className={`weakness ${colour}`}>
        {head}
        <p className="muted small">{none ?? t('weakNone')}</p>
      </div>
    )
  return (
    <div className={`weakness ${colour}`}>
      {head}
      <div className="weak-cols">
        {tested.length >= 3 ? <Radar levels={tested} label={label ? `${label}: ${t('weakChart')}` : t('weakChart')} /> : <p className="small">{t('weakNeed3', { n: tested.length })}</p>}
        <ul className="weak-list">
          {ranked.map((l) => {
            const row = (
              <>
                <i className={`radar-key ${stateOf(l)}`} />
                <span className="weak-name">{l.topic.name[lang]}</span>
                <span className="muted small">
                  {l.few && `${t('weakKeyFew')} · `}
                  {t('weakN', { n: l.recent.length })}
                </span>
                <strong>{pct(l.avg!)}</strong>
              </>
            )
            return <li key={l.topic.id}>{link ? <Link to={link(l.topic.id)}>{row}</Link> : <span className="weak-row">{row}</span>}</li>
          })}
        </ul>
      </div>
      {untested.length > 0 && (
        <p className="muted small">{t('weakUntested', { list: untested.map((l) => l.topic.name[lang]).join(lang === 'zh' ? '、' : ', ') })}</p>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ radar chart
const FONT = 11
const LINE = FONT * 1.25
/** from the rim to the names */
const GAP = 12
const textWidth = (s: string) => [...s].reduce((w, c) => w + (c > '⺀' ? FONT : FONT * 0.56), 0)

/** Break a topic name into short lines at its spaces. */
function wrap(name: string) {
  const lines: string[] = []
  for (const w of name.split(' ')) {
    const last = lines[lines.length - 1]
    if (last !== undefined && textWidth(`${last} ${w}`) <= 84) lines[lines.length - 1] = `${last} ${w}`
    else lines.push(w)
  }
  return lines
}

type Label = { cos: number; sin: number; lines: string[]; width: number; anchor: 'start' | 'end' | 'middle' }

/**
 * Where the names go, measured from the centre: at the end of their axis, the block of lines above,
 * beside or below it following the direction. Names that would overlap move away from the middle.
 */
function placeLabels(labels: Label[], r: number) {
  const out = labels.map((x) => {
    const lx = x.cos * r
    const left = x.anchor === 'start' ? lx : x.anchor === 'end' ? lx - x.width : lx - x.width / 2
    const h = x.lines.length * LINE
    return { x: lx, left, right: left + x.width, top: x.sin * r + ((x.sin - 1) / 2) * h, h }
  })
  const placed: typeof out = []
  const order = labels.map((_, i) => i).sort((a, b) => Math.abs(labels[a].sin) - Math.abs(labels[b].sin))
  for (const i of order) {
    const b = out[i]
    const up = labels[i].sin < 0
    for (let moved = true; moved; ) {
      moved = false
      for (const p of placed) {
        if (b.left < p.right + 4 && p.left < b.right + 4 && b.top < p.top + p.h + 1 && p.top < b.top + b.h + 1) {
          b.top = up ? p.top - b.h - 2 : p.top + p.h + 2
          moved = true
        }
      }
    }
    placed.push(b)
  }
  return out
}

/** A critically damped spring from 0 to 1 (no overshoot), `sec` after its start. */
function springAt(sec: number, response: number) {
  if (sec <= 0) return 0
  const x = (2 * Math.PI * sec) / response
  return 1 - (1 + x) * Math.exp(-x)
}
/** the web opens first, then the points leave the centre one after the other, clockwise */
const WEB = 0.45
const POINT = 0.6
const FIRST = 0.15
const SWEEP = 0.45
const END = FIRST + SWEEP + POINT * 1.6

/** Seconds since the chart came into view; END at once when motion is reduced (CSS fades it in then). */
function useOpening(box: React.RefObject<HTMLElement>) {
  const [sec, setSec] = useState(0)
  useEffect(() => {
    let raf = 0
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setSec(END)
        const start = performance.now()
        const tick = (now: number) => {
          const s = Math.min(END, (now - start) / 1000)
          setSec(Math.max(0, s))
          if (s < END) raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
      },
      { threshold: 0.3 },
    )
    io.observe(box.current!)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [box])
  return sec
}

/** One axis per topic with results, always in the same order; the centre is 0 %, the rim 100 %. */
function Radar({ levels, label }: { levels: Level[]; label: string }) {
  const { t, lang } = useT()
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  const sec = useOpening(box)
  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setW(el.clientWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const axes = levels.map((l, i) => {
    const a = (i / levels.length) * 2 * Math.PI - Math.PI / 2
    const lines = wrap(l.topic.name[lang])
    const cos = Math.cos(a)
    const anchor: Label['anchor'] = cos > 0.15 ? 'start' : cos < -0.15 ? 'end' : 'middle'
    return { l, cos, sin: Math.sin(a), lines, anchor, width: Math.max(...lines.map(textWidth)) }
  })
  // as large as the names beside it allow
  const R = Math.max(56, Math.min(140, ...axes.filter((x) => x.anchor !== 'middle').map((x) => (w / 2 - x.width) / Math.abs(x.cos) - GAP)))
  const labels = placeLabels(axes, R + GAP)
  const cy0 = Math.max(R, ...labels.map((b) => -b.top)) + 4
  const h = cy0 + Math.max(R, ...labels.map((b) => b.top + b.h)) + 4
  const at = (x: { cos: number; sin: number }, r: number) => [w / 2 + x.cos * r, cy0 + x.sin * r] as const
  const ring = (f: number) => axes.map((x) => at(x, R * f).join(',')).join(' ')
  const tip = hover !== null ? axes[hover] : undefined
  const done = sec >= END
  const web = done ? 1 : springAt(sec, WEB)
  const grown = axes.map((_, i) => (done ? 1 : springAt(sec - FIRST - (i / axes.length) * SWEEP, POINT)))

  return (
    <div className="radar">
      <div className="radar-box" ref={box}>
        {w > 0 && (
          <svg className={sec > 0 ? 'open' : undefined} width={w} height={h} role="group" aria-label={label}>
            <g opacity={web} transform={`translate(${w / 2} ${cy0}) scale(${0.5 + web / 2}) translate(${-w / 2} ${-cy0})`}>
              {[0.25, 0.5, 1].map((f) => (
                <polygon key={f} className="radar-ring" points={ring(f)} />
              ))}
              {axes.map((x) => {
                const [x2, y2] = at(x, R)
                return <line key={x.l.topic.id} className="radar-ring" x1={w / 2} y1={cy0} x2={x2} y2={y2} />
              })}
              <polygon className="radar-limit" points={ring(WEAK_BELOW)} />
            </g>
            <polygon className="radar-area" opacity={grown[0]} points={axes.map((x, i) => at(x, R * x.l.avg! * grown[i]).join(',')).join(' ')} />
            {axes.map((x, i) => {
              const [cx, cy] = at(x, R * x.l.avg! * grown[i])
              const r = hover === i ? 6.5 : 5
              const look = { className: `radar-dot ${stateOf(x.l)}`, opacity: Math.min(1, grown[i] * 3) }
              // weak = a diamond as well as red: the red alone is too close to the pink
              return stateOf(x.l) === 'weak' ? (
                <rect key={x.l.topic.id} {...look} x={cx - r} y={cy - r} width={2 * r} height={2 * r} rx={1.5} transform={`rotate(45 ${cx} ${cy})`} />
              ) : (
                <circle key={x.l.topic.id} {...look} cx={cx} cy={cy} r={r} />
              )
            })}
            {axes.map((x, i) => {
              const [hx, hy] = at(x, R * x.l.avg!)
              return (
                <g
                  key={x.l.topic.id}
                  className={`radar-axis ${stateOf(x.l)}`}
                  tabIndex={0}
                  role="img"
                  aria-label={`${x.l.topic.name[lang]}: ${pct(x.l.avg!)}, ${t('weakN', { n: x.l.recent.length })}`}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover((v) => (v === i ? null : v))}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                >
                  <circle className="radar-hit" cx={hx} cy={hy} r={14} />
                  <text textAnchor={x.anchor} opacity={Math.min(1, grown[i] * 1.5)}>
                    {x.lines.map((s, j) => (
                      <tspan key={j} x={w / 2 + labels[i].x} y={cy0 + labels[i].top + FONT + j * LINE}>
                        {s}
                      </tspan>
                    ))}
                  </text>
                </g>
              )
            })}
          </svg>
        )}
        {tip && (
          <div
            className={`chart-tip${tip.sin < 0 ? ' below' : ''}${tip.cos > 0.5 ? ' left' : tip.cos < -0.5 ? ' right' : ''}`}
            style={{ left: at(tip, R * tip.l.avg!)[0], top: at(tip, R * tip.l.avg!)[1] }}
          >
            <strong>{pct(tip.l.avg!)}</strong>
            <span>{tip.l.topic.name[lang]}</span>
            <span className="muted">{t('weakN', { n: tip.l.recent.length })}</span>
          </div>
        )}
      </div>
      <div className="chart-legend small">
        <span className="weak">
          <i className="radar-key weak" /> {t('weakKey')}
        </span>
        <span>
          <i className="radar-key fine" /> {t('weakKeyOk')}
        </span>
        <span>
          <i className="radar-key few" /> {t('weakKeyFew')}
        </span>
        <span>
          <i className="radar-key line" /> {t('weakKeyLine')}
        </span>
      </div>
    </div>
  )
}
