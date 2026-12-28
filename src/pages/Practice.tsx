import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { allQuestions, findQuestion, loadExam, useExam, type Exam, type Question } from '../data'
import { useT } from '../i18n'
import { actions, attemptScore, getDb, getSettings, uid, useDb, useSettings, type Attempt } from '../store'
import AnswerEditor, { type AnswerEditorHandle } from '../components/AnswerEditor'
import GradeCard, { PartsTable } from '../components/GradeCard'
import HvpPanel from '../components/HvpPanel'
import HintPanel from '../components/HintPanel'
import { BookPage } from '../components/BookPage'
import { BookFileCard, BookPieces } from '../components/BookPieces'
import { BOOKS, exerciseName, similarSolved } from '../lib/book'
import { useBookFile } from '../lib/bookFile'
import { printedQuestion } from '../lib/printed'
import { SimLinkRow } from '../components/SimLinks'
import { getQueue, reviewUrl, wrongItem } from '../lib/review'
import Icon, { Chev } from '../components/Icon'
import { Clock, Crumb, ErrorBox, ExamHtml, Loading, TopicChips, examTitle, partLabel } from '../components/ui'
import { answerHtmlToText } from '../lib/answer'
import { RestButton, RestOverlay } from '../components/Rest'
import { applyKey, composeAnswer, isKeyed, keyResult, scoreChoices } from '../lib/compose'
import { countBlanks, countChoices, countFilled, NO_FIELDS, type FieldValues } from '../lib/fields'
import { gatherPictures } from '../lib/images'
import { gradeAnswer } from '../lib/deepseek'
import { fmtClock, fmtDate } from '../lib/format'
import { useAnswerClock } from '../lib/answerClock'
import { cut } from '../lib/studylog'
import type { FromLibrary, Returning } from '../lib/libraryReturn'
import { topicName } from '../topics'
import { isBook, subjectOf } from '../subjects'

export default function Practice() {
  const { examId, num } = useParams()
  const { data: exam, error } = useExam(examId)
  if (error) return <ErrorBox error={error} />
  if (!exam) return <Loading />
  const q = findQuestion(exam, Number(num))
  if (!q) return <ErrorBox error={`#${num}`} />
  return <PracticeView key={q.id} exam={exam} q={q} />
}

/** Shared by practice and mock: grade one attempt and store the result. */
export async function runGrading(attempt: Attempt, q: Question) {
  const exam = await loadExam(attempt.examId)
  const settings = getSettings()
  const printed = await printedQuestion(q, settings)
  const pictures = { ...(await gatherPictures(q.html, attempt.answerHtml, !!settings.visionModel.trim())), ...printed?.pictures }
  const aiGrade = await gradeAnswer(settings, {
    subject: exam.subject,
    keyed: scoreChoices(q, attempt.choices)?.parts,
    questionTitle: exam.book ? `${BOOKS[exam.subject === 'calc' ? 'calc' : 'bop'].name}, exercise ${q.number} of ${exam.label}` : `${q.number}. ${q.title}`,
    questionMd: printed?.md ?? q.md,
    maxPoints: q.points,
    // re-derived so that screenshots carry the same numbers as the pictures sent along
    answerText: attempt.answerHtml ? answerHtmlToText(attempt.answerHtml) : attempt.answerText,
    pictures,
    hvp: printed
      ? printed.answer
        ? { text: printed.answer, general: '', source: 'answer', preliminary: false }
        : null
      : q.hvp && exam.hvp
        ? { text: q.hvp.text, general: exam.hvp.generalText, source: exam.hvp.kind, preliminary: exam.hvp.status === 'preliminary' }
        : null,
    similar: similarSolved(exam, q),
  })
  const grade = applyKey(aiGrade, q, attempt.choices)
  actions.updateAttempt(attempt.id, { grade })
  return grade
}

