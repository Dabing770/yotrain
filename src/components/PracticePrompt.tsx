import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../i18n'
import { makePracticePrompt, type PromptLevel } from '../lib/deepseek'
import { renderMd } from '../lib/markdown'
import { focusTopics, loadPrompt, promptTopics, savePrompt, topicLevels, type SavedPrompt, type TopicLevel } from '../lib/weakness'
import { getSettings, useSettings } from '../store'
import { isBook, pickGroup, SUBJECT_NAME, useSubject, useSubjectDb, useSubjectIndex } from '../subjects'
import { Segmented } from './ui'

const COUNTS = ['5', '10', '15'] as const

/** Settings: a prompt, written by DeepSeek, with which another AI makes questions on the weak topics. */
export default function PracticePrompt() {
  const { t, lang } = useT()
  const subject = useSubject()
  const db = useSubjectDb()
  const { data: index } = useSubjectIndex()
  const exams = useMemo(() => (index ? topicLevels(pickGroup(index, false), db) : []), [index, db])
  const basics = useMemo(() => (index ? topicLevels(pickGroup(index, true), db) : []), [index, db])
  const [picked, setPicked] = useState<'yo' | 'harj'>()
  // the prompt is about the exam: nothing to write for Book of Proof
  if (!index || isBook(subject)) return null
  // the same two groups as the radar charts; starts with one that has results
  const graded = (ls: TopicLevel[]) => ls.some((l) => l.avg !== undefined)
  const group = !basics.length ? 'yo' : (picked ?? (graded(basics) && !graded(exams) ? 'harj' : 'yo'))
  const levels = group === 'harj' ? basics : exams
  const id = group === 'harj' ? `${subject}-harj` : subject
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
          {basics.length > 0 && (
            <Segmented
              value={group}
              onChange={setPicked}
              options={[
                { value: 'yo', label: t('groupYo') },
                { value: 'harj', label: t('groupHarj') },
              ]}
            />
          )}
          {/* a fresh form for each group: the generated prompt belongs to one of them */}
          {graded(levels) ? <PromptForm key={id} id={id} levels={levels} /> : <p className="small">{t('wpNone')}</p>}
        </div>
      </section>
    </>
  )
}

function PromptForm({ id, levels }: { id: string; levels: TopicLevel[] }) {
  const { t, lang } = useT()
  const subject = useSubject()
  const [s] = useSettings()
  const [count, setCount] = useState<(typeof COUNTS)[number]>('5')
  const [level, setLevel] = useState<PromptLevel>('mixed')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('')
  const [saved, setSaved] = useState<SavedPrompt | undefined>(() => loadPrompt(id))
  const area = useRef<HTMLTextAreaElement>(null)
  const analysis = useMemo(() => (saved?.analysis ? renderMd(saved.analysis) : ''), [saved?.analysis])
  const focus = focusTopics(levels)

  const keep = (p: SavedPrompt) => {
    savePrompt(id, p) // kept even if the page was left meanwhile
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
          topics: promptTopics(focus, lang),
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
