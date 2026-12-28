import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useIndex } from '../data'
import { useT } from '../i18n'
import Coach from '../components/Coach'
import GradeForecast from '../components/GradeForecast'
import ProgressChart from '../components/ProgressChart'
import { ErrorBox, Loading, useNow } from '../components/ui'
import { fmtDuration, pct } from '../lib/format'
import { doneOf, subjectProgress, type GroupProgress, type Share, type SubjectProgress } from '../lib/progress'
import { updateSettings, useDb } from '../store'
import { isBook, SUBJECTS, SUBJECT_NAME, type BookSubject } from '../subjects'
import { subjectOfTopic } from '../topics'

/** The grades to expect and how far every subject is, side by side whatever the switch says, and a coach to ask what comes next. */
export default function Progress() {
  const { t } = useT()
  const { data: index, error } = useIndex()
  const db = useDb()
  const now = useNow(60000)
  // recompute once a minute at most
  const minute = Math.floor(now / 60000) * 60000
  const subjects = useMemo(() => (index ? SUBJECTS.map((s) => subjectProgress(index, db, s, minute)) : []), [index, db, minute])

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
          <GradeForecast index={index} now={minute} />
          <ProgressChart subjects={subjects} now={minute} />
          <div className="progress-subjects">
            {subjects.map((p) => (
              <div key={p.subject} className="progress-stack">
                {isBook(p.subject) ? <BookCard book={p.subject} g={p.exams} /> : <SubjectCard p={p} />}
                {p.practice && <BasicsCard g={p.practice} />}
              </div>
            ))}
          </div>
        </div>
        <Coach index={index} />
      </div>
    </div>
  )
}

function SubjectCard({ p }: { p: SubjectProgress }) {
  const { t, lang } = useT()
  return (
    <GroupCard
      className={p.subject}
      name={SUBJECT_NAME[p.subject][lang]}
      g={p.exams}
      done={t('progDone', { n: doneOf(p.exams.share), m: p.exams.share.total })}
      noPace={t('progNoPace')}
      library="/library?view=question"
    >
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
    </GroupCard>
  )
}

/** The basic exercises have figures of their own and count towards nothing else here. */
function BasicsCard({ g }: { g: GroupProgress }) {
  const { t } = useT()
  return (
    <GroupCard
      className="harj"
      name={t('groupHarj')}
      g={g}
      done={t('progBasicsDone', { n: doneOf(g.share), m: g.share.total })}
      noPace={t('progBasicsNoPace')}
      library="/library?group=harj&view=question"
    >
      <dt>{t('progSolid')}</dt>
      <dd>{g.share.solid}</dd>
    </GroupCard>
  )
}

/** A textbook by chapter: a subject of its own, and nothing of it is in the figures of maths. */
function BookCard({ book, g }: { book: BookSubject; g: GroupProgress }) {
  const { t, lang } = useT()
  return (
    <GroupCard
      className={book}
      name={SUBJECT_NAME[book][lang]}
      g={g}
      done={t('bookDone', { n: doneOf(g.share), m: g.share.total })}
      noPace={t('bookNoPace')}
      library="/library?view=question"
    >
      <dt>{t('progSolid')}</dt>
      <dd>{g.share.solid}</dd>
    </GroupCard>
  )
}

/** `children` is the third figure. */
function GroupCard({ className, name, g, done, noPace, library, children }: { className: string; name: string; g: GroupProgress; done: string; noPace: string; library: string; children: ReactNode }) {
  const { t, lang } = useT()
  return (
    <section className={`card progress-card ${className}`}>
      <div className="progress-top">
        <Ring share={g.share} label={`${name}: ${done}`} />
        <div>
          <h2>{name}</h2>
          <p>{done}</p>
          <p className="muted small">
            {g.recentNew === 0 ? noPace : `${t('progPace', { n: g.recentNew })}${g.weeksLeft ? ` ${t('progWeeks', { n: g.weeksLeft })}` : ''}`}
          </p>
        </div>
      </div>

      <dl className="progress-facts">
        <div>
          <dt>{t('progAvg')}</dt>
          <dd>{g.avg !== undefined ? pct(g.avg) : '–'}</dd>
        </div>
        <div>
          <dt>{t('studyWeek')}</dt>
          <dd>{fmtDuration(g.weekSec, lang)}</dd>
        </div>
        <div>{children}</div>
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
        {g.topics.map(({ topic, share }) => (
          <ShareRow key={topic.id} to={`${library}&topic=${topic.id}`} name={topic.name[lang]} share={share} />
        ))}
      </div>
    </section>
  )
}

const PARTS = ['solid', 'shaky', 'ungraded'] as const

function ShareRow({ to, name, share }: { to: string; name: string; share: Share }) {
  const { t } = useT()
  const left = share.total - doneOf(share)
  const words = `${t('progSolid')} ${share.solid} · ${t('progShaky')} ${share.shaky}${share.ungraded ? ` · ${t('progUngraded')} ${share.ungraded}` : ''} · ${t('progLeft')} ${left}`
  return (
    <Link to={to} onClick={() => updateSettings({ subject: subjectOfTopic(new URLSearchParams(to.split('?')[1]).get('topic') ?? '') })} className="share-row" title={words} aria-label={`${name}: ${words}`}>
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