function PracticeView({ exam, q }: { exam: Exam; q: Question }) {
  const { t, lang } = useT()
  const [settings] = useSettings()
  const db = useDb()
  const navigate = useNavigate()
  const editor = useRef<AnswerEditorHandle>(null)

  const draft = getDb().drafts[q.id]
  const initialHtml = useRef(draft?.html ?? '').current
  const [html, setHtml] = useState(initialHtml)
  const [elapsed, setElapsed] = useState(draft?.elapsedSec ?? 0)
  const elapsedRef = useRef(elapsed)
  const startedAt = useRef(Date.now() - (draft?.elapsedSec ?? 0) * 1000)
  // Seconds of the clock that are not in the study log: a draft from before the log has all of them.
  const unlogged = useRef(draft ? (draft.unloggedSec ?? draft.elapsedSec ?? 0) : 0)

  // Break: the clock stands still and the question is covered.
  const [restSince, setRestSince] = useState<number>()
  const restBtn = useRef<HTMLButtonElement>(null)
  const resting = useRef(false)
  resting.current = restSince !== undefined
  /** Persist the elapsed time with the draft, if there is one. */
  const keep = () => {
    const d = getDb().drafts[q.id]
    if (d) actions.saveDraft(q.id, { ...d, elapsedSec: elapsedRef.current, unloggedSec: unlogged.current })
  }
  const rest = () => {
    keep()
    cut()
    setRestSince(Date.now())
  }

  const waiting = useAnswerClock({
    kind: 'q',
    ref: q.id,
    subject: subjectOf(q.id),
    count: (sec) => {
      elapsedRef.current = Math.max(0, elapsedRef.current + sec)
      setElapsed(elapsedRef.current)
      if (sec !== 1) keep()
    },
    paused: () => resting.current,
    keep,
  })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => keep, [q.id])

  // Answer fields in the question text. The refs keep editor and fields from saving stale halves.
  const nBlanks = useMemo(() => countBlanks(q.html), [q.html])
  const nChoices = useMemo(() => countChoices(q.html), [q.html])
  const nFields = nBlanks + nChoices
  const [fields, setFields] = useState<FieldValues>({ blanks: draft?.blanks ?? [], choices: draft?.choices ?? [] })
  const work = useRef({ html: initialHtml, fields })
  const filled = countFilled(fields)
  // Nothing but choices with an official key: no text to write (unless an old draft has some).
  const keyed = useMemo(() => isKeyed(q), [q])
  const showEditor = !keyed || !!initialHtml
  const save = (patch: Partial<typeof work.current>) => {
    work.current = { ...work.current, ...patch }
    const { html: h, fields: f } = work.current
    setHtml(h)
    setFields(f)
    const text = answerHtmlToText(composeAnswer(q, f, h))
    if (!text && !getDb().drafts[q.id]) return
    actions.saveDraft(q.id, {
      html: h,
      text,
      updatedAt: Date.now(),
      elapsedSec: elapsedRef.current,
      unloggedSec: unlogged.current,
      ...(nBlanks ? { blanks: f.blanks } : {}),
      ...(nChoices ? { choices: f.choices } : {}),
    })
  }
  const onChange = (h: string) => save({ html: h })
  const reset = () => {
    editor.current?.setValue('')
    work.current = { html: '', fields: NO_FIELDS }
    setHtml('')
    setFields(NO_FIELDS)
    actions.clearDraft(q.id)
  }

  const attempts = useMemo(
    () => db.attempts.filter((a) => a.questionId === q.id).sort((a, b) => b.submittedAt - a.submittedAt),
    [db.attempts, q.id],
  )
  const [openId, setOpenId] = useState<string | null>(attempts[0]?.id ?? null)
  const [grading, setGrading] = useState<string | null>(null)
  const [gradeError, setGradeError] = useState<{ id: string; msg: string } | null>(null)
  const [emptyWarn, setEmptyWarn] = useState(false)

  const hasKey = !!settings.apiKey.trim()
  const file = useBookFile()
  const bookOf = isBook(exam.subject) ? exam.subject : 'bop'
  const fav = db.favorites.includes(q.id)
  const wrong = useMemo(() => wrongItem(db, q.id), [db, q.id])
  // Review mode: prev/next walk the frozen wrong-answer queue instead of the exam.
  const [params] = useSearchParams()
  const queue = useMemo(() => (params.get('review') ? getQueue() : []), [params])
  const qpos = queue.indexOf(q.id)
  const inReview = qpos >= 0

  const doGrade = async (a: Attempt) => {
    setGrading(a.id)
    setGradeError(null)
    try {
      await runGrading(a, q)
    } catch (e) {
      setGradeError({ id: a.id, msg: String((e as Error).message || e) })
    } finally {
      setGrading(null)
    }
  }

  const submit = () => {
    const full = composeAnswer(q, fields, html)
    const text = answerHtmlToText(full)
    if (!text) {
      setEmptyWarn(true)
      return
    }
    setEmptyWarn(false)
    // the seconds so far belong to this answer: the next ones start a new span
    cut()
    const a: Attempt = {
      id: uid(),
      questionId: q.id,
      examId: exam.id,
      mode: 'practice',
      startedAt: startedAt.current,
      submittedAt: Date.now(),
      durationSec: elapsedRef.current,
      unloggedSec: unlogged.current,
      answerHtml: full,
      answerText: text,
      maxPoints: q.points,
      hintsUsed: getDb().hints[q.id]?.list.length || undefined,
      ...keyResult(q, fields.choices, exam.hvp?.kind),
    }
    actions.addAttempt(a)
    actions.clearHints(q.id)
    reset()
    elapsedRef.current = 0
    unlogged.current = 0
    setElapsed(0)
    startedAt.current = Date.now()
    setOpenId(a.id)
    if (hasKey && !a.grade) doGrade(a)
  }

  // opened from the library: the way back leads to that list, with its filters
  const from = useLocation().state as (FromLibrary & { /** opened from a simulation: its address */ sim?: string }) | null
  const library = inReview ? undefined : from?.library
  const inHarj = new URLSearchParams(library).get('group') === 'harj'
  const picked = new URLSearchParams(library).get('topic')?.split(',').filter(Boolean) ?? []

  // prev / next within the exam, the review queue or the library list
  const listed = library !== undefined && !!from?.ids?.includes(q.id)
  const list = listed ? from!.ids! : allQuestions(exam).map((x) => x.id)
  const idx = list.indexOf(q.id)
  const prevId = inReview ? queue[qpos - 1] : list[idx - 1]
  const nextId = inReview ? queue[qpos + 1] : list[idx + 1]
  const go = (id?: string) => {
    if (!id) return
    if (inReview) navigate(reviewUrl(id))
    else navigate(`/practice/${id.slice(0, id.lastIndexOf('-'))}/${id.slice(id.lastIndexOf('-') + 1)}`, { state: from })
  }

  return (
    <div className="practice">
      <div className="practice-bar">
        {from?.sim ? (
          <Crumb to={from.sim}>{t('simBack')}</Crumb>
        ) : inReview ? (
          <Crumb to="/review">{t('reviewTitle')}</Crumb>
        ) : library !== undefined ? (
          <span>
            <Crumb to={`/library${library}`} state={{ returning: true } satisfies Returning}>
              {t(inHarj && !picked.length ? 'groupHarj' : 'navLibrary')}
              {picked.length > 0 && ` · ${topicName(picked[0], lang)}${picked.length > 1 ? ` +${picked.length - 1}` : ''}`}
            </Crumb>
            {listed && (
              <span className="muted small">
                {' '}
                {idx + 1}/{list.length}
              </span>
            )}
          </span>
        ) : (
          <Crumb to={`/exam/${exam.id}`}>{exam.practice || exam.book ? exam.label : examTitle(exam, t, lang)}</Crumb>
        )}
        <div className="practice-bar-right">
          {inReview && <span className="pill pill-review">{t('reviewQueuePos', { i: qpos + 1, n: queue.length })}</span>}
          <Clock sec={elapsed + waiting} className={waiting ? 'timer waiting' : 'timer'} title={t('elapsed')} />
          <RestButton buttonRef={restBtn} onClick={rest} />
          <RestOverlay since={restSince} source={restBtn} clock={t('restPractice', { c: fmtClock(elapsed) })} onResume={() => setRestSince(undefined)} />
          <button className={`icon-btn ${fav ? 'on' : ''}`} onClick={() => actions.toggleFavorite(q.id)} title={fav ? t('unfavorite') : t('favorite')} aria-pressed={fav}>
            <Icon name="star" fill={fav} />
          </button>
          <span className="btn-pair">
            <button disabled={!prevId} onClick={() => go(prevId)}>
              <Icon name="left" /> {t('prev')}
            </button>
            <button disabled={!nextId} onClick={() => go(nextId)}>
              {t('next')} <Icon name="right" />
            </button>
          </span>
        </div>
      </div>

      <div className="practice-grid">
        <article className="card question-card">
          <div className="q-meta">
            {library !== undefined && <Link to={`/exam/${exam.id}`}>{examTitle(exam, t, lang)}</Link>}
            {q.theory && (
              <BookPage book={bookOf} page={q.theory.page} title={`${q.theory.code} ${q.theory.title}`} label={(n) => t('bookTheory', { s: q.theory!.code, n })} />
            )}
            {q.page ? <BookPage book={bookOf} page={q.page} /> : <span className="pill">{partLabel(q.part, t)}</span>}
            <span className="muted">{t('maxPoints', { n: q.points })}</span>
            <TopicChips topics={q.topics} small />
            {wrong && (
              <Link to="/review" className="pill pill-warn" title={t('reviewLastHint')}>
                {t('reviewPill', { s: `${wrong.lastScore}/${wrong.max}` })}
              </Link>
            )}
          </div>
          <h1 className="q-title">
            {exam.book ? (
              t('bookExercise', { n: exerciseName(exam.book, q.number) })
            ) : (
              <>
                <span className="q-num">{q.number}.</span> <span dangerouslySetInnerHTML={{ __html: q.titleHtml }} />
              </>
            )}
          </h1>
          {q.places &&
            (file ? (
              <div className="book-paper">
                <BookPieces places={q.places} label={t('bookExercise', { n: exam.book ? exerciseName(exam.book, q.number) : q.number })} />
              </div>
            ) : (
              file === null && <BookFileCard />
            ))}
          <ExamHtml html={q.html} fields={nFields ? { values: fields, onChange: (f) => save({ fields: f }), numbers: q.choices?.map((c) => c.n) } : undefined} />
          <SimLinkRow questionId={q.id} />
        </article>

        <div className="answer-col">
          <section className="card answer-card">
            <div className="answer-head">
              <h2 id="answer-label">{t('yourAnswer')}</h2>
              {(html || filled > 0) && (
                <button
                  className="btn ghost small"
                  onClick={() => {
                    if (confirm(t('clearConfirm'))) reset()
                  }}
                >
                  {t('clearAnswer')}
                </button>
              )}
            </div>
            {nFields > 0 && <FieldNote filled={filled} blanks={nBlanks} choices={nChoices} only={!showEditor} />}
            {showEditor && (
              <>
                <AnswerEditor ref={editor} initialHtml={initialHtml} onChange={onChange} label="answer-label" />
                <p className="muted small hint">{t('editorHint')}</p>
              </>
            )}
            {emptyWarn && <p className="warn small">{t('emptyAnswer')}</p>}
            <HintPanel key={`${q.id}:${attempts.length}`} q={q} hasKey={hasKey} answerHtml={() => composeAnswer(q, fields, html)} />
            <div className="answer-actions">
              <button className="btn primary" onClick={submit} disabled={!!grading}>
                {keyed ? t(exam.practice ? 'submitKeyedOwn' : 'submitKeyed') : hasKey ? t('submitGrade') : t('submitNoKey')}
              </button>
              {!hasKey && !keyed && (
                <span className="muted small">
                  {t('needKey')} <Link to="/settings">{t('goSettings')}</Link>
                </span>
              )}
            </div>
          </section>

          <HvpPanel exam={exam} q={q} spoiler={attempts.length === 0} />

          {attempts.length > 0 && (
            <section className="attempts">
              <h3>{t('attempts')}</h3>
              {attempts.map((a, i) => (
                <AttemptItem
                  key={a.id}
                  a={a}
                  n={attempts.length - i}
                  open={openId === a.id}
                  onToggle={() => setOpenId(openId === a.id ? null : a.id)}
                  grading={grading === a.id}
                  error={gradeError?.id === a.id ? gradeError.msg : undefined}
                  onGrade={hasKey ? () => doGrade(a) : undefined}
                  lang={lang}
                />
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

/** How many of the fields in the question are answered; a thin bar shows it at a glance. */
export function FieldNote({ filled, blanks, choices, only }: { filled: number; blanks: number; choices: number; only: boolean }) {
  const { t } = useT()
  const m = blanks + choices
  return (
    <div className="blank-note">
      <p className="muted small">{t(only ? 'choiceOnlyNote' : choices ? 'fieldNote' : 'blankNote', { n: filled, m })}</p>
      <div className="field-progress" role="progressbar" aria-valuemin={0} aria-valuemax={m} aria-valuenow={filled}>
        <span style={{ transform: `scaleX(${m ? filled / m : 0})` }} />
      </div>
    </div>
  )
}

export function AttemptItem({
  a,
  n,
  open,
  onToggle,
  grading,
  error,
  onGrade,
  lang,
  label,
}: {
  label?: string
  a: Attempt
  n: number
  open: boolean
  onToggle: () => void
  grading: boolean
  error?: string
  onGrade?: () => void
  lang: 'zh' | 'fi' | 'en'
}) {
  const { t } = useT()
  const score = attemptScore(a)
  const [manual, setManual] = useState<string>(a.manualScore?.toString() ?? '')
  return (
    <div className={`card attempt ${open ? 'open' : ''}`}>
      <button className="attempt-head" onClick={onToggle} aria-expanded={open}>
        <span className="attempt-n">{label ?? t('attemptN', { n })}</span>
        <span className="muted small">
          {fmtDate(a.submittedAt, lang)} · <Clock sec={a.durationSec} />
          {!!a.hintsUsed && (
            <>
              {' '}
              · <Icon name="bulb" /> {a.hintsUsed}
            </>
          )}
          {a.mode === 'mock' && !label ? ` · ${t('modeMock')}` : ''}
        </span>
        <span className="attempt-score">
          {grading ? <span className="spinner" aria-label={t('grading')} /> : score !== undefined ? `${score}/${a.maxPoints}` : t('notGraded')}
        </span>
        <Chev />
      </button>
      {open && (
        <div className="attempt-body">
          <div className="answer-readonly rich-answer" dangerouslySetInnerHTML={{ __html: a.answerHtml }} />
          {grading && <p className="muted grading-line"><span className="spinner" /> {t('grading')}</p>}
          {error && (
            <p className="warn small">
              {t('gradeFailed')}: {error}{' '}
              {onGrade && (
                <button className="btn ghost small" onClick={onGrade}>
                  {t('retry')}
                </button>
              )}
            </p>
          )}
          {!a.grade && a.keyed && (
            <section className="card grade-card keyed-card">
              <div className="eyebrow">
                {t('keyPart', { s: `${a.keyed.reduce((s, p) => s + p.score, 0)}/${a.keyed.reduce((s, p) => s + p.max, 0)}` })}
              </div>
              <PartsTable parts={a.keyed} />
              <p className="muted small">{t('keyPartNote')}</p>
            </section>
          )}
          {a.grade && <GradeCard grade={a.grade} onRegrade={onGrade && !grading ? onGrade : undefined} />}
          {!a.grade && !grading && !error && onGrade && (
            <button className="btn" onClick={onGrade}>
              {t('submitGrade')}
            </button>
          )}
          <div className="manual-score">
            <label>
              {t('manualScore')}
              <input
                type="number"
                min={0}
                max={a.maxPoints}
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                placeholder={a.grade ? String(a.grade.score) : '–'}
              />
              <span className="muted">/ {a.maxPoints}</span>
            </label>
            <button
              className="btn ghost small"
              onClick={() => {
                const v = manual.trim() === '' ? undefined : Math.max(0, Math.min(a.maxPoints, Math.round(Number(manual))))
                actions.updateAttempt(a.id, { manualScore: v })
                setManual(v?.toString() ?? '')
              }}
            >
              {t('saveScore')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
