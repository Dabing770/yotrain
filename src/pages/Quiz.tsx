import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useT } from '../i18n'
import { actions, getDb, useDb, useSettings, type Choices, type Quiz as QuizSet, type QuizItem } from '../store'
import { Clock, Collapsible, Crumb, ScoreRing, Segmented, TopicChips } from '../components/ui'
import Icon, { Chev } from '../components/Icon'
import { LevelGroup } from '../components/Weakness'
import { fmtClock, fmtDate } from '../lib/format'
import { renderLine, renderQuestion } from '../lib/markdown'
import {
  isRight,
  quizAnswered,
  quizDifficulty,
  quizLevels,
  quizList,
  quizRef,
  quizScore,
  quizSubject,
  quizWrong,
  QUIZ_RECENT,
  QUIZ_SIZE,
  QUIZ_TITLE,
  type Difficulty,
} from '../lib/quiz'
import { maker, startRedo, useMaker } from '../lib/quizmaker'
import { useAnswerClock } from '../lib/answerClock'
import { MIN_GRADED } from '../lib/weakness'
import { useExamSubject, type ExamSubject } from '../subjects'
import { subjectOfTopic } from '../topics'

/** Texts that differ between the subjects. */
const TEXT = {
  ma: { intro: 'quizIntroMa', yo: 'quizYoHelpMa', radar: 'quizRadarMa', radarHelp: 'quizRadarHelpMa', radarNone: 'quizRadarNoneMa' },
  fy: { intro: 'quizIntroFy', yo: 'quizYoHelpFy', radar: 'quizRadarFy', radarHelp: 'quizRadarHelpFy', radarNone: 'quizRadarNoneFy' },
} as const
const LEVEL = { yo: 'quizYo', easy: 'quizEasy' } as const

