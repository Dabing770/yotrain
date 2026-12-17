import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { ExamMeta, Index, QuestionMeta } from '../data'
import { useT, type TKey } from '../i18n'
import { coach, useCoach } from '../lib/coach'
import { renderMd } from '../lib/markdown'
import { questionStatus, useDb, useSettings } from '../store'
import { isPractice, subjectOf, SUBJECT_NAME } from '../subjects'
import Icon, { Chev } from './Icon'
import { examTitle, partLabel, StatusBadge, TopicChips } from './ui'

const IDEAS: TKey[] = ['coachIdea1', 'coachIdea2', 'coachIdea3', 'coachIdea4']

/** Talk with DeepSeek about what to do next. */
export default function Coach({ index }: { index: Index }) {
  const { t } = useT()
  const [s] = useSettings()
  const { messages, partial, error } = useCoach()
  const [text, setText] = useState('')
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  /** follow the answer only while the reader is at the end of the conversation */
  const atEnd = useRef(true)
  const busy = partial !== null
  const bank = useMemo(
    () => ({ q: new Map(index.questions.map((q) => [q.id, q])), e: new Map(index.exams.map((e) => [e.id, e])) }),
    [index],
  )

  useLayoutEffect(() => {
    const el = log.current
    if (el && atEnd.current) el.scrollTop = el.scrollHeight
  }, [messages, partial, error])
  useEffect(() => {
    const el = input.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
    // a scroll bar only once the field has reached its full height (max-height in the styles)
    el.style.overflowY = el.scrollHeight > 138 ? 'auto' : 'hidden'
  }, [text])

  const send = (msg: string) => {
    if (busy || !s.apiKey || !msg.trim()) return
    atEnd.current = true
    coach.send(msg)
    setText('')
  }

  return (
    <section className="card coach" id="coach" aria-label={t('coachTitle')}>
      <header className="coach-head">
        <h2>{t('coachTitle')}</h2>
        {messages.length > 0 && (
          <button className="btn ghost small" onClick={coach.clear}>
            {t('coachClear')}
          </button>
        )}
      </header>

      <div
        className="coach-log"
        ref={log}
        role="log"
        aria-busy={busy}
        onScroll={(e) => {
          const el = e.currentTarget
          atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
        }}
      >
        {messages.length === 0 && (
          <div className="coach-intro">
            <p className="muted">{t('coachIntro')}</p>
            {s.apiKey ? (
              <div className="coach-ideas">
                {IDEAS.map((k) => (
                  <button key={k} className="btn" onClick={() => send(t(k))}>
                    {t(k)}
                  </button>
                ))}
              </div>
            ) : (
              <p>
                <Link to="/settings" className="btn primary">
                  {t('coachNeedKey')}
                </Link>
              </p>
            )}
            <p className="muted small">{t('coachPrivacy')}</p>
          </div>
        )}
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <p key={i} className="bubble me">
              {m.content}
            </p>
          ) : (
            <Reply key={i} text={m.content} bank={bank} />
          ),
        )}
        {busy &&
          (partial ? (
            // a half-arrived [[id is not shown yet
            <Reply text={partial.replace(/\[\[?[^\]\n]*\]?$/, '')} bank={bank} live />
          ) : (
            <p className="coach-wait muted small">
              <span className="spinner" /> {t('coachWait')}
            </p>
          ))}
        {error && (
          <p className="coach-error warn small" role="alert">
            {t('coachFail')}: {error}{' '}
            {messages[messages.length - 1]?.role === 'user' && (
              <button className="btn small" onClick={coach.retry}>
                {t('coachRetry')}
              </button>
            )}
          </p>
        )}
      </div>

      <form
        className="coach-form"
        onSubmit={(e) => {
          e.preventDefault()
          send(text)
        }}
      >
        <textarea
          ref={input}
          rows={1}
          value={text}
          disabled={!s.apiKey}
          placeholder={t('coachPlaceholder')}
          aria-label={t('coachPlaceholder')}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter also confirms a word in Chinese input: that must not send
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return
            e.preventDefault()
            send(text)
          }}
        />
        {busy ? (
          <button type="button" className="coach-send stop" aria-label={t('coachStop')} title={t('coachStop')} onClick={coach.stop}>
            <i />
          </button>
        ) : (
          <button type="submit" className="coach-send" aria-label={t('coachSend')} title={t('coachSend')} disabled={!text.trim() || !s.apiKey}>
            <Icon name="up" />
          </button>
        )}
      </form>
    </section>
  )
}

