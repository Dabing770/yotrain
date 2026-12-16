import { Link } from 'react-router-dom'
import { useT } from '../i18n'
import type { topicStats } from '../lib/stats'
import { pct } from '../lib/format'

type Stat = ReturnType<typeof topicStats>[number]

const tone = (r: number) => (r >= 0.75 ? 'good' : r >= 0.5 ? 'ok' : 'weak')

/** Per topic: completion (questions done / all) and score rate (average best score). */
export default function TopicStatsList({ stats, linked, practice }: { stats: Stat[]; linked?: boolean; practice?: boolean }) {
  const { t, lang } = useT()
  return (
    <div className="topic-stats">
      <div className="topic-stats-legend small muted">
        <span>
          <i className="key key-done" /> {t('completion')}
        </span>
        <span>
          <i className="key key-score" /> {t('scoreRate')}
        </span>
      </div>
      {stats.map((s) => {
        const done = s.done / s.total
        const body = (
          <>
            <span className="mastery-name">{s.topic.name[lang]}</span>
            <span className="mastery-bars">
              <span className="mastery-bar" title={`${t('completion')} ${s.done}/${s.total}`}>
                <span className="fill fill-done" style={{ width: pct(done) }} />
              </span>
              <span className="mastery-bar" title={`${t('scoreRate')} ${s.avg !== undefined ? pct(s.avg) : '–'}`}>
                {s.avg !== undefined && <span className={`fill tone-${tone(s.avg)}`} style={{ width: pct(s.avg) }} />}
              </span>
            </span>
            <span className="mastery-num small">
              <span className="muted">
                {s.done}/{s.total} · {pct(done)}
              </span>
              <strong className={s.avg !== undefined ? `tone-text-${tone(s.avg)}` : 'muted'}>{s.avg !== undefined ? pct(s.avg) : '–'}</strong>
            </span>
          </>
        )
        const style = { '--hue': s.topic.hue } as React.CSSProperties
        return linked ? (
          <Link key={s.topic.id} to={`/library?${practice ? 'group=harj&' : ''}view=question&topic=${s.topic.id}`} className="mastery-row" style={style}>
            {body}
          </Link>
        ) : (
          <div key={s.topic.id} className="mastery-row" style={style}>
            {body}
          </div>
        )
      })}
    </div>
  )
}
