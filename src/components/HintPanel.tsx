import { useMemo, useState } from 'react'
import type { Question } from '../data'
import { useT } from '../i18n'
import { getHint } from '../lib/deepseek'
import { renderMd } from '../lib/markdown'
import { answerHtmlToText } from '../lib/answer'
import { gatherPictures } from '../lib/images'
import { printedQuestion } from '../lib/printed'
import { actions, getSettings, useDb } from '../store'
import { subjectOf } from '../subjects'
import Icon from './Icon'

function Md({ src }: { src: string }) {
  const html = useMemo(() => renderMd(src), [src])
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />
}

/** Ask DeepSeek for the next small step. Hints are kept with the question until the answer is submitted. */
export default function HintPanel({ q, answerHtml, hasKey }: { q: Question; answerHtml: () => string; hasKey: boolean }) {
  const { t } = useT()
  const db = useDb()
  const hints = db.hints[q.id]?.list ?? []
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const ask = async () => {
    setBusy(true)
    setErr(null)
    try {
      const settings = getSettings()
      const html = answerHtml()
      const printed = await printedQuestion(q, settings)
      const hint = await getHint(settings, {
        subject: subjectOf(q.id),
        questionTitle: `${q.number}. ${q.title} (${q.points} p.)`,
        questionMd: printed?.md ?? q.md,
        officialText: printed?.answer ?? q.hvp?.text,
        answerText: answerHtmlToText(html),
        previous: hints.map((h) => h.text),
        pictures: { ...(await gatherPictures(q.html, html, !!settings.visionModel.trim())), ...printed?.pictures },
      })
      actions.addHint(q.id, hint)
    } catch (e) {
      setErr(String((e as Error).message || e))
    } finally {
      setBusy(false)
    }
  }

  if (!hasKey && hints.length === 0) return null
  return (
    <div className="hint-panel">
      {hints.map((h, i) => (
        <div key={h.at} className="hint-card">
          <span className="hint-n"><Icon name="bulb" /> {i + 1}</span>
          <Md src={h.text} />
        </div>
      ))}
      {err && <p className="warn small">{err}</p>}
      {hasKey && (
        <button className="btn ghost small" onClick={ask} disabled={busy}>
          {busy ? <span className="spinner" /> : <Icon name="bulb" />} {hints.length ? t('hintMore') : t('hintAsk')}
        </button>
      )}
      {hints.length > 0 && <span className="muted small"> {t('hintNote')}</span>}
    </div>
  )
}
