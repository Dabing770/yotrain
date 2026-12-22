import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import '../sim/sim.css'
import Icon, { Chev } from '../components/Icon'
import { Crumb, ErrorBox, Loading } from '../components/ui'
import { useAnswerClock } from '../lib/answerClock'
import { END, isStop, LESSONS, lessonAt, lessonUrl, nextOf, type LessonMeta } from '../sim/catalogue'
import { linksAfter, type SimLink } from '../sim/links'
import { loadLesson } from '../sim/load'
import { reveal, ring, shutIn, waitsAt } from '../sim/player/locks'
import { isDone, Tasks } from '../sim/player/Tasks'
import { Text, termsIn, WordsContext } from '../sim/player/Text'
import { doneIn, fresh, outdated, placeOf, recordOf, revive, stopOf } from '../sim/player/work'
import { simRef } from '../sim/progress'
import type { Lesson, State, Verdict } from '../sim/types'
import { actions, getDb, useDb, useStored, type Sim, type SimWork } from '../store'

/** Router state in a lesson. */
export type SimNav = {
  /** going through the lesson: this step is the place to go on from. Without it the step is only looked at. */
  own?: boolean
  /** the exercise it was opened from, for the way back, and the state it had there */
  from?: string
  back?: unknown
}

/** The lesson speaks simple Finnish, whatever the language of the site. */
export default function SimLesson() {
  const { module, lesson: slug } = useParams()
  const meta = lessonAt(module, slug)
  const [state, setState] = useState<{ id?: string; lesson?: Lesson; error?: unknown }>({})
  useEffect(() => {
    if (!meta) return
    let alive = true
    loadLesson(meta.id).then(
      (lesson) => alive && setState({ id: meta.id, lesson }),
      (error) => alive && setState({ id: meta.id, error }),
    )
    return () => {
      alive = false
    }
  }, [meta])
  if (!meta) return <Navigate to="/sim" replace />
  if (state.id !== meta.id) return <Loading />
  if (!state.lesson) return <ErrorBox error={state.error} />
  return <Player key={meta.id} meta={meta} lesson={state.lesson} />
}

