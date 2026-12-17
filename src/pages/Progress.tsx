import { useMemo, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useIndex } from '../data'
import { useT } from '../i18n'
import Coach from '../components/Coach'
import ProgressChart from '../components/ProgressChart'
import { ErrorBox, Loading, useNow } from '../components/ui'
import { studySummaries } from '../lib/activity'
import { fmtDuration, pct } from '../lib/format'
import { doneOf, subjectProgress, type Share, type SubjectProgress } from '../lib/progress'
import { useDb } from '../store'
import { SUBJECTS, SUBJECT_NAME } from '../subjects'

/** How far both subjects are, side by side whatever the switch says, and a coach to ask what comes next. */
export default function Progress() {
  const { t } = useT()
  const { data: index, error } = useIndex()
  const db = useDb()
  const now = useNow(60000)
  // recompute once a minute at most
  const minute = Math.floor(now / 60000) * 60000
  const subjects = useMemo(() => (index ? SUBJECTS.map((s) => subjectProgress(index, db, s, minute)) : []), [index, db, minute])
  const sums = useMemo(() => studySummaries(db, minute), [db, minute])

  if (error) return <ErrorBox error={error} />
  if (!index) return <Loading />

  return (
    <div className="progress">
      <header className="page-head page-head-row">
        <div>
          <h1>{t('progTitle')}</h1>
        </div>
        {/* on narrow screens the conversation is below the figures */}
        <button
          className="btn progress-jump"
          onClick={() =>
            document.getElementById('coach')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
          }
        >
          {t('progAsk')}
        </button>
      </header>
      <div className="progress-grid">
        <div className="progress-main">
          <ProgressChart subjects={subjects} now={minute} />
          <div className="progress-subjects">
            {subjects.map((p) => (
              <SubjectCard key={p.subject} p={p} weekSec={sums[p.subject].weekSec} />
            ))}
          </div>
        </div>
        <Coach index={index} />
      </div>
    </div>
  )
}

function SubjectCard({ p, weekSec }: { p: SubjectProgress; weekSec: number }) {
  const { t, lang } = useT()
  const done = doneOf(p.exams)
  const harj = p.practice.total > 0
  return (
    <section className={`card progress-card ${p.subject}`}>
      <div className="progress-top">
        <Ring share={p.exams} label={`${SUBJECT_NAME[p.subject][lang]}: ${t('progDone', { n: done, m: p.exams.total })}`} />
        <div>
          <h2>{SUBJECT_NAME[p.subject][lang]}</h2>
          <p>{t('progDone', { n: done, m: p.exams.total })}</p>
          <p className="muted small">
            {p.recentNew === 0
              ? t('progNoPace')
              : p.weeksLeft
                ? `${t('progPace', { n: p.recentNew })} ${t('progWeeks', { n: p.weeksLeft })}`
                : t('progPace', { n: p.recentNew })}
          </p>
        </div>
      </div>

      <dl className="progress-facts">
        <div>
          <dt>{t('progAvg')}</dt>
          <dd>{p.avg !== undefined ? pct(p.avg) : '–'}</dd>
        </div>
        <div>
          <dt>{t('studyWeek')}</dt>
          <dd>{fmtDuration(weekSec, lang)}</dd>
        </div>
        <div>
          <dt>{t('progMocks')}</dt>
          <dd>
            {p.mocks}
            {p.lastMock && (
              <Link className="small" to={`/mock/${p.lastMock.mock.id}`}>
                {p.lastMock.grade ? `${p.lastMock.grade} · ` : ''}
                {p.lastMock.total}/120
              </Link>
            )}
          </dd>
        </div>
      </dl>

      <div className="chart-legend small">
        <span>
          <i className="share-key solid" /> {t('progSolid')}
        </span>
        <span>
          <i className="share-key shaky" /> {t('progShaky')}
        </span>
        <span>
          <i className="share-key ungraded" /> {t('progUngraded')}
        </span>
        <span>
          <i className="share-key" /> {t('progLeft')}
        </span>
      </div>

      <div className="share-list">
        {p.topics.map(({ topic, share }) => (
          <ShareRow key={topic.id} to={`/library?view=question&topic=${topic.id}`} name={topic.name[lang]} share={share} />
        ))}
      </div>
      {harj && (
        <div className="share-list basics">
          <ShareRow to="/library?group=harj" name={t('groupHarj')} share={p.practice} />
        </div>
      )}
    </section>
  )
}

const PARTS = ['solid', 'shaky', 'ungraded'] as const

function ShareRow({ to, name, share }: { to: string; name: string; share: Share }) {
  const { t } = useT()
  const left = share.total - doneOf(share)
  const words = `${t('progSolid')} ${share.solid} · ${t('progShaky')} ${share.shaky}${share.ungraded ? ` · ${t('progUngraded')} ${share.ungraded}` : ''} · ${t('progLeft')} ${left}`
  return (
    <Link to={to} className="share-row" title={words} aria-label={`${name}: ${words}`}>
      <span className="share-name">{name}</span>
      <span className="share-num small muted">
        {doneOf(share)}/{share.total}
      </span>
      <span className="share-bar" aria-hidden>
        <span>
          {PARTS.map((k) => share[k] > 0 && <i key={k} className={k} style={{ flexGrow: share[k] }} />)}
          {left > 0 && <i style={{ flexGrow: left }} />}
        </span>
      </span>
    </Link>
  )
}

/** Solid and shaky answers as two arcs of one ring; the figure in the middle is the part done. */
function Ring({ share, label }: { share: Share; label: string }) {
  let start = 0
  return (
    <svg className="progress-ring" viewBox="0 0 120 120" role="img" aria-label={label}>
      <circle className="track" cx="60" cy="60" r="51" />
      <g transform="rotate(-90 60 60)">
        {PARTS.map((k) => {
          const len = share.total ? (share[k] / share.total) * 100 : 0
          const from = start
          start += len
          return len > 0 && <circle key={k} className={k} cx="60" cy="60" r="51" pathLength={100} style={{ '--len': len } as CSSProperties} strokeDashoffset={-from} />
        })}
      </g>
      <text x="60" y="69" textAnchor="middle">
        {pct(share.total ? doneOf(share) / share.total : 0)}
      </text>
    </svg>
  )
}
