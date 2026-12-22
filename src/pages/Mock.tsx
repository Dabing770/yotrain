import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { allQuestions, useExam, type Exam, type Question } from '../data'
import { useT } from '../i18n'
import { actions, attemptScore, getDb, mockDuration, mockLeft, uid, useDb, useSettings, type Attempt, type Mock as MockT } from '../store'
import AnswerEditor from '../components/AnswerEditor'
import { Clock, Crumb, ErrorBox, ExamHtml, Loading, ScoreRing, examTitle, partLabel, useNow } from '../components/ui'
import { answerHtmlToText } from '../lib/answer'
import { composeAnswer, isKeyed, keyResult } from '../lib/compose'
import { countBlanks, countChoices, countFilled, type FieldValues } from '../lib/fields'
import { SUBJECT_NAME, subjectOf } from '../subjects'
import { fmtClock, fmtDate, fmtDuration } from '../lib/format'
import { useAnswerClock } from '../lib/answerClock'
import { undecided } from '../lib/away'
import { cut } from '../lib/studylog'
import { runGrading, AttemptItem, FieldNote } from './Practice'
import { RestButton, RestOverlay } from '../components/Rest'
import HvpPanel from '../components/HvpPanel'
import { GradeScale } from '../components/GradeBadge'

export default function Mock() {
  const { mockId } = useParams()
  const db = useDb()
  const mock = db.mocks.find((m) => m.id === mockId)
  const { data: exam, error } = useExam(mock?.examId)
  if (!mock) return <ErrorBox error="Mock not found" />
  if (error) return <ErrorBox error={error} />
  if (!exam) return <Loading />
  return mock.submittedAt ? <MockResult mock={mock} exam={exam} /> : <MockRunning mock={mock} exam={exam} />
}

const answered = (m: MockT, qid: string) => !!m.answers[qid]?.text.trim()

