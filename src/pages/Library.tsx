import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom'
import type { ExamMeta, QuestionMeta } from '../data'
import { isBook, LEVELS, PARTS, pickGroup, useSubject, subjectOf, useSubjectIndex } from '../subjects'
import { useT } from '../i18n'
import { placeIn, rememberPlace, shownIn, type FromLibrary, type Returning } from '../lib/libraryReturn'
import { BookCredit } from '../components/BookPage'
import { BookFileCard, BookFileLine } from '../components/BookPieces'
import { exerciseName, pageLabel } from '../lib/book'
import { useBookFile } from '../lib/bookFile'
import { SIM_ON } from '../sim/catalogue'
import { topicsOf } from '../topics'
import { questionStatus, statusTone, useDb } from '../store'
import Icon, { Chev } from '../components/Icon'
import { Clock, Collapsible, ErrorBox, Loading, Segmented, StatusBadge, TopicChips, examTitle, partLabel } from '../components/ui'

/** So many rows at a time: Calculus alone has over 8000. */
const STEP = 400

type Status = 'all' | 'new' | 'done' | 'weak' | 'fav'

export default function Library() {
  const { data: all, error } = useSubjectIndex()
  const subject = useSubject()
  const { t, lang } = useT()
  const db = useDb()
  const file = useBookFile()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()

  // physics has two groups of questions, the past exams and the basic exercises; the simulations have a page of their own
  const book = isBook(subject)
  const hasPractice = !!all?.exams.some((e) => e.practice)
  const harj = hasPractice && params.get('group') === 'harj'
  const index = useMemo(() => all && pickGroup(all, harj), [all, harj])
  const allTopics = topicsOf(subject).filter((tp) => index?.questions.some((x) => x.topics.includes(tp.id)))

  const view = (params.get('view') as 'exam' | 'question') || 'exam'
  const topics = params.get('topic')?.split(',').filter(Boolean) ?? []
  const year = params.get('year') ?? ''
  const part = params.get('part') ?? ''
  const status = (params.get('status') as Status) || 'all'
  const q = params.get('q') ?? ''
  const filtered = topics.length > 0 || !!year || !!part || status !== 'all' || !!q

  // Coming back (our link or the browser's button): return to the row that was opened.
  const location = useLocation()
  const back = useNavigationType() === 'POP' || !!(location.state as Returning | null)?.returning
  const ready = !!index
  useEffect(() => {
    const y = back && ready ? placeIn(location.search) : undefined
    if (y === undefined) return
    const id = requestAnimationFrame(() => window.scrollTo(0, y)) // after the scroll to the top on a new page
    return () => cancelAnimationFrame(id)
    // only on arrival, not when a filter changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  const setParam = (k: string, v: string, more: Record<string, string> = {}) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries({ ...more, [k]: v })) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }
  const toggleTopic = (id: string) => {
    const s = new Set(topics)
    s.has(id) ? s.delete(id) : s.add(id)
    setParam('topic', [...s].join(','), { view: 'question' })
  }

  // a new filter starts again from the top; on the way back the row that was opened has to be there
  const [shown, setShown] = useState(() => (back ? Math.max(STEP, shownIn(location.search)) : STEP))
  const filterKey = params.toString()
  const firstKey = useRef(filterKey)
  useEffect(() => {
    if (firstKey.current !== filterKey) setShown(STEP)
    firstKey.current = filterKey
  }, [filterKey])

  const examById = useMemo(() => Object.fromEntries((index?.exams ?? []).map((e) => [e.id, e])), [index])

  const questions = useMemo(() => {
    if (!index) return []
    const needle = q.trim().toLowerCase()
    return index.questions.filter((x) => {
      if (topics.length && !topics.some((tp) => x.topics.includes(tp))) return false
      if (year && String(examById[x.examId]?.year) !== year) return false
      if (part && x.part !== part) return false
      if (needle && !x.title.toLowerCase().includes(needle)) {
        const section = examById[x.examId]?.book
        if (!section || !exerciseName(section, x.number).toLowerCase().startsWith(needle)) return false
      }
      if (status !== 'all') {
        const st = questionStatus(db, x.id, x.points)
        const tone = statusTone(st)
        if (status === 'new' && tone !== 'new') return false
        if (status === 'done' && tone === 'new') return false
        if (status === 'weak' && tone !== 'weak') return false
        if (status === 'fav' && !db.favorites.includes(x.id)) return false
      }
      return true
    })
  }, [index, examById, topics, year, part, q, status, db])

  if (error) return <ErrorBox error={error} />
  if (!index) return <Loading />

  const ids = questions.map((x) => x.id)
  const years = [...new Set(index.exams.map((e) => e.year))]
  const topicCounts = Object.fromEntries(allTopics.map((tp) => [tp.id, index.questions.filter((x) => x.topics.includes(tp.id)).length]))

  return (
    <div className="library">
      <header className="page-head">
        <div>
          <h1>{t('libTitle')}</h1>
          <p className="muted">{t(harj ? 'harjSub' : subject === 'calc' ? 'calcSub' : book ? 'bookSub' : subject === 'fy' ? 'homeSubFy' : 'homeSub')}</p>
        </div>
        <div className="head-actions lib-switches">
          {hasPractice && (
            <Segmented
              value={harj ? 'harj' : 'yo'}
              onChange={(g: 'yo' | 'harj' | 'sim') =>
                g === 'sim' ? navigate('/sim') : setParams({ ...(g === 'harj' ? { group: g } : {}), ...(view === 'question' ? { view } : {}) }, { replace: true })
              }
              options={[
                { value: 'yo', label: t('groupYo') },
                { value: 'harj', label: t('groupHarj') },
                ...(SIM_ON ? [{ value: 'sim' as const, label: t('groupSim') }] : []),
              ]}
            />
          )}
          <Segmented
            value={view}
            onChange={(v) => setParam('view', v === 'exam' ? '' : v)}
            options={[
              { value: 'exam', label: t(harj ? 'bySet' : book ? 'bySection' : 'byExam') },
              { value: 'question', label: t('byQuestion') },
            ]}
          />
        </div>
      </header>

      <div className="filters card">
        <div className="filter-row">
          <span className="filter-label">{t('filterTopic')}</span>
          <div className="topic-filter">
            {allTopics.map((tp) => (
              <button
                key={tp.id}
                className={`chip chip-btn ${topics.includes(tp.id) ? 'on' : ''}`}
                style={{ '--hue': tp.hue } as React.CSSProperties}
                onClick={() => toggleTopic(tp.id)}
                aria-pressed={topics.includes(tp.id)}
              >
                {tp.name[lang]} <span className="count">{topicCounts[tp.id]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="filter-row compact">
          {!harj && !book && (
            <label>
              <span className="filter-label">{t('filterYear')}</span>
              <select value={year} onChange={(e) => setParam('year', e.target.value)}>
                <option value="">{t('all')}</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            <span className="filter-label">{t(harj ? 'filterLevel' : book ? 'filterSolution' : 'filterPart')}</span>
            <select value={part} onChange={(e) => setParam('part', e.target.value)}>
              <option value="">{t('all')}</option>
              {(harj ? LEVELS : PARTS[subject]).map((p) => (
                <option key={p} value={p}>
                  {partLabel(p, t)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="filter-label">{t('filterStatus')}</span>
            <select value={status} onChange={(e) => setParam('status', e.target.value === 'all' ? '' : e.target.value)}>
              <option value="all">{t('all')}</option>
              <option value="new">{t('statusNew')}</option>
              <option value="done">{t('statusDone')}</option>
              <option value="weak">{t('statusWeak')}</option>
              <option value="fav">{t('statusFav')}</option>
            </select>
          </label>
          <span className="search">
            <Icon name="search" />
            <input type="search" placeholder={t('search')} aria-label={t('search')} value={q} onChange={(e) => setParam('q', e.target.value)} />
          </span>
          {filtered && (
            <button className="btn ghost small" onClick={() => setParams({ ...(harj ? { group: 'harj' } : {}), ...(view === 'question' ? { view } : {}) }, { replace: true })}>
              {t('clearFilters')}
            </button>
          )}
        </div>
      </div>

      {view === 'question' || filtered ? (
        <>
          <p className="muted small">
            {questions.length} {t('results')}
          </p>
          {questions.length === 0 ? (
            <p className="muted">{t('noResults')}</p>
          ) : (
            <div className="qlist card">
              {questions.slice(0, shown).map((x) => (
                <QuestionRow key={x.id} x={x} ids={ids} shown={shown} examLabel={examTitle(examById[x.examId], t, lang)} fav={db.favorites.includes(x.id)} />
              ))}
            </div>
          )}
          {questions.length > shown && (
            <button className="btn show-more" onClick={() => setShown(shown + STEP)}>
              {t('showMore', { n: Math.min(STEP, questions.length - shown) })}
            </button>
          )}
        </>
      ) : harj || book ? (
        <>
          {subject === 'calc' && file === null && <BookFileCard />}
          <PracticeSets sets={index.exams} questions={index.questions} fold={subject === 'calc'} />
          {book && <BookCredit book={subject} />}
          {subject === 'calc' && <BookFileLine />}
        </>
      ) : (
        <div className="exam-grid">
          {index.exams.map((e) => {
            const qs = index.questions.filter((x) => x.examId === e.id)
            const statuses = qs.map((x) => questionStatus(db, x.id, x.points))
            const doneN = statuses.filter((s) => s.attempts > 0).length
            return (
              <Link key={e.id} to={`/exam/${e.id}`} className="card exam-card">
                <div className="exam-card-head">
                  <span className="exam-year">{e.year}</span>
                  <span className={`season season-${e.season}`}>{e.season === 'kevat' ? t('kevat') : t('syksy')}</span>
                </div>
                <div className="dots" aria-label={`${doneN}/${qs.length}`}>
                  {qs.map((x, i) => (
                    <span key={x.id} className={`dot tone-${statusTone(statuses[i])}`} title={`${x.number}. ${x.title}`} />
                  ))}
                </div>
                <div className="exam-card-foot">
                  <span className="muted small">
                    {doneN}/{qs.length} {t('questions')}
                  </span>
                  {e.date && <span className="muted small">{e.date}</span>}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

function group<T>(list: T[], keyOf: (x: T) => string) {
  const map = new Map<string, T[]>()
  for (const x of list) {
    const own = map.get(keyOf(x))
    if (own) own.push(x)
    else map.set(keyOf(x), [x])
  }
  return map
}

/**
 * The practice sets under the course module they belong to, and the sections of a book under their chapter.
 * `fold`: only the chapter of the last answer is open, the others are a click away.
 */
function PracticeSets({ sets, questions, fold }: { sets: ExamMeta[]; questions: QuestionMeta[]; fold?: boolean }) {
  const db = useDb()
  const { t } = useT()
  const moduleOf = (e: ExamMeta) => e.practice?.moduleTitle ?? (e.book ? `${e.book.kind && /^[A-Z]/.test(e.book.code) ? '' : `${e.book.chapter} `}${e.book.chapterTitle}` : '')
  const modules = useMemo(() => {
    const bySet = group(questions, (x) => x.examId)
    return [...group(sets, moduleOf)].map(([name, own]) => ({ name, sets: own.map((e) => ({ e, qs: bySet.get(e.id) ?? [] })) }))
  }, [sets, questions])
  const answered = useMemo(() => new Set(db.attempts.map((a) => a.questionId)), [db.attempts])
  const last = useMemo(() => {
    const ids = new Set(sets.map((e) => e.id))
    return db.attempts.reduce<(typeof db.attempts)[number] | undefined>((a, b) => (ids.has(b.examId) && !(a && a.submittedAt >= b.submittedAt) ? b : a), undefined)?.examId
  }, [db.attempts, sets])
  const open = modules.find((m) => m.sets.some(({ e }) => e.id === last)) ?? modules[0]

  return (
    <>
      {modules.map((m) => {
        const grid = (
          <div className="exam-grid">
            {m.sets.map(({ e, qs }) => {
              const statuses = qs.map((x) => questionStatus(db, x.id, x.points))
              const doneN = statuses.filter((s) => s.attempts > 0).length
              const head = (e.practice ?? e.book)!
              return (
                <Link key={e.id} to={`/exam/${e.id}`} className="card exam-card set-card">
                  <div className="set-head">
                    <span className="set-code">{head.code}</span>
                    <strong>{head.title}</strong>
                  </div>
                  <div className="dots" aria-label={`${doneN}/${qs.length}`}>
                    {qs.map((x, i) => (
                      <span key={x.id} className={`dot tone-${statusTone(statuses[i])}`} title={`${x.number}. ${x.title}`} />
                    ))}
                  </div>
                  <span className="muted small">
                    {doneN}/{qs.length} {t('questions')}
                    {e.book && ` · ${t('bookPage', { n: pageLabel(e.book.exercisePage, e.book.kind ? 'calc' : 'bop') })}`}
                  </span>
                </Link>
              )
            })}
          </div>
        )
        if (!fold)
          return (
            <section key={m.name} className="part-section">
              <h2>{m.name}</h2>
              {grid}
            </section>
          )
        const all = m.sets.flatMap(({ qs }) => qs)
        return (
          <section key={m.name} className="chapter-fold">
            <Collapsible
              defaultOpen={m === open}
              title={
                <>
                  <span className="chapter-name">{m.name}</span>
                  <span className="muted small chapter-count">
                    {all.filter((x) => answered.has(x.id)).length}/{all.length}
                  </span>
                </>
              }
            >
              {grid}
            </Collapsible>
          </section>
        )
      })}
    </>
  )
}

function QuestionRow({ x, ids, shown, examLabel, fav }: { x: QuestionMeta; ids: string[]; shown: number; examLabel: string; fav: boolean }) {
  const db = useDb()
  const { t } = useT()
  const { search } = useLocation()
  const st = questionStatus(db, x.id, x.points)
  return (
    <Link
      to={`/practice/${x.examId}/${x.number}`}
      state={{ library: search, ids } satisfies FromLibrary}
      onClick={() => rememberPlace(search, shown)}
      className="qrow"
    >
      <span className="qrow-exam muted small">{examLabel}</span>
      <span className="qrow-num">{x.number}</span>
      <span className="qrow-title">
        <span dangerouslySetInnerHTML={{ __html: x.titleHtml }} />
        {fav && <Icon name="star" fill />}
      </span>
      {x.page && <span className="muted small qrow-page">{t('bookPage', { n: pageLabel(x.page, subjectOf(x.id) === 'calc' ? 'calc' : 'bop') })}</span>}
      <TopicChips topics={x.topics} small />
      {st.timeSec > 0 && <Clock sec={st.timeSec} className="qrow-time muted small" title={t('totalTime')} />}
      <StatusBadge status={st} />
      <Chev />
    </Link>
  )
}
