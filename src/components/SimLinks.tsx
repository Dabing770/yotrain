import { Link, useLocation } from 'react-router-dom'
import { useT } from '../i18n'
import { LESSONS, lessonById, lessonUrl, SIM_ON } from '../sim/catalogue'
import { linkFor } from '../sim/links'
import Icon, { Chev } from './Icon'

/** Under an exercise with a simulation of its own: open it at the step that explains it. */
export function SimLinkRow({ questionId }: { questionId: string }) {
  const { t } = useT()
  const { pathname, search, state } = useLocation()
  const link = SIM_ON ? linkFor(questionId) : undefined
  const lesson = lessonById(link?.lesson)
  if (!link || !lesson) return null
  const step = lesson.steps.find((s) => s.id === link.step)
  return (
    // the exercise is where the lesson's way back leads, with its own way back
    <Link className="sim-link" to={lessonUrl(lesson, link.step)} state={{ from: pathname + search, back: state }}>
      <Icon name="lab" />
      <span>
        <strong>{t('simOpen')}</strong>
        <span className="muted small" lang="fi">
          {lesson.title} {step && `· ${step.title}`}
        </span>
      </span>
      <Chev />
    </Link>
  )
}

/** On the page of a practice set: the lessons on the same topic. */
export function SimLinksFor({ code }: { code: string }) {
  const { t } = useT()
  const lessons = SIM_ON ? LESSONS.filter((l) => l.code === code) : []
  if (!lessons.length) return null
  return (
    <section className="part-section">
      <h2>{t('simSet')}</h2>
      <div className="sim-links">
        {lessons.map((l) => (
          <Link key={l.id} className="card sim-link" to={lessonUrl(l)}>
            <Icon name="lab" />
            <span lang="fi">
              <strong>{l.title}</strong>
              <span className="muted small">{l.about}</span>
            </span>
            <Chev />
          </Link>
        ))}
      </div>
    </section>
  )
}