function MockRunning({ mock, exam }: { mock: MockT; exam: Exam }) {
  const { t, lang } = useT()
  const navigate = useNavigate()
  const now = useNow(1000)
  const [current, setCurrent] = useState<string>(exam.parts[0].questions[0].id)
  const [warning, setWarning] = useState<string | null>(null)
  const q = allQuestions(exam).find((x) => x.id === current)!
  const left = mockLeft(mock, now)
  const restBtn = useRef<HTMLButtonElement>(null)
  const paused = useRef(false)
  paused.current = !!mock.pausedAt
  const aLocked = !!mock.partAReturnedAt
  const submitting = useRef(false)

  // Per-question time: count seconds on the open question while the tab is visible.
  const times = useRef<Record<string, number>>({ ...(mock.times ?? {}) })
  const currentRef = useRef(current)
  currentRef.current = current
  const flushTimes = () => actions.updateMock(mock.id, { times: { ...times.current } })
  const ticks = useRef(0)
  const waiting = useAnswerClock({
    kind: 'mock',
    ref: mock.id,
    subject: subjectOf(mock.examId),
    count: (sec) => {
      const q = currentRef.current
      times.current[q] = Math.max(0, (times.current[q] ?? 0) + sec)
      if (sec !== 1 || ++ticks.current % 5 === 0) flushTimes()
    },
    paused: () => submitting.current || paused.current,
    keep: flushTimes,
  })
  useEffect(() => {
    // a mock begun before the study log: the seconds it has so far are not in the log
    if (mock.unloggedSec === undefined) actions.updateMock(mock.id, { unloggedSec: Object.values(times.current).reduce((s, x) => s + x, 0) })
    return () => {
      if (!submitting.current) flushTimes()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mock.id])

  // The sticky exam bar sits under the site nav; tell the editor toolbar to go below both.
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = document.documentElement
    const el = bar.current
    if (!el) return
    const ro = new ResizeObserver(() => root.style.setProperty('--chrome-h', `calc(var(--topbar-height) + ${el.getBoundingClientRect().height}px)`))
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty('--chrome-h')
    }
  }, [])

  const submit = (force = false) => {
    if (submitting.current) return
    if (!force) {
      for (const p of exam.parts) {
        const a = p.questions.filter((x) => answered(mock, x.id)).length
        if (p.answerCount && a > p.answerCount) {
          setWarning(t('overLimit', { part: partLabel(p.id, t), a, n: p.answerCount }))
          return
        }
      }
      if (!confirm(t('submitMockConfirm'))) return
    }
    submitting.current = true
    cut()
    actions.updateMock(mock.id, { times: { ...times.current } })
    const m = getDb().mocks.find((x) => x.id === mock.id)!
    // time ran out while the user was away: handed in at the deadline, not on coming back
    const submittedAt = Math.min(Date.now(), m.endsAt)
    const attemptIds: Record<string, string> = {}
    for (const qq of allQuestions(exam)) {
      const ans = m.answers[qq.id]
      if (!ans?.text.trim()) continue
      const a: Attempt = {
        id: uid(),
        questionId: qq.id,
        examId: exam.id,
        mode: 'mock',
        mockId: m.id,
        startedAt: m.startedAt,
        submittedAt,
        durationSec: times.current[qq.id] ?? 0,
        answerHtml: composeAnswer(qq, { blanks: ans.blanks ?? [], choices: ans.choices ?? [] }, ans.html),
        answerText: ans.text,
        maxPoints: qq.points,
        // an answer written before the choices could be picked has none: it needs the AI
        ...(ans.choices ? keyResult(qq, ans.choices, exam.hvp?.kind) : {}),
      }
      actions.addAttempt(a)
      attemptIds[qq.id] = a.id
    }
    actions.updateMock(m.id, { submittedAt, attemptIds }, true)
  }

  // Time is up: submit as is, but not while the user may have been on a break (checked again every second).
  useEffect(() => {
    if (left <= 0 && !undecided()) submit(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now])

  return (
    <div className="mock">
      <div className="mock-bar" ref={bar}>
        <div>
          <div className="eyebrow">
            {t('mockTitle')} · {SUBJECT_NAME[exam.subject][lang]}
          </div>
          <strong>{examTitle(exam, t, lang)}</strong>
        </div>
        <div className={`countdown ${left < 1800 ? 'low' : ''}`} aria-live="off">
          <span className="muted small">{t('timeLeft')}</span>
          <span className="countdown-value">{fmtClock(left)}</span>
        </div>
        <div className="mock-bar-actions">
          <RestButton
            buttonRef={restBtn}
            onClick={() => {
              flushTimes()
              cut()
              actions.pauseMock(mock.id)
            }}
          />
          <button
            className="btn ghost small danger"
            onClick={() => {
              if (confirm(t('abandonConfirm'))) {
                actions.deleteMock(mock.id)
                navigate(`/exam/${exam.id}`)
              }
            }}
          >
            {t('abandonMock')}
          </button>
          <button className="btn primary" onClick={() => submit()}>
            {t('submitMock')}
          </button>
        </div>
      </div>
      <RestOverlay since={mock.pausedAt} source={restBtn} clock={t('restMock', { c: fmtClock(left) })} onResume={() => actions.resumeMock(mock.id)} />
      {warning && (
        <div className="banner warn" onClick={() => setWarning(null)}>
          {warning}
        </div>
      )}

      <div className="mock-grid">
        <aside className="mock-nav card">
          {exam.parts.map((p) => {
            const count = p.questions.filter((x) => answered(mock, x.id)).length
            const over = p.answerCount != null && count > p.answerCount
            return (
              <div key={p.id} className="mock-part">
                <div className="mock-part-head">
                  <strong>{partLabel(p.id, t)}</strong>
                  <span className={`small ${over ? 'warn' : 'muted'}`}>
                    {count}/{p.answerCount ?? p.questions.length}
                  </span>
                </div>
                <div className="qgrid">
                  {p.questions.map((x) => (
                    <button
                      key={x.id}
                      className={`qbtn ${x.id === current ? 'current' : ''} ${answered(mock, x.id) ? 'answered' : ''}`}
                      onClick={() => setCurrent(x.id)}
                      title={`${x.title} · ${fmtClock(times.current[x.id] ?? 0)}`}
                    >
                      {x.number}
                    </button>
                  ))}
                </div>
                {p.id === 'A' &&
                  (aLocked ? (
                    <div className="muted small">{t('partLocked')}</div>
                  ) : (
                    <button
                      className="btn ghost small"
                      onClick={() => {
                        if (confirm(t('returnAConfirm'))) actions.updateMock(mock.id, { partAReturnedAt: Date.now() }, true)
                      }}
                    >
                      {t('returnA')}
                    </button>
                  ))}
              </div>
            )
          })}
          <details className="mock-instr">
            <summary className="small">{t('instructions')}</summary>
            <ExamHtml html={exam.introHtml} className="small" />
          </details>
        </aside>

        <MockQuestion key={q.id} mock={mock} q={q} locked={aLocked && q.part === 'A'} seconds={(times.current[q.id] ?? 0) + waiting} waiting={!!waiting} />
      </div>
    </div>
  )
}