/** Multiple-choice sets of the chosen subject: write a new one, go on with an open one, and how they have gone so far. */
export default function Quiz() {
  const { t, lang } = useT()
  const db = useDb()
  const subject = useExamSubject()
  const text = TEXT[subject]
  const navigate = useNavigate()
  const { ready } = useMaker()
  // a set finished while this page (or another one) was open
  useEffect(() => {
    if (!ready) return
    maker.opened()
    navigate(`/quiz/${ready}`)
  }, [ready, navigate])

  const sets = useMemo(() => quizList(db, subject), [db, subject])
  const open = sets.filter((z) => !z.submittedAt)
  const past = sets.filter((z) => z.submittedAt)
  const levels = useMemo(() => quizLevels(db, subject), [db, subject])
  const wrong = useMemo(() => quizWrong(db, subject), [db, subject])

  const remove = (z: QuizSet) => confirm(t('quizDeleteConfirm')) && actions.deleteQuiz(z.id)
  const name = (z: QuizSet) => (z.redo ? t('quizRedoTag') : t('quizNewTag', { n: z.items.length }))

  return (
    <div className={`quiz ${subject}`}>
      <header className="page-head">
        <div>
          <h1>{t(QUIZ_TITLE[subject])}</h1>
          <p className="muted">{t(text.intro)}</p>
        </div>
      </header>

      <Maker subject={subject} />

      {open.length > 0 && (
        <section className="part-section">
          <h2>{t('quizContinue')}</h2>
          <div className="qlist card">
            {open.map((z) => (
              <SetRow key={z.id} z={z} onDelete={() => remove(z)}>
                <span className="qrow-title">{name(z)}</span>
                <LevelBadge level={quizDifficulty(z)} />
                <span className="muted small">{fmtDate(z.createdAt, lang)}</span>
                <span className="badge">{t('quizAnswered', { n: quizAnswered(z), m: z.items.length })}</span>
              </SetRow>
            ))}
          </div>
        </section>
      )}

      <section className="part-section" id="radar">
        <h2>{t(text.radar)}</h2>
        <div className="card">
          {levels.some((l) => l.avg !== undefined) && <p className="muted small weak-help">{t(text.radarHelp, { n: QUIZ_RECENT, m: MIN_GRADED })}</p>}
          <LevelGroup key={subject} levels={levels} colour="quiz" label={t(text.radar)} none={t(text.radarNone)} />
        </div>
      </section>

      {wrong.length > 0 && (
        <section className="part-section">
          <h2>{t('quizWrong')}</h2>
          <div className="card">
            <div className="quiz-wrong-head">
              <p className="muted small">{t('quizWrongHelp')}</p>
              <button className="btn primary" onClick={() => navigate(`/quiz/${startRedo(wrong.map((r) => r.item))}`)}>
                <Icon name="shuffle" /> {t('quizRedo', { n: Math.min(QUIZ_SIZE, wrong.length) })}
              </button>
            </div>
            <Collapsible title={`${t('quizWrongShow')} (${wrong.length})`}>
              <ol className="quiz-items plain">
                {wrong.map((r) => (
                  <Item key={r.item.id} item={r.item} pick={r.pick} result mixed />
                ))}
              </ol>
            </Collapsible>
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section className="part-section">
          <h2>{t('quizPast')}</h2>
          <div className="qlist card">
            {past.map((z) => {
              const { score, max } = quizScore(z)
              return (
                <SetRow key={z.id} z={z} onDelete={() => remove(z)}>
                  <span className="qrow-title">{name(z)}</span>
                  <LevelBadge level={quizDifficulty(z)} />
                  <span className="muted small">{fmtDate(z.submittedAt!, lang)}</span>
                  <span className="muted small quiz-time">{fmtClock(z.elapsedSec)}</span>
                  <span className={`badge tone-${toneOf(score, max)}`}>
                    {score}/{max}
                  </span>
                </SetRow>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

/** In the colour of the page if it counts in the radar chart; nothing for a set of both levels. */
function LevelBadge({ level }: { level: Difficulty | undefined }) {
  const { t } = useT()
  return level ? <span className={`badge quiz-level ${level}`}>{t(LEVEL[level])}</span> : null
}

const toneOf = (score: number, max: number) => (!max ? 'done' : score / max >= 0.75 ? 'good' : score / max >= 0.5 ? 'ok' : 'weak')

function SetRow({ z, onDelete, children }: { z: QuizSet; onDelete: () => void; children: React.ReactNode }) {
  const { t } = useT()
  return (
    <div className="quiz-row">
      <Link to={`/quiz/${z.id}`} className="qrow">
        {children}
        <Chev />
      </Link>
      <button className="icon-btn small" title={t('quizDelete')} aria-label={t('quizDelete')} onClick={onDelete}>
        <Icon name="close" size={15} />
      </button>
    </div>
  )
}

/** The button for a new set and its level, and how far the writing is: one mark for every question. */
function Maker({ subject }: { subject: ExamSubject }) {
  const { t } = useT()
  const [s, update] = useSettings()
  const { slots, plan, replacing, error } = useMaker()
  const difficulty = s.quizLevel[subject]

  if (slots && plan) {
    const m = slots.length
    const ok = slots.filter((x) => x === 'ok').length
    const written = slots.filter((x) => x !== 'wait').length
    const text = replacing ? t('quizReplacing', { n: replacing }) : ok || written === m ? t('quizChecking', { n: ok, m }) : t('quizWriting', { n: written, m })
    return (
      <section className="card quiz-make">
        <p className="muted small">
          {t(QUIZ_TITLE[plan.subject])} · {t(LEVEL[plan.difficulty])}
        </p>
        <p className="quiz-make-state" role="status">
          <span className="spinner" /> {text}
        </p>
        <div className="quiz-slots" aria-hidden>
          {slots.map((x, i) => (
            <span key={i} className={x}>
              {x === 'ok' && <Icon name="check" />}
            </span>
          ))}
        </div>
        <p className="muted small">{t('quizWait')}</p>
        <button className="btn" onClick={maker.stop}>
          {t('cancel')}
        </button>
      </section>
    )
  }
  return (
    <section className="card quiz-make">
      {error && plan?.subject === subject && (
        <p className="warn small" role="alert">
          {t('quizFail')}: {error}
        </p>
      )}
      <div role="group" aria-label={t('quizLevel')}>
        <Segmented
          value={difficulty}
          options={(['yo', 'easy'] as const).map((d) => ({ value: d, label: t(LEVEL[d]) }))}
          onChange={(d) => update({ quizLevel: { ...s.quizLevel, [subject]: d } })}
        />
      </div>
      {/* both texts take up their room, so that the button stays where it is */}
      <p className="muted small quiz-level-help">
        {(['yo', 'easy'] as const).map((d) => (
          <span key={d} className={d === difficulty ? 'on' : ''} aria-hidden={d !== difficulty}>
            {t(d === 'yo' ? TEXT[subject].yo : 'quizEasyHelp')}
          </span>
        ))}
      </p>
      {s.apiKey ? (
        <button className="btn primary big" onClick={() => void maker.start({ subject, difficulty })}>
          <Icon name="shuffle" /> {t('quizStart')}
        </button>
      ) : (
        <Link to="/settings" className="btn primary big">
          {t('coachNeedKey')}
        </Link>
      )}
      <p className="muted small">{t('quizAi')}</p>
    </section>
  )
}

// ------------------------------------------------------------------ one set
export function QuizSetPage() {
  const { id } = useParams()
  const { t } = useT()
  const subject = useExamSubject()
  const quiz = useDb().quizzes[id ?? '']
  if (!quiz)
    return (
      <div className={`quiz ${subject}`}>
        <Crumb to="/quiz">{t(QUIZ_TITLE[subject])}</Crumb>
        <div className="card empty-card">
          <Icon name="choice" />
          <p>{t('quizMissing')}</p>
        </div>
      </div>
    )
  return <SetView key={quiz.id} quiz={quiz} />
}

function SetView({ quiz }: { quiz: QuizSet }) {
  const { t } = useT()
  const navigate = useNavigate()
  const done = !!quiz.submittedAt
  const [elapsed, setElapsed] = useState(quiz.elapsedSec)
  const elapsedRef = useRef(elapsed)
  const { id, picks, items } = quiz
  const subject = quizSubject(quiz)
  const difficulty = quizDifficulty(quiz)
  const answered = quizAnswered(quiz)

  const keep = () => {
    const z = getDb().quizzes[id]
    if (z && !z.submittedAt && z.elapsedSec !== elapsedRef.current) actions.updateQuiz(id, { elapsedSec: elapsedRef.current }, true)
  }
  // The time of the set itself stops when it is handed in; reading the results still goes into the study log.
  const waiting = useAnswerClock({
    kind: 'q',
    ref: quizRef(quiz),
    subject,
    count: (sec) => {
      if (getDb().quizzes[id]?.submittedAt) return
      elapsedRef.current = Math.max(0, elapsedRef.current + sec)
      setElapsed(elapsedRef.current)
      if (sec !== 1) keep()
    },
    done: () => !!getDb().quizzes[id]?.submittedAt,
    keep,
  })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => keep, [id])

  const choose = (i: number, option: number | null) => {
    // two quick answers may come before the next render: build on the stored ones
    const now = getDb().quizzes[id]
    if (!now || now.submittedAt) return
    actions.updateQuiz(id, { picks: now.picks.map((p, j) => (j === i ? option : p)), elapsedSec: elapsedRef.current })
  }
  const submit = () => {
    const left = items.length - answered
    if (left && !confirm(t('quizSubmitLeft', { n: left }))) return
    actions.updateQuiz(id, { submittedAt: Date.now(), elapsedSec: elapsedRef.current }, true)
    window.scrollTo(0, 0)
  }

  const { score, max } = quizScore(quiz)
  const counted = items.filter((x) => !x.bad).length
  const wrong = items.filter((x, i) => !x.bad && !isRight(x, picks[i]))

  return (
    <div className={`quiz ${subject}`}>
      <div className="practice-bar">
        <Crumb to="/quiz">{t(QUIZ_TITLE[subject])}</Crumb>
        <span className="practice-bar-right">
          <LevelBadge level={difficulty} />
          <Clock sec={done ? quiz.elapsedSec : elapsed + waiting} className={waiting && !done ? 'timer waiting' : 'timer'} title={t('elapsed')} />
        </span>
      </div>

      {done && (
        <section className="card quiz-result">
          <ScoreRing score={score} max={max} />
          <div>
            <h1>{t('quizScore', { n: score / 2, m: counted })}</h1>
            <div className="quiz-actions">
              <button
                className="btn primary"
                onClick={() => {
                  void maker.start({ subject, difficulty: difficulty ?? 'yo' })
                  navigate('/quiz')
                }}
              >
                <Icon name="shuffle" /> {t('quizStart')}
              </button>
              {wrong.length > 0 && (
                <button className="btn" onClick={() => navigate(`/quiz/${startRedo(wrong)}`)}>
                  {t('quizRedo', { n: wrong.length })}
                </button>
              )}
              {difficulty !== 'easy' && (
                <Link to="/quiz" className="btn">
                  <Icon name="chart" /> {t(TEXT[subject].radar)}
                </Link>
              )}
            </div>
          </div>
        </section>
      )}

      {!quiz.redo && items.length < QUIZ_SIZE && <p className="muted small">{t('quizFewer', { n: items.length })}</p>}

      <ol className="quiz-items">
        {items.map((item, i) => (
          <Item key={item.id} item={item} n={i + 1} pick={picks[i]} result={done} mixed={!difficulty} onPick={(o) => choose(i, o)} />
        ))}
      </ol>

      {!done && (
        <div className="quiz-bar">
          <span className="quiz-count">{t('quizAnswered', { n: answered, m: items.length })}</span>
          <span className="quiz-dots" aria-hidden>
            {picks.map((p, i) => (
              <i key={i} className={p != null ? 'on' : ''} />
            ))}
          </span>
          <button className="btn primary" onClick={submit}>
            {t('quizSubmit')}
          </button>
        </div>
      )}
      <p className="muted small">{t('quizAi')}</p>
    </div>
  )
}

/** One question: to answer, or with the result and the explanation. `mixed`: among questions of both levels. */
function Item({ item, n, pick, result, mixed, onPick }: { item: QuizItem; n?: number; pick: Choices[number]; result?: boolean; mixed?: boolean; onPick?: (option: number | null) => void }) {
  const { t } = useT()
  const ns = useId()
  // the texts of one question never change
  const html = useMemo(() => {
    const subject = subjectOfTopic(item.topic)
    return { q: renderQuestion(item.q, subject), options: item.options.map((o) => renderLine(o, subject)), why: renderQuestion(item.why, subject) }
  }, [item.topic, item.q, item.options, item.why])
  const right = isRight(item, pick)
  const tone = !result ? '' : item.bad ? ' bad' : right ? ' right' : ' wrong'

  return (
    <li className={`card quiz-item${tone}`}>
      <div className="quiz-item-head">
        {n !== undefined && <span className="quiz-num">1.{n}</span>}
        <TopicChips topics={[item.topic]} small />
        {mixed && item.easy && <LevelBadge level="easy" />}
        {result && !item.bad && (
          <span className={`badge tone-${right ? 'good' : 'weak'}`}>
            <Icon name={right ? 'check' : 'close'} /> {right ? '2/2' : '0/2'}
          </span>
        )}
      </div>
      <div className="exam-html">
        <div id={`${ns}q`} dangerouslySetInnerHTML={{ __html: html.q }} />
        <ul className="options stack" role="radiogroup" aria-labelledby={`${ns}q`}>
          {html.options.map((o, i) => {
            const mark = !result ? '' : i === item.answer ? ' is-right' : i === pick ? ' is-wrong' : ''
            return (
              <li key={i} role="none">
                <label className={`opt${mark}`}>
                  <input
                    type="radio"
                    name={ns}
                    checked={pick === i}
                    disabled={result}
                    onChange={() => onPick?.(i)}
                    // the chosen option again: take the choice back
                    onClick={() => pick === i && onPick?.(null)}
                    onKeyDown={(e) => {
                      if (pick !== i || ![' ', 'Backspace', 'Delete'].includes(e.key)) return
                      e.preventDefault()
                      onPick?.(null)
                    }}
                  />
                  <span className="opt-mark">{mark && <Icon name={i === item.answer ? 'check' : 'close'} />}</span>
                  <span className="opt-body" dangerouslySetInnerHTML={{ __html: o }} />
                  {mark && <span className="opt-tag small">{i === item.answer ? t('quizCorrect') : t('quizYours')}</span>}
                </label>
              </li>
            )
          })}
        </ul>
      </div>
      {result && (
        <div className="quiz-why">
          {pick == null && <p className="muted small">{t('quizNoPick')}</p>}
          <div className="md" dangerouslySetInnerHTML={{ __html: html.why }} />
          <p className="muted small quiz-topic">
            <span>
              {item.code} {item.title}
            </span>
            {item.bad ? (
              <span>
                {t('quizBadOn')}{' '}
                <button className="btn ghost small" onClick={() => actions.markQuizItem(item.id, false)}>
                  {t('quizBadUndo')}
                </button>
              </span>
            ) : (
              <button className="btn ghost small" onClick={() => actions.markQuizItem(item.id, true)}>
                {t('quizBad')}
              </button>
            )}
          </p>
        </div>
      )}
    </li>
  )
}