type Bank = { q: Map<string, QuestionMeta>; e: Map<string, ExamMeta> }
type Block = { kind: 'md'; text: string } | { kind: 'cards'; items: { q: QuestionMeta; why: string }[] }

const CARD = /^\s*(?:[-*•]\s+|\d+[.)、]\s*)?\**\[\[([a-z0-9-]+)\]\]\**\s*(?:[—–:：，,-]+\s*)?(.*)$/i

/** The answer in pieces: text, and the recommended questions as cards. Ids that do not exist are left out. */
function toBlocks(text: string, bank: Bank, label: (q: QuestionMeta) => string) {
  const out: Block[] = []
  let unknown = false
  const inline = (s: string) =>
    s.replace(/\[\[([^\]\n]+)\]\]/g, (_, id: string) => {
      const q = bank.q.get(id.trim().toLowerCase())
      if (!q) unknown = true
      return q ? `[${label(q)}](#/practice/${q.examId}/${q.number})` : '…'
    })
  for (const line of text.split('\n')) {
    const last = out[out.length - 1]
    const m = CARD.exec(line)
    const q = m && bank.q.get(m[1].toLowerCase())
    if (m && q) {
      const item = { q, why: inline(m[2]) }
      if (last?.kind === 'cards') last.items.push(item)
      else out.push({ kind: 'cards', items: [item] })
    } else if (m) unknown = true // a recommendation that leads nowhere
    else if (last?.kind === 'md') last.text += `\n${inline(line)}`
    else if (line.trim()) out.push({ kind: 'md', text: inline(line) })
  }
  return { blocks: out, unknown }
}

const Reply = memo(function Reply({ text, bank, live }: { text: string; bank: Bank; live?: boolean }) {
  const { t, lang } = useT()
  const title = (q: QuestionMeta) => {
    const e = bank.e.get(q.examId)
    return e ? examTitle(e, t, lang) : q.examId
  }
  const { blocks, unknown } = toBlocks(text, bank, (q) => `${title(q)} · ${q.number}`)
  return (
    <div className={`coach-reply${live ? ' live' : ''}`}>
      {blocks.map((b, i) =>
        b.kind === 'md' ? (
          <div key={i} className="md" dangerouslySetInnerHTML={{ __html: renderMd(b.text) }} />
        ) : (
          <div key={i} className="coach-cards">
            {b.items.map(({ q, why }, j) => (
              <QuestionCard key={j} q={q} why={why} exam={title(q)} />
            ))}
          </div>
        ),
      )}
      {unknown && !live && <p className="muted small">{t('coachUnknown')}</p>}
    </div>
  )
})

function QuestionCard({ q, why, exam }: { q: QuestionMeta; why: string; exam: string }) {
  const { t, lang } = useT()
  const db = useDb()
  const subject = subjectOf(q.id)
  const colour = isPractice(q.id) ? 'harj' : subject
  const status = questionStatus(db, q.id, q.points)
  return (
    <Link to={`/practice/${q.examId}/${q.number}`} className="coach-card" style={{ '--sub': `var(--${colour})` } as CSSProperties}>
      <span className="coach-card-text">
        <span className="muted small">
          <i className={`sub-dot ${colour}`} /> {SUBJECT_NAME[subject][lang]} · {exam} · {partLabel(q.part, t)}
        </span>
        <strong>
          {q.number}. <span dangerouslySetInnerHTML={{ __html: q.titleHtml }} />
        </strong>
        {why && <span className="md small" dangerouslySetInnerHTML={{ __html: renderMd(why.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')).replace(/^<p>|<\/p>\s*$/g, '') }} />}
        <TopicChips topics={q.topics} small />
      </span>
      {status.attempts > 0 && <StatusBadge status={status} />}
      <Chev />
    </Link>
  )
}