function MockQuestion({ mock, q, locked, seconds, waiting }: { mock: MockT; q: Question; locked: boolean; seconds: number; waiting: boolean }) {
  const { t } = useT()
  const stored = useRef(getDb().mocks.find((m) => m.id === mock.id)?.answers[q.id]).current
  const initial = stored?.html ?? ''
  const nBlanks = useMemo(() => countBlanks(q.html), [q.html])
  const nChoices = useMemo(() => countChoices(q.html), [q.html])
  const nFields = nBlanks + nChoices
  const keyed = useMemo(() => isKeyed(q), [q])
  const showEditor = !keyed || !!initial
  const [fields, setFields] = useState<FieldValues>({ blanks: stored?.blanks ?? [], choices: stored?.choices ?? [] })
  const work = useRef({ html: initial, fields })
  const save = (patch: Partial<typeof work.current>) => {
    work.current = { ...work.current, ...patch }
    const { html, fields: f } = work.current
    setFields(f)
    actions.setMockAnswer(mock.id, q.id, {
      html,
      text: answerHtmlToText(composeAnswer(q, f, html)),
      ...(nBlanks ? { blanks: f.blanks } : {}),
      ...(nChoices ? { choices: f.choices } : {}),
    })
  }
  return (
    <div className="mock-main">
      <article className="card question-card">
        <div className="q-meta">
          <span className="pill">{partLabel(q.part, t)}</span>
          <span className="muted">{t('maxPoints', { n: q.points })}</span>
          <Clock sec={seconds} className={`timer q-timer${waiting ? ' waiting' : ''}`} title={t('questionTime')} />
        </div>
        <h1 className="q-title">
          <span className="q-num">{q.number}.</span> <span dangerouslySetInnerHTML={{ __html: q.titleHtml }} />
        </h1>
        <ExamHtml html={q.html} fields={nFields ? { values: fields, onChange: (f) => save({ fields: f }), readOnly: locked, numbers: q.choices?.map((c) => c.n) } : undefined} />
      </article>
      <section className="card answer-card">
        <div className="answer-head">
          <h2 id="mock-answer-label">{t('yourAnswer')}</h2>
          {locked && <span className="muted small">{t('partLocked')}</span>}
        </div>
        {nFields > 0 && <FieldNote filled={countFilled(fields)} blanks={nBlanks} choices={nChoices} only={!showEditor} />}
        {showEditor && <AnswerEditor initialHtml={initial} readOnly={locked} label="mock-answer-label" onChange={(html) => save({ html })} />}
        {showEditor && !locked && <p className="muted small hint">{t('editorHint')}</p>}
      </section>
    </div>
  )
}