function Player({ meta, lesson }: { meta: LessonMeta; lesson: Lesson }) {
  const { step } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const nav = location.state as SimNav | null
  const saved: Sim | undefined = useDb().sims[meta.id]
  const stored = useStored()
  /** This visit's experiments by step, also those of a step that is only looked at. */
  const memory = useRef<Record<string, SimWork>>({})
  /** Goes up when the lesson starts again from nothing. */
  const [round, setRound] = useState(0)

  useAnswerClock({ kind: 'q', ref: simRef(meta.id), subject: 'fy', count: () => {} })

  const here = step && isStop(meta, step) ? step : undefined
  const place = placeOf(meta, lesson, saved)
  // opened at a step from an exercise or a link: the student's own place stays where it was
  const looking = !!saved && !!here && here !== place && !nav?.own

  const record = () => recordOf(meta, lesson, getDb().sims[meta.id])
  const save = useCallback(
    (id: string, work: SimWork) => {
      memory.current[id] = work
      if (looking) return
      const r = record()
      actions.saveSim({ ...r, step: id, work: { ...r.work, [id]: work } })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [looking, meta, lesson],
  )
  const done = (id: string, how: 'own' | 'shown') => {
    const r = record()
    const was = r.steps[id]
    if (was && (was.how === 'own' || how === 'shown')) return
    actions.saveSim({ ...r, ...(looking ? {} : { step: id }), steps: { ...r.steps, [id]: { how, at: was?.at ?? Date.now() } } }, true)
  }

  // The step on the screen is the place to go on from.
  useEffect(() => {
    if (!here || looking || !(saved || nav?.own)) return
    const work = memory.current[here]
    const r = record()
    // looked at first, and now gone on from here: what was tried meanwhile counts
    const news = work && r.work[here] !== work
    if (r.step === here && saved && !news) return
    actions.saveSim({ ...r, step: here, work: news ? { ...r.work, [here]: work } : r.work })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here, looking])

  const go = (id: string, own = !looking) => navigate(lessonUrl(meta, id), { state: { ...nav, own } satisfies SimNav })

  const restart = () => {
    if (!confirm('Aloitetaanko oppitunti alusta? Tämän oppitunnin vaiheet ja kokeet nollataan. Tehtävien vastaukset ja opiskeluaika säilyvät.')) return
    actions.deleteSims([meta.id])
    memory.current = {}
    setRound(round + 1)
    navigate(lessonUrl(meta, meta.steps[0].id), { state: { from: nav?.from, back: nav?.back } satisfies SimNav, replace: true })
  }

  /** Every word gets its English beside it where it comes up first. */
  const fresher = useMemo(() => {
    const seen = new Set<string>()
    return Object.fromEntries(
      meta.steps.map(({ id }) => {
        const s = lesson.steps[id]
        const words = [s.text, ...s.tasks.map((t) => t.text), typeof s.after === 'string' ? s.after : s.after(s.solve(structuredClone(s.start)))].flatMap(termsIn)
        const own = new Set(words.filter((w) => !seen.has(w)))
        own.forEach((w) => seen.add(w))
        return [id, own]
      }),
    )
  }, [meta, lesson])

  if (!here) return <Navigate to={lessonUrl(meta, (step && lesson.renamed?.[step]) || place)} state={{ ...nav, own: true } satisfies SimNav} replace />

  const at = meta.steps.findIndex((s) => s.id === here)
  return (
    <div className="sim" lang="fi">
      <div className="practice-bar sim-bar">
        {nav?.from ? (
          <Crumb to={nav.from} state={nav.back}>
            Takaisin tehtävään
          </Crumb>
        ) : (
          <Crumb to="/sim">Simulaatiot</Crumb>
        )}
        <strong className="sim-name">{meta.title}</strong>
        <Stops meta={meta} saved={saved} here={here} go={go} />
      </div>

      {!stored && (
        <p className="sim-note warn" role="status">
          Selain ei tallenna tietoja. Voit opiskella tavallisesti, mutta eteneminen katoaa, kun suljet sivun.
        </p>
      )}
      {outdated(meta, saved) && (
        <p className="sim-note" role="status">
          Oppitunti on päivitetty, joten kokeet alkavat alusta. Tekemäsi vaiheet ovat tallessa.
        </p>
      )}
      {looking && (
        <div className="sim-note" role="status">
          <span>
            Katsot nyt vaihetta {at < 0 ? meta.steps.length + 1 : at + 1}. Oma kohtasi on {place === END ? 'oppitunnin lopussa' : `vaiheessa ${meta.steps.findIndex((s) => s.id === place) + 1}`}, eikä se muutu.
          </span>
          <button className="btn small" onClick={() => go(place, true)}>
            Palaa omaan kohtaan
          </button>
          <button className="btn ghost small" onClick={() => navigate(lessonUrl(meta, here), { state: { ...nav, own: true } satisfies SimNav, replace: true })}>
            Jatka tästä
          </button>
        </div>
      )}

      <WordsProvider lesson={lesson} fresh={fresher[here] ?? NO_WORDS}>
        <StopView
          key={`${here}:${round}`}
          meta={meta}
          lesson={lesson}
          id={here}
          at={at}
          saved={saved}
          initial={() => memory.current[here] ?? revive(stopOf(lesson, here), outdated(meta, saved) ? undefined : saved?.work[here])}
          onSave={save}
          onDone={done}
          go={go}
          restart={restart}
          url={lessonUrl(meta, here)}
        />
      </WordsProvider>
    </div>
  )
}

const NO_WORDS = new Set<string>()

/** The words of the lesson: a click on one shows what it means, beside the word. */
function WordsProvider({ lesson, fresh, children }: { lesson: Lesson; fresh: Set<string>; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [word, setWord] = useState<{ key: string; x: number; y: number; el: HTMLElement }>()
  const open = useCallback((key: string, el: HTMLElement) => {
    const b = box.current!.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    const wide = Math.min(300, b.width)
    setWord((old) => (old?.el === el ? undefined : { key, el, x: Math.max(0, Math.min(r.left - b.left, b.width - wide)), y: r.bottom - b.top + 6 }))
  }, [])
  useEffect(() => {
    if (!word) return
    const away = (e: Event) => {
      const el = e.target as Node
      if (!card.current?.contains(el) && !word.el.contains(el)) setWord(undefined)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setWord(undefined)
      word.el.focus()
    }
    window.addEventListener('pointerdown', away)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', away)
      window.removeEventListener('keydown', esc)
    }
  }, [word])
  const value = useMemo(() => ({ terms: lesson.terms, fresh, open }), [lesson, fresh, open])
  const term = word && lesson.terms[word.key]
  return (
    <WordsContext.Provider value={value}>
      <div className="sim-words" ref={box}>
        {children}
        {term && (
          <div className="card sim-word" ref={card} style={{ left: word.x, top: word.y }} role="status">
            <strong>{term.fi}</strong> <span className="muted" lang="en">{term.en}</span>
            <p>{term.say}</p>
          </div>
        )}
      </div>
    </WordsContext.Provider>
  )
}

/** The way through the lesson: a dot for every step, done ones ticked, and the flag at the end. */
function Stops({ meta, saved, here, go }: { meta: LessonMeta; saved?: Sim; here: string; go: (id: string) => void }) {
  return (
    <nav className="sim-stops" aria-label="Oppitunnin vaiheet">
      <ol>
        {meta.steps.map((s, i) => {
          const how = saved?.steps[s.id]?.how
          return (
            <li key={s.id}>
              <button
                type="button"
                className={`sim-stop ${how ?? ''}`}
                aria-current={here === s.id ? 'step' : undefined}
                aria-label={`Vaihe ${i + 1}: ${s.title}${how === 'own' ? ' Tehty.' : how === 'shown' ? ' Esimerkki katsottu.' : ''}`}
                title={s.title}
                onClick={() => go(s.id)}
              >
                {how ? <Icon name={how === 'own' ? 'check' : 'eye'} size={16} /> : i + 1}
              </button>
            </li>
          )
        })}
        <li>
          <button type="button" className="sim-stop end" aria-current={here === END ? 'step' : undefined} aria-label="Lopuksi: vapaa koe ja kertaus" title="Lopuksi" onClick={() => go(END)}>
            <Icon name="flag" size={16} />
          </button>
        </li>
      </ol>
    </nav>
  )
}

/** One step: the experiment on the left, what to do with it on the right (one below the other on a phone). */
function StopView({ meta, lesson, id, at, saved, initial, onSave, onDone, go, restart, url }: {
  meta: LessonMeta
  lesson: Lesson
  id: string
  /** its place among the steps; -1: the end */
  at: number
  saved?: Sim
  initial: () => SimWork
  onSave: (id: string, work: SimWork) => void
  onDone: (id: string, how: 'own' | 'shown') => void
  go: (id: string) => void
  restart: () => void
  url: string
}) {
  const stop = stopOf(lesson, id)
  const def = lesson.steps[id]
  const [work, setWork] = useState(initial)
  const [verdict, setVerdict] = useState<Verdict>()
  /** the experiment the verdict is about: once something is changed, it is about the past */
  const judged = useRef<State>()
  const [solved, setSolved] = useState(() => !!def && (!!work.shown || (!!saved?.steps[id] && def.check(work.s).ok)))
  /** a new experiment gets a new scene */
  const [take, setTake] = useState(0)
  const latest = useRef(work)
  const unsaved = useRef(false)
  const saveNow = useRef(onSave)
  saveNow.current = onSave

  const put = (next: SimWork, live?: boolean) => {
    latest.current = next
    setWork(next)
    unsaved.current = !!live
    if (!live) onSave(id, next)
  }
  const set = (patch: State, live?: boolean) => {
    if (!live && !unsaved.current && !Object.keys(patch).length) return
    put({ ...latest.current, s: { ...latest.current.s, ...patch } }, live)
  }
  useEffect(() => {
    const keep = () => {
      if (!unsaved.current) return
      unsaved.current = false
      saveNow.current(id, latest.current)
    }
    const hide = () => document.visibilityState === 'hidden' && keep()
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', keep)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', keep)
      keep()
    }
  }, [id])

  const head = useRef<HTMLHeadingElement>(null)
  const said = useRef<HTMLDivElement>(null)
  // a screen reader and the Tab key go on from the new step
  useEffect(() => {
    if (document.activeElement === document.body || document.activeElement?.closest('.sim-stops, .sim-foot')) head.current?.focus({ preventScroll: true })
  }, [])
  // on a phone the answer comes up below the button
  useLayoutEffect(() => {
    if (!verdict) return
    said.current?.scrollIntoView({ block: 'nearest' })
    // the button or the field is gone with the right answer: the keyboard goes on from what was said
    const now = document.activeElement
    if (verdict.ok && (!now || now === document.body || now.matches(':disabled'))) said.current?.focus({ preventScroll: true })
  }, [verdict])

  const check = () => {
    if (!def || work.shown) return
    const v = def.check(latest.current.s)
    judged.current = latest.current.s
    setVerdict(v)
    if (!v.ok) return put({ ...latest.current, tries: latest.current.tries + 1 })
    setSolved(true)
    put(latest.current)
    onDone(id, 'own')
  }
  const example = () => {
    setVerdict(undefined)
    setSolved(true)
    put({ ...latest.current, s: def.solve(structuredClone(latest.current.s)), shown: true })
    onDone(id, 'shown')
    setTake(take + 1)
  }
  const again = () => {
    setVerdict(undefined)
    setSolved(false)
    put(fresh(stop, work.shown ? work.n + 1 : work.n))
    setTake(take + 1)
  }

  const Scene = def ? def.Scene : lesson.free.Scene
  const list = def?.tasks.filter((t) => !t.when || t.when(work.s)) ?? []
  const now = solved ? -1 : list.findIndex((t) => !isDone(t, work.s))
  const next = at < 0 ? undefined : (meta.steps[at + 1]?.id ?? END)
  const before = at < 0 ? meta.steps[meta.steps.length - 1].id : meta.steps[at - 1]?.id
  const say = (x: string | ((s: State) => string)) => (typeof x === 'string' ? x : x(work.s))

  const stage = useRef<HTMLElement>(null)
  const panel = useRef<HTMLElement>(null)
  const strip = useRef<HTMLElement | null>(null)
  /** how much of the experiment cannot be used now */
  const [shut, setShut] = useState<ReturnType<typeof shutIn>>('')
  useLayoutEffect(() => setShut(shutIn(stage.current!)))
  /** something that waits was touched, with the experiment like this: the reason is shown until anything changes */
  const [touched, setTouched] = useState<{ s: State }>()
  const told = touched?.s === work.s
  /** the experiment opens with an answer */
  const asks = now >= 0 && 'key' in list[now]
  const why = solved
    ? told && 'Vaihe on valmis, joten koe on lukossa.'
    : asks && shut === 'all'
      ? `Koe on vielä lukossa. Vastaa ensin kohtaan ${now + 1}.`
      : told && now >= 0 && `Tämä on vielä lukossa. ${asks ? `Vastaa ensin kohtaan ${now + 1}.` : `Tee ensin kohta ${now + 1}.`}`
  /** the question that the page went down to from the experiment */
  const from = useRef(-1)
  const showTask = (byKey = false) => {
    const li = panel.current?.querySelector<HTMLElement>('.sim-tasks > .now')
    if (!li) return
    if (asks && reveal(li, 'center') && 'options' in list[now]) from.current = now
    ring(li)
    // on a phone the keyboard would jump up
    if (byKey) li.querySelector('input')?.focus({ preventScroll: true })
  }
  // on a phone the question is far below: back to the experiment once it has been answered
  useEffect(() => {
    if (from.current < 0 || from.current === now) return
    from.current = -1
    stage.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [now])
  // the reason comes up above the experiment; of a question, the question itself is shown
  useLayoutEffect(() => {
    if (!touched || !strip.current || asks) return
    reveal(strip.current, 'nearest')
    ring(strip.current)
  }, [touched]) // eslint-disable-line react-hooks/exhaustive-deps
  const touch = (e: MouseEvent) => {
    const on = e.target as Element
    if (on.closest('button, input, a')) return
    if (waitsAt(stage.current!, e.clientX, e.clientY)) {
      if (asks) showTask()
      setTouched({ s: work.s })
    } else if (asks && shut === 'all' && on.closest('.sim-view') && strip.current) ring(strip.current)
  }

  return (
    <div className="sim-grid">
      <header className="card sim-head">
        <p className="eyebrow">{def ? `Vaihe ${at + 1} / ${meta.steps.length}` : 'Lopuksi'}</p>
        <h1 ref={head} tabIndex={-1}>
          {def ? meta.steps[at].title : 'Kokeile vapaasti'}
        </h1>
        <Text md={def ? def.text : lesson.free.text} />
      </header>

      <section ref={stage} className="card sim-stage" aria-label="Koe" onClick={touch}>
        {why && now >= 0 ? (
          <button ref={(e) => void (strip.current = e)} type="button" className="sim-now shut" onClick={(e) => showTask(e.detail === 0)}>
            <Icon name="lock" size={17} />
            <span>
              <span className="what">
                <Text md={list[now].text} line />
              </span>
              <span className="why">{why}</span>
            </span>
            <Icon name="right" size={17} />
          </button>
        ) : why ? (
          <div ref={(e) => void (strip.current = e)} className="sim-now shut" role="status">
            <Icon name="lock" size={17} />
            <span className="why">{why}</span>
            <button type="button" className="btn small" onClick={again}>
              Tee koe uudelleen
            </button>
          </div>
        ) : (
          now >= 0 && (
            <p className="sim-now" aria-hidden>
              <span className="sim-mark">{now + 1}</span>
              <Text md={list[now].text} line />
            </p>
          )
        )}
        <Scene key={take} s={work.s} set={set} solved={solved} verdict={verdict} check={check} />
      </section>

      <section ref={panel} className="card sim-panel" aria-label={def ? 'Tehtävä' : 'Kertaus'}>
        {def ? (
          <>
            {work.shown && <p className="sim-example">Tämä on esimerkki. Katso, miten tulos syntyy, ja kokeile sitten itse uusilla arvoilla.</p>}
            <Tasks tasks={def.tasks} s={work.s} set={set} verdict={verdict?.at && judged.current?.[verdict.at] !== work.s[verdict.at] ? undefined : verdict} solved={solved} check={check} />
            {!solved && (
              <div className="sim-actions">
                <button type="button" className="btn primary" onClick={check}>
                  Tarkista
                </button>
                {!work.hint && (
                  <button type="button" className="btn ghost" onClick={() => put({ ...latest.current, hint: true })}>
                    <Icon name="bulb" /> Vihje
                  </button>
                )}
                <button type="button" className="btn ghost" onClick={example}>
                  Näytä esimerkki
                </button>
              </div>
            )}
            {work.hint && !solved && (
              <div className="sim-hint">
                <Icon name="bulb" />
                <Text md={say(def.hint)} />
              </div>
            )}
            <div ref={said} role="status" tabIndex={-1}>
              {verdict && (
                <div className={`sim-said ${verdict.ok ? 'good' : 'not'}${!verdict.ok && judged.current !== work.s ? ' old' : ''}`}>
                  <strong>{verdict.ok ? 'Oikein!' : 'Ei vielä.'}</strong>
                  <Text md={verdict.say} />
                </div>
              )}
            </div>
            {solved && (
              <div className="sim-after">
                <Text md={say(def.after)} />
                {linksAfter(meta.id, id).map((x) => (
                  <PracticeLink key={x.questionId} x={x} back={url} />
                ))}
                <div className="sim-actions">
                  <button type="button" className={`btn${work.shown ? '' : ' primary'}`} onClick={() => go(next!)}>
                    {next === END ? 'Lopuksi' : 'Seuraava vaihe'} <Icon name="right" />
                  </button>
                  {work.shown && (
                    <button type="button" className="btn primary" onClick={again}>
                      Kokeile itse
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <Ending meta={meta} lesson={lesson} saved={saved} go={go} back={url} />
        )}
        <footer className="sim-foot">
          {before && (
            <button type="button" className="btn ghost small" onClick={() => go(before)}>
              <Icon name="left" /> Edellinen
            </button>
          )}
          {next && !solved && (
            <button type="button" className="btn ghost small" onClick={() => go(next)}>
              Ohita <Icon name="right" />
            </button>
          )}
          <span className="sim-gap" />
          <button type="button" className="btn ghost small" onClick={again}>
            <Icon name="restart" /> Tee koe uudelleen
          </button>
          {at < 0 && (
            <button type="button" className="btn ghost small" onClick={restart}>
              Aloita oppitunti alusta
            </button>
          )}
        </footer>
      </section>
    </div>
  )
}

function PracticeLink({ x, back }: { x: SimLink; back: string }) {
  return (
    <Link className="sim-practice" to={`/practice/${x.examId}/${x.number}`} state={{ sim: back }}>
      <span className="eyebrow">Harjoittele</span>
      <strong>
        {x.code} · {x.number}. {x.title}
      </strong>
      <Chev />
    </Link>
  )
}

/** What was done, what to remember, and where to go from here. */
function Ending({ meta, lesson, saved, go, back }: { meta: LessonMeta; lesson: Lesson; saved?: Sim; go: (id: string) => void; back: string }) {
  const { n, of, all } = doneIn(meta, saved)
  const others = LESSONS.filter((l) => l.id !== meta.id && !doneIn(l, getDb().sims[l.id]).all)
  const next = nextOf(others, meta)
  return (
    <div className="sim-ending">
      <h2>{all ? 'Oppitunti on valmis' : `Tehty ${n} / ${of} vaihetta`}</h2>
      <ul className="sim-list">
        {meta.steps.map((s, i) => {
          const how = saved?.steps[s.id]?.how
          return (
            <li key={s.id} className={how ?? ''}>
              <button type="button" onClick={() => go(s.id)}>
                <span className="sim-mark">{how ? <Icon name={how === 'own' ? 'check' : 'eye'} size={14} /> : i + 1}</span>
                <span>{s.title}</span>
                <span className="muted small">{how === 'own' ? 'Tein itse' : how === 'shown' ? 'Katsoin esimerkin' : 'Harjoittele vielä'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <h2>Muista</h2>
      <ul className="sim-remember">
        {lesson.remember.map((x) => (
          <li key={x}>
            <Text md={x} line />
          </li>
        ))}
      </ul>
      <p className="muted small">
        <strong>Mallin rajat.</strong> <Text md={lesson.limits} line />
      </p>
      <h2>Harjoittele</h2>
      {linksAfter(meta.id).map((x) => (
        <PracticeLink key={x.questionId} x={x} back={back} />
      ))}
      <Link className="sim-practice" to={`/exam/fy-harj-${meta.code.replace('.', '-')}`}>
        <span className="eyebrow">Lisää tehtäviä</span>
        <strong>{meta.code}</strong>
        <Chev />
      </Link>
      {next && (
        <Link className="sim-practice" to={lessonUrl(next)}>
          <span className="eyebrow">Seuraava oppitunti</span>
          <strong>{next.title}</strong>
          <Chev />
        </Link>
      )}
    </div>
  )
}
