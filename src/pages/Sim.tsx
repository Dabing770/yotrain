import { useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import '../sim/sim.css'
import Icon, { Chev } from '../components/Icon'
import { Segmented } from '../components/ui'
import { useIndex } from '../data'
import { useT } from '../i18n'
import { END, FIRST, LESSONS, lessonById, lessonUrl, nextOf, type LessonMeta } from '../sim/catalogue'
import { doneIn } from '../sim/player/work'
import { TERMS } from '../sim/terms'
import Thumb from '../sim/Thumb'
import { actions, useDb, type Sim as SimRecord } from '../store'
import { TOPICS } from '../topics'

const MODULES = TOPICS.filter((x) => /^fy\d$/.test(x.id))
const fold = (s: string) => s.toLowerCase().trim()

/** The simulations: where to go on, and the lessons of each course module with what is still to come. */
export default function Sim() {
  const { t, lang } = useT()
  const db = useDb()
  const navigate = useNavigate()
  const { data: index } = useIndex()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const needle = fold(q)

  /** Lessons that fit the search, with the words of theirs that do. */
  const found = useMemo(
    () =>
      LESSONS.flatMap((l) => {
        if (!needle) return [{ l, words: [] }]
        const words = Object.values(TERMS[l.id] ?? {}).filter((w) => fold(w.fi).includes(needle) || fold(w.en).includes(needle))
        const own = fold(`${l.title} ${l.about} ${l.code} ${l.module} ${l.steps.map((s) => s.title).join(' ')}`).includes(needle)
        return own || words.length ? [{ l, words }] : []
      }),
    [needle],
  )

  /** Topics of the module without a lesson yet. */
  const planned = (module: string) => {
    const have = new Set(LESSONS.filter((l) => l.module === module).map((l) => l.code))
    return (index?.exams ?? []).flatMap((e) => (e.practice?.module === module && !have.has(e.practice.code) ? [e.practice.title] : []))
  }

  const seen = LESSONS.filter((l) => db.sims[l.id]).sort((a, b) => db.sims[b.id].updatedAt - db.sims[a.id].updatedAt)
  const open = LESSONS.filter((l) => !doneIn(l, db.sims[l.id]).all)
  // the one left last; when it is done, the next one
  const goOn = seen.find((l) => open.includes(l)) ?? (seen.length ? nextOf(open, seen[0]) : lessonById(FIRST))

  return (
    <div className="sim-home">
      <header className="page-head">
        <div>
          <h1>{t('groupSim')}</h1>
          <p className="muted">{t('simSub')}</p>
        </div>
        <div className="head-actions lib-switches">
          <Segmented
            value="sim"
            onChange={(g) => g !== 'sim' && navigate(g === 'harj' ? '/library?group=harj' : '/library')}
            options={[
              { value: 'yo', label: t('groupYo') },
              { value: 'harj', label: t('groupHarj') },
              { value: 'sim', label: t('groupSim') },
            ]}
          />
        </div>
      </header>

      {goOn && !needle && <GoOn l={goOn} saved={db.sims[goOn.id]} />}

      <span className="search sim-search">
        <Icon name="search" />
        <input type="search" placeholder={t('simSearch')} aria-label={t('simSearch')} value={q} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
      </span>

      {needle && !found.length && <p className="muted">{t('simNone')}</p>}
      {MODULES.map((m) => {
        const lessons = found.filter((x) => x.l.module === m.id)
        if (!lessons.length) return null
        return (
          <section key={m.id} className="part-section">
            <h2>{m.name[lang]}</h2>
            <div className="sim-cards">
              {lessons.map(({ l, words }) => (
                <LessonCard key={l.id} l={l} words={words} saved={db.sims[l.id]} />
              ))}
            </div>
          </section>
        )
      })}

      {!needle && !!index && (
        <section className="part-section">
          <h2>{t('simPlanned')}</h2>
          <dl className="card sim-later small">
            {MODULES.map((m) => {
              const later = planned(m.id)
              return (
                later.length > 0 && (
                  <div key={m.id}>
                    <dt>{m.name[lang]}</dt>
                    <dd className="muted" lang="fi">
                      {later.join(' · ')}
                    </dd>
                  </div>
                )
              )
            })}
          </dl>
        </section>
      )}

      <footer className="sim-home-foot small muted">
        <p>{t('simTrial')}</p>
        {Object.keys(db.sims).length > 0 && (
          <button type="button" className="btn ghost small danger" onClick={() => confirm(t('simClearConfirm')) && actions.deleteSims()}>
            {t('simClear')}
          </button>
        )}
      </footer>
    </div>
  )
}

const stepAt = (l: LessonMeta, saved?: SimRecord) => Math.max(0, l.steps.findIndex((s) => s.id === saved?.step))

/** The one thing to go on with; on the first visit, the lesson to start with. */
function GoOn({ l, saved }: { l: LessonMeta; saved?: SimRecord }) {
  const { t } = useT()
  const i = stepAt(l, saved)
  return (
    <Link to={lessonUrl(l)} className="card sim-go">
      <Thumb id={l.id} />
      <div>
        <p className="eyebrow">{t(saved ? 'simContinue' : 'simFirst')}</p>
        <h2 lang="fi">{l.title}</h2>
        <p className="muted" lang="fi">
          {saved ? (saved.step === END ? t('simEnd') : `${i + 1}. ${l.steps[i].title}`) : l.about}
        </p>
        <Steps l={l} saved={saved} />
      </div>
      <span className="btn primary">
        {t(saved ? 'simGo' : 'simBegin')} <Icon name="right" />
      </span>
    </Link>
  )
}

function LessonCard({ l, words, saved }: { l: LessonMeta; words: { fi: string; en: string }[]; saved?: SimRecord }) {
  const { t } = useT()
  const { n, of, all } = doneIn(l, saved)
  const { sims } = useDb()
  const needs = l.needs.filter((id) => !doneIn(lessonById(id)!, sims[id]).all).map((id) => lessonById(id)!.title)
  return (
    <Link to={lessonUrl(l)} className="card sim-card">
      <Thumb id={l.id} />
      <div className="sim-card-text">
        <h3 lang="fi">{l.title}</h3>
        <p className="muted small" lang="fi">
          {l.about}
        </p>
        {words.length > 0 && (
          <p className="small sim-hits">
            {words.slice(0, 4).map((w) => (
              <span key={w.fi}>
                <span lang="fi">{w.fi}</span> <i lang="en">{w.en}</i>
              </span>
            ))}
          </p>
        )}
      </div>
      <div className="sim-card-foot small muted">
        <Steps l={l} saved={saved} />
        <span>{all ? t('simDone') : `${n}/${of}`}</span>
        <Chev />
      </div>
      {needs.length > 0 && !saved && (
        <p className="small muted sim-needs">
          {t('simNeeds')}: <span lang="fi">{needs.join(', ')}</span>
        </p>
      )}
    </Link>
  )
}

/** One segment per step: done alone, or with the example. */
function Steps({ l, saved }: { l: LessonMeta; saved?: SimRecord }) {
  return (
    <span className="dots" aria-hidden>
      {l.steps.map((s) => (
        <i key={s.id} className={`dot ${{ own: 'tone-good', shown: 'tone-ok', none: '' }[saved?.steps[s.id]?.how ?? 'none']}`} />
      ))}
    </span>
  )
}