function MockResult({ mock, exam }: { mock: MockT; exam: Exam }) {
  const { t, lang } = useT()
  const [settings] = useSettings()
  const db = useDb()
  const hasKey = !!settings.apiKey.trim()
  const [progress, setProgress] = useState<{ i: number; n: number } | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [openId, setOpenId] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const rows = useMemo(
    () =>
      allQuestions(exam).map((q) => {
        const aid = mock.attemptIds?.[q.id]
        const attempt = aid ? db.attempts.find((a) => a.id === aid) : undefined
        return { q, attempt }
      }),
    [exam, mock.attemptIds, db.attempts],
  )
  const done = rows.filter((r) => r.attempt)
  const total = done.reduce((s, r) => s + (attemptScore(r.attempt!) ?? 0), 0)
  const max = exam.parts.reduce((s, p) => s + (p.answerCount ?? p.questions.length) * p.questions[0].points, 0)
  const ungraded = done.filter((r) => attemptScore(r.attempt!) === undefined)

  const gradeOne = async (q: Question, a: Attempt) => {
    setBusy(a.id)
    try {
      await runGrading(a, q)
      setErrors((e) => {
        const n = { ...e }
        delete n[a.id]
        return n
      })
    } catch (e) {
      setErrors((x) => ({ ...x, [a.id]: String((e as Error).message || e) }))
    } finally {
      setBusy(null)
    }
  }

  const gradeAll = async () => {
    const list = ungraded
    for (let i = 0; i < list.length; i++) {
      setProgress({ i: i + 1, n: list.length })
      await gradeOne(list[i].q, list[i].attempt!)
    }
    setProgress(null)
  }

  const duration = mockDuration(mock)

  return (
    <div className="mock-result">
      <Crumb to={`/exam/${exam.id}`}>{examTitle(exam, t, lang)}</Crumb>
      <section className="card result-hero">
        <ScoreRing score={total} max={max} size={120} />
        <div>
          <div className="eyebrow">
            {t('mockResult')} · {SUBJECT_NAME[exam.subject][lang]}
          </div>
          <h1>{examTitle(exam, t, lang)}</h1>
          <p className="muted">
            {fmtDate(mock.startedAt, lang)} · {t('duration')} {fmtDuration(duration, lang)} · {t('answered')} {done.length}
          </p>
          {ungraded.length > 0 &&
            (hasKey ? (
              <button className="btn primary" onClick={gradeAll} disabled={!!progress}>
                {progress ? t('gradingProgress', progress) : t('gradeAll')}
              </button>
            ) : (
              <p className="muted small">
                {t('needKey')} <Link to="/settings">{t('goSettings')}</Link>
              </p>
            ))}
        </div>
        {exam.boundaries && done.length > 0 && (
          <div className="result-grade">
            <GradeScale score={total} boundaries={exam.boundaries} />
            {ungraded.length > 0 && <p className="warn small">{t('gradeUngraded', { n: ungraded.length })}</p>}
          </div>
        )}
      </section>

      {exam.parts.map((p) => (
        <section key={p.id} className="result-part">
          <h3>{partLabel(p.id, t)}</h3>
          {rows
            .filter((r) => r.q.part === p.id)
            .map(({ q, attempt }) =>
              attempt ? (
                <div key={q.id} className="result-row">
                  <div className="result-q">
                    <Link to={`/practice/${exam.id}/${q.number}`}>
                      {q.number}. {q.title}
                    </Link>
                  </div>
                  <AttemptItem
                    a={attempt}
                    n={1}
                    label={t('modeMock')}
                    open={openId === attempt.id}
                    onToggle={() => setOpenId(openId === attempt.id ? null : attempt.id)}
                    grading={busy === attempt.id}
                    error={errors[attempt.id]}
                    onGrade={hasKey ? () => gradeOne(q, attempt) : undefined}
                    lang={lang}
                  />
                  {openId === attempt.id && <HvpPanel exam={exam} q={q} />}
                </div>
              ) : (
                <div key={q.id} className="result-row empty">
                  <span className="muted">
                    {q.number}. {q.title}
                  </span>
                  <span className="muted small">{t('noAnswer')}</span>
                </div>
              ),
            )}
        </section>
      ))}
    </div>
  )
}
