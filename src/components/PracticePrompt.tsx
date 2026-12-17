import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../i18n'
import { makePracticePrompt, type PromptLevel } from '../lib/deepseek'
import { renderMd } from '../lib/markdown'
import { focusTopics, loadPrompt, savePrompt, topicLevels, type SavedPrompt, type TopicLevel } from '../lib/weakness'
import { getSettings, useSettings } from '../store'
import { isPractice, SUBJECT_NAME, useSubject, useSubjectDb, useSubjectIndex } from '../subjects'
import { Segmented } from './ui'

const COUNTS = ['5', '10', '15'] as const
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s)

/** Settings: a prompt, written by DeepSeek, with which another AI makes questions on the weak topics. */
export default function PracticePrompt() {
  const { t, lang } = useT()
  const subject = useSubject()
  const db = useSubjectDb()
  const { data: index } = useSubjectIndex()
  const levels = useMemo(() => (index ? topicLevels(index, db) : []), [index, db])
  if (!index) return null
  return (
    <>
      <h2 className="group-title">
        {t('wpTitle')} · {SUBJECT_NAME[subject][lang]}
      </h2>
      <section className="card settings-group">
        <div className="setting col">
          <p className="muted small">
            {t('wpHelp')} <Link to="/history">{t('wpSeeChart')}</Link>
          </p>
          {/* a fresh form for each subject: the generated prompt belongs to one of them */}
          {levels.some((l) => l.avg !== undefined) ? <PromptForm key={subject} levels={levels} /> : <p className="small">{t('wpNone')}</p>}
        </div>
      </section>
    </>
  )
}

function PromptForm({ levels }: { levels: TopicLevel[] }) {
  const { t, lang } = useT()
  const subject = useSubject()
  const [s] = useSettings()
  const [count, setCount] = useState<(typeof COUNTS)[number]>('5')
  const [level, setLevel] = useState<PromptLevel>('mixed')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('')
  const [saved, setSaved] = useState<SavedPrompt | undefined>(() => loadPrompt(subject))
  const area = useRef<HTMLTextAreaElement>(null)
  const analysis = useMemo(() => (saved?.analysis ? renderMd(saved.analysis) : ''), [saved?.analysis])
  const focus = focusTopics(levels)

  const keep = (p: SavedPrompt) => {
    savePrompt(subject, p) // kept even if the page was left meanwhile
    setSaved(p)
    setCopied('')
  }
  const make = async () => {
    setBusy(true)
    setErr('')
    try {
      keep(
        await makePracticePrompt(getSettings(), {
          subject,
          count: Number(count),
          level,
          topics: focus.map((l) => ({
            name: l.topic.name[lang],
            nameFi: l.topic.name.fi,
            avg: l.avg!,
            few: l.few,
            answers: l.recent.map((x) => ({
              title: x.q.title,
              part: x.q.part,
              practice: isPractice(x.q.id),
              score: x.score,
              max: x.a.maxPoints,
              hints: x.a.hintsUsed ?? 0,
              mistakes: x.ratio < 1 ? (x.a.grade?.mistakes ?? []).slice(0, 4).map((m) => clip(m.replace(/\s+/g, ' ').trim(), 300)) : [],
            })),
          })),
        }),
      )
    } catch (e) {
      setErr(String((e as Error).message || e))
    } finally {
      setBusy(false)
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(saved!.prompt)
      setCopied('ok')
    } catch {
      // no clipboard access: the old way, and at worst the text is left selected
      area.current?.select()
      setCopied(document.execCommand('copy') ? 'ok' : 'fail')
    }
  }

  return (
    <>
      <p className="small">{t('wpFocus', { list: focus.map((l) => l.topic.name[lang]).join(lang === 'zh' ? '、' : ', ') })}</p>
      <div className="wp-options">
        <div>
          <span className="small muted">{t('wpCount')}</span>
          <Segmented value={count} onChange={setCount} options={COUNTS.map((c) => ({ value: c, label: c }))} />
        </div>
        <div>
          <span className="small muted">{t('wpLevel')}</span>
          <Segmented
            value={level}
            onChange={setLevel}
            options={[
              { value: 'basic', label: t('wpBasic') },
              { value: 'mixed', label: t('wpMixed') },
              { value: 'exam', label: t('wpExam') },
            ]}
          />
        </div>
      </div>
      <div className="wp-actions">
        <button className={`btn${saved ? '' : ' primary'}`} onClick={make} disabled={!s.apiKey || busy}>
          {busy && <span className="spinner" />} {t(busy ? 'wpBusy' : saved ? 'wpAgain' : 'wpMake')}
        </button>
        {err && (
          <span className="warn small" role="alert">
            {t('wpFail')}: {err}
          </span>
        )}
      </div>
      <p className="muted small">{t(s.apiKey ? 'wpPrivacy' : 'wpNeedKey')}</p>
      {saved && (
        <div className="wp-result">
          {analysis && (
            <>
              <h4>{t('wpAnalysis')}</h4>
              <div className="md" dangerouslySetInnerHTML={{ __html: analysis }} />
            </>
          )}
          <h4>
            <label htmlFor="wp-text">{t('wpPrompt')}</label>
          </h4>
          <textarea id="wp-text" ref={area} rows={12} value={saved.prompt} onChange={(e) => keep({ ...saved, prompt: e.target.value })} />
          <div className="wp-actions">
            <button className="btn primary" onClick={copy} disabled={!saved.prompt.trim()}>
              {t('wpCopy')}
            </button>
            <span className={`small ${copied === 'fail' ? 'warn' : 'ok'}`} role="status">
              {copied === 'ok' ? `✓ ${t('wpCopied')}` : copied === 'fail' ? t('wpCopyFail') : ''}
            </span>
          </div>
        </div>
      )}
    </>
  )
}
