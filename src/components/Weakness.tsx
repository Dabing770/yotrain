import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../i18n'
import { makePracticePrompt, type PromptLevel } from '../lib/deepseek'
import { pct } from '../lib/format'
import { renderMd } from '../lib/markdown'
import { focusTopics, loadPrompt, MIN_GRADED, RECENT, savePrompt, topicLevels, WEAK_BELOW, type SavedPrompt, type TopicLevel } from '../lib/weakness'
import { getSettings, useSettings } from '../store'
import { isPractice, SUBJECT_NAME, useSubject, useSubjectDb, useSubjectIndex } from '../subjects'
import { Segmented } from './ui'

const stateOf = (l: TopicLevel) => (l.few ? 'few' : l.weak ? 'weak' : 'fine')

/** Settings: the weak topics of the chosen subject, and a prompt for another AI to make questions on them. */
export default function Weakness() {
  // a fresh section for each subject: the generated prompt belongs to one of them
  return <Section key={useSubject()} />
}

function Section() {
  const { t, lang } = useT()
  const subject = useSubject()
  const db = useSubjectDb()
  const { data: index } = useSubjectIndex()
  const levels = useMemo(() => (index ? topicLevels(index, db) : []), [index, db])
  const tested = levels.filter((l) => l.avg !== undefined)
  const untested = levels.filter((l) => l.avg === undefined)
  // judged topics first, the weakest on top; then those with too few answers
  const ranked = [...tested].sort((a, b) => Number(a.few) - Number(b.few) || a.avg! - b.avg!)

  if (!index) return null
  return (
    <>
      <h2 className="group-title">
        {t('weakTitle')} · {SUBJECT_NAME[subject][lang]}
      </h2>
      <section className="card settings-group weakness">
        {!tested.length ? (
          <p className="muted small weak-none">{t('weakNone')}</p>
        ) : (
          <>
            <div className="setting col">
              <p className="muted small">{t('weakHelp', { n: RECENT, m: MIN_GRADED })}</p>
              {tested.length >= 3 ? <Radar levels={tested} /> : <p className="small">{t('weakNeed3', { n: tested.length })}</p>}
              <ul className="weak-list">
                {ranked.map((l) => (
                  <li key={l.topic.id}>
                    <Link to={`/library?${l.practiceOnly ? 'group=harj&' : ''}view=question&topic=${l.topic.id}`}>
                      <i className={`radar-key ${stateOf(l)}`} />
                      <span className="weak-name">{l.topic.name[lang]}</span>
                      <span className="muted small">
                        {l.few && `${t('weakKeyFew')} · `}
                        {t('weakN', { n: l.recent.length })}
                      </span>
                      <strong>{pct(l.avg!)}</strong>
                    </Link>
                  </li>
                ))}
              </ul>
              {untested.length > 0 && (
                <p className="muted small">{t('weakUntested', { list: untested.map((l) => l.topic.name[lang]).join(lang === 'zh' ? '、' : ', ') })}</p>
              )}
            </div>
            <PromptMaker levels={levels} />
          </>
        )}
      </section>
    </>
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

/** One axis per topic with results, always in the same order; the centre is 0 %, the rim 100 %. */
function Radar({ levels }: { levels: TopicLevel[] }) {
  const { t, lang } = useT()
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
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

  return (
    <div className="radar">
      <div className="radar-box" ref={box}>
        {w > 0 && (
          <svg width={w} height={h} role="group" aria-label={t('weakChart')}>
            {[0.25, 0.5, 1].map((f) => (
              <polygon key={f} className="radar-ring" points={ring(f)} />
            ))}
            {axes.map((x) => {
              const [x2, y2] = at(x, R)
              return <line key={x.l.topic.id} className="radar-ring" x1={w / 2} y1={cy0} x2={x2} y2={y2} />
            })}
            <polygon className="radar-limit" points={ring(WEAK_BELOW)} />
            <g className="radar-data" style={{ transformOrigin: `${w / 2}px ${cy0}px` }}>
              <polygon className="radar-area" points={axes.map((x) => at(x, R * x.l.avg!).join(',')).join(' ')} />
              {axes.map((x, i) => {
                const [cx, cy] = at(x, R * x.l.avg!)
                return <circle key={x.l.topic.id} className={`radar-dot ${stateOf(x.l)}`} cx={cx} cy={cy} r={hover === i ? 6.5 : 5} />
              })}
            </g>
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
                  <text textAnchor={x.anchor}>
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
        <span>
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

// ------------------------------------------------------------------ prompt for another AI
const COUNTS = ['5', '10', '15'] as const
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s)

function PromptMaker({ levels }: { levels: TopicLevel[] }) {
  const { t, lang } = useT()
  const subject = useSubject()
  const [s] = useSettings()
  const [count, setCount] = useState<(typeof COUNTS)[number]>('5')
  const [level, setLevel] = useState<PromptLevel>('mixed')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('')
  const [saved, setSaved] = useState<SavedPrompt | undefined>(() => loadPrompt(subject))
  const area = useRef<HTMLTextAreaElement>(null)
  const analysis = useMemo(() => (saved?.analysis ? renderMd(saved.analysis) : ''), [saved?.analysis])
  const focus = focusTopics(levels)

  const keep = (p: SavedPrompt) => {
    savePrompt(subject, p) // kept even if the page was left meanwhile
    setSaved(p)
    setCopied('')
  }
  const make = async () => {
    setBusy(true)
    setErr('')
    try {
      keep(
        await makePracticePrompt(getSettings(), {
          subject,
          count: Number(count),
          level,
          topics: focus.map((l) => ({
            name: l.topic.name[lang],
            nameFi: l.topic.name.fi,
            avg: l.avg!,
            few: l.few,
            answers: l.recent.map((x) => ({
              title: x.q.title,
              part: x.q.part,
              practice: isPractice(x.q.id),
              score: x.score,
              max: x.a.maxPoints,
              hints: x.a.hintsUsed ?? 0,
              mistakes: x.ratio < 1 ? (x.a.grade?.mistakes ?? []).slice(0, 4).map((m) => clip(m.replace(/\s+/g, ' ').trim(), 300)) : [],
            })),
          })),
        }),
      )
    } catch (e) {
      setErr(String((e as Error).message || e))
    } finally {
      setBusy(false)
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(saved!.prompt)
      setCopied('ok')
    } catch {
      // no clipboard access: the old way, and at worst the text is left selected
      area.current?.select()
      setCopied(document.execCommand('copy') ? 'ok' : 'fail')
    }
  }

  return (
    <div className="setting col">
      <span className="setting-label">{t('wpTitle')}</span>
      <p className="muted small">{t('wpHelp')}</p>
      <p className="small">{t('wpFocus', { list: focus.map((l) => l.topic.name[lang]).join(lang === 'zh' ? '、' : ', ') })}</p>
      <div className="wp-options">
        <div>
          <span className="small muted">{t('wpCount')}</span>
          <Segmented value={count} onChange={setCount} options={COUNTS.map((c) => ({ value: c, label: c }))} />
        </div>
        <div>
          <span className="small muted">{t('wpLevel')}</span>
          <Segmented
            value={level}
            onChange={setLevel}
            options={[
              { value: 'basic', label: t('wpBasic') },
              { value: 'mixed', label: t('wpMixed') },
              { value: 'exam', label: t('wpExam') },
            ]}
          />
        </div>
      </div>
      <div className="wp-actions">
        <button className={`btn${saved ? '' : ' primary'}`} onClick={make} disabled={!s.apiKey || busy}>
          {busy && <span className="spinner" />} {t(busy ? 'wpBusy' : saved ? 'wpAgain' : 'wpMake')}
        </button>
        {err && (
          <span className="warn small" role="alert">
            {t('wpFail')}: {err}
          </span>
        )}
      </div>
      <p className="muted small">{t(s.apiKey ? 'wpPrivacy' : 'wpNeedKey')}</p>
      {saved && (
        <div className="wp-result">
          {analysis && (
            <>
              <h4>{t('wpAnalysis')}</h4>
              <div className="md" dangerouslySetInnerHTML={{ __html: analysis }} />
            </>
          )}
          <h4>
            <label htmlFor="wp-text">{t('wpPrompt')}</label>
          </h4>
          <textarea id="wp-text" ref={area} rows={12} value={saved.prompt} onChange={(e) => keep({ ...saved, prompt: e.target.value })} />
          <div className="wp-actions">
            <button className="btn primary" onClick={copy} disabled={!saved.prompt.trim()}>
              {t('wpCopy')}
            </button>
            <span className={`small ${copied === 'fail' ? 'warn' : 'ok'}`} role="status">
              {copied === 'ok' ? `✓ ${t('wpCopied')}` : copied === 'fail' ? t('wpCopyFail') : ''}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
