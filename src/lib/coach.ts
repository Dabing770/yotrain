import { useSyncExternalStore } from 'react'
import { loadIndex, type Index } from '../data'
import type { Lang } from '../i18n'
import { activeMock, attemptScore, getDb, getSettings, type Db } from '../store'
import { EXAM_SUBJECTS, isBook, pickGroup, subjectDb, subjectOf, type ExamSubject } from '../subjects'
import { subjectOfTopic, TOPICS } from '../topics'
import { dayKey, isRest, streakOf, studySummaries } from './activity'
import { PROMPT_LANG, streamChat, topicBlock } from './deepseek'
import { pct } from './format'
import { doneOf, subjectProgress } from './progress'
import { reservedExams } from './recommend'
import { focusTopics, promptTopics, topicLevels } from './weakness'

/**
 * The study coach: a conversation with DeepSeek that knows the question bank and the student's
 * records. It lives outside the page, so an answer keeps arriving while a question is opened.
 */

export type CoachMessage = { role: 'user' | 'assistant'; content: string }
export type CoachState = {
  messages: CoachMessage[]
  /** the answer arriving now; '' until its first words */
  partial: string | null
  error: string
}

const KEY = 'yotrain.coach.v1'
const KEEP = 40
/** messages sent along with a new question */
const SEND = 12

function load(): CoachMessage[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter((m) => m && typeof m.content === 'string') : []
  } catch {
    return []
  }
}

let state: CoachState = { messages: load(), partial: null, error: '' }
let running: AbortController | null = null
const subs = new Set<() => void>()
function set(patch: Partial<CoachState>) {
  state = { ...state, ...patch }
  if (patch.messages) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state.messages))
    } catch {
      /* storage full or blocked: the conversation still works until the page is closed */
    }
  }
  subs.forEach((f) => f())
}
export const useCoach = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => state,
  )

export const coach = {
  send(text: string) {
    if (running || !text.trim()) return
    set({ messages: [...state.messages, { role: 'user' as const, content: text.trim() }].slice(-KEEP) })
    void answer()
  },
  retry() {
    if (!running && state.messages[state.messages.length - 1]?.role === 'user') void answer()
  },
  /** Stop the answer; what has arrived stays. */
  stop() {
    running?.abort()
  },
  clear() {
    const r = running
    running = null
    r?.abort()
    set({ messages: [], partial: null, error: '' })
    localStorage.removeItem(KEY)
  },
}

async function answer() {
  const run = new AbortController()
  running = run
  set({ partial: '', error: '' })
  let text = ''
  let error = ''
  try {
    const index = await loadIndex()
    const settings = getSettings()
    const lang: Lang = settings.feedbackLang === 'ui' ? settings.lang : settings.feedbackLang
    const system = `${RULES.replace('{LANG}', PROMPT_LANG[lang])}\n\n${catalogue(index)}\n\n${status(index, getDb(), Date.now(), lang)}`
    await streamChat(
      settings,
      [{ role: 'system', content: system }, ...state.messages.slice(-SEND)],
      (chunk) => {
        if (running !== run) return
        text += chunk
        set({ partial: text })
      },
      run.signal,
    )
    if (!text.trim()) error = 'Empty response'
  } catch (e) {
    if (!run.signal.aborted) error = String((e as Error).message || e)
  }
  if (running !== run) return // cleared meanwhile
  running = null
  set({
    partial: null,
    error,
    ...(text.trim() ? { messages: [...state.messages, { role: 'assistant' as const, content: text.trim() }].slice(-KEEP) } : {}),
  })
}

// ------------------------------------------------------------------ what the coach knows
const RULES = `You are the study coach inside Yotrain, a website where a Finnish upper-secondary student practises for the matriculation examination (ylioppilastutkinto) in advanced mathematics (pitkä matematiikka) and physics (fysiikka). Your job is to tell the student which questions to do next, and why, from their own results.

Below are the QUESTION BANK (everything that exists on the site) and the STUDENT'S RECORDS.

How to advise:
- Recommend only questions from the bank. Never invent a question, an id, a title or a result. If nothing fits, say so.
- Recommend 2–5 questions at a time unless asked for another number, in the order to do them. Fit them to what the student asks (subject, topic, time available). If they name no subject, balance both subjects by need.
- Prefer topics that are weak or hardly practised. Start from the level that matches the results: under 50 % basic exercises or part A / part 1, 50–75 % part B1 / part 2, above that part B2 / part 3. Physics has basic exercises (ids fy-harj-…); maths has none.
- Normally recommend questions not answered yet. A question answered with lost points may be recommended as a redo; then say that it is a redo.
- Exams listed as RESERVED are kept unseen for mock exams: do not recommend questions from them unless the student asks for those exams.
- Never discuss or recommend questions of a mock exam that is in progress.
- A topic with fewer than 3 graded answers gives no firm conclusion; say so instead of calling it weak.
- Time: an exam question takes very roughly 20–30 minutes, a basic exercise 5–10.
- You do not see the text of the questions, only titles and topics. Do not claim to know their content. The site has hints and grading on the question page for help with solving.
- You cannot change anything on the site or remember anything outside this conversation.

How to write:
- In {LANG}, short and concrete: at most 2–3 sentences before the list and one after it. Keep Finnish terms in parentheses when you name a concept. Mathematics in LaTeX between $ signs.
- Each recommended question stands on a line of its own, exactly: [[id]] one short reason
  Example: [[2021-kevat-6]] trains the chain rule, where you lost points twice
  The site turns [[id]] into a card with the title and a link, so do not repeat the title.
- When you mention a question inside a sentence, also write it as [[id]]. Never write an id without the double brackets.`

const LABEL: Record<ExamSubject, string> = { ma: 'MATHS', fy: 'PHYSICS' }
const topicCodes = (ids: string[]) => ids.join('+')

/** The same for everybody, so it comes first: DeepSeek then bills it as a cached prefix. */
function catalogue(index: Index) {
  const byExam = new Map<string, Index['questions']>()
  for (const q of index.questions) byExam.set(q.examId, [...(byExam.get(q.examId) ?? []), q])
  const exams = (s: ExamSubject) =>
    index.exams
      .filter((e) => e.subject === s && !e.practice)
      .map((e) => `${e.id}: ${(byExam.get(e.id) ?? []).map((q) => `${q.number} ${q.title} (${q.part}, ${topicCodes(q.topics)})`).join('; ')}`)
      .join('\n')
  const sets = index.exams
    .filter((e) => e.practice)
    .map((e) => `${e.id}: ${e.practice!.title} (${e.practice!.module}); ${e.parts.map((p) => `${p.id} ${p.questions[0]}–${p.questions[p.questions.length - 1]}`).join(', ')}`)
    .join('\n')
  return `# QUESTION BANK
A question's id is the exam id, a hyphen and the question number: question 6 of 2021-kevat is 2021-kevat-6; exercise 3 of fy-harj-4-2 is fy-harj-4-2-3.
Topic codes: ${TOPICS.filter((t) => !isBook(subjectOfTopic(t.id))).map((t) => `${t.id} = ${t.name.fi}`).join(', ')}

## Maths, past exams (number title (part, topics))
${exams('ma')}

## Physics, past exams (number title (part, topics))
${exams('fy')}

## Physics, basic exercises (h1 easy, h2 medium, h3 hard: question numbers)
${sets}`
}

function status(index: Index, db: Db, now: number, lang: Lang) {
  const sums = studySummaries(db, now)
  const min = (sec: number) => `${Math.round(sec / 60)} min`
  const mock = activeMock(db)
  const known = new Set(index.questions.map((q) => q.id))

  const part = (s: ExamSubject) => {
    const own: Index = { ...index, exams: index.exams.filter((e) => e.subject === s), questions: index.questions.filter((q) => subjectOf(q.id) === s) }
    const exams = pickGroup(own, false)
    const sdb = subjectDb(db, s)
    const p = subjectProgress(index, db, s, now)
    const levels = topicLevels(exams, sdb)
    const basics = topicLevels(pickGroup(own, true), sdb)
    const lines = (ls: typeof levels, topics: typeof p.exams.topics) =>
      ls
        .map((l) => {
          const sh = topics.find((x) => x.topic.id === l.topic.id)!.share
          return `- ${l.topic.id}: ${doneOf(sh)}/${sh.total}; ${l.avg === undefined ? 'nothing graded' : `${Math.round(l.avg * 100)} % over ${l.recent.length}${l.few ? ' (too few to judge)' : l.weak ? ' WEAK' : ''}`}`
        })
        .join('\n')
    const mistakes = (ls: typeof levels) => promptTopics(focusTopics(ls), lang).map(topicBlock).join('\n')
    const latest = new Map<string, string>()
    for (const a of [...sdb.attempts].sort((x, y) => y.submittedAt - x.submittedAt)) {
      if (latest.has(a.questionId) || !known.has(a.questionId) || a.examId === mock?.examId) continue
      const score = attemptScore(a)
      latest.set(a.questionId, `${a.questionId} ${score === undefined ? 'not graded' : `${score}/${a.maxPoints}`} ${dayKey(a.submittedAt)}${a.hintsUsed ? ` ${a.hintsUsed} hints` : ''}`)
    }
    return `## ${LABEL[s]}
Past exam questions answered: ${doneOf(p.exams.share)}/${p.exams.share.total}. Mock exams finished: ${p.mocks}${p.lastMock ? `, the last one ${p.lastMock.total}/120${p.lastMock.grade ? ` (grade ${p.lastMock.grade})` : ''}` : ''}.
Study time: today ${min(sums[s].todaySec)}, this week ${min(sums[s].weekSec)}.
${p.practice ? `Basic exercises, counted apart from the exam questions: answered ${doneOf(p.practice.share)}/${p.practice.share.total}, average ${p.practice.avg === undefined ? 'none' : pct(p.practice.avg)}, this week ${min(p.practice.weekSec)} of the study time above.\n` : ''}RESERVED for mock exams: ${[...reservedExams(exams, sdb)].join(', ') || 'none'}
Topics (exam questions answered; average of the latest graded answers):
${lines(levels, p.exams.topics)}${p.practice ? `\nTopics in the basic exercises (the same, judged apart):\n${lines(basics, p.practice.topics)}` : ''}
Answered questions, newest first (latest result): ${[...latest.values()].slice(0, 150).join('; ') || 'none'}
${levels.some((l) => l.avg !== undefined) ? `Mistakes found in the weakest exam topics:\n${mistakes(levels)}\n` : ''}${basics.some((l) => l.avg !== undefined) ? `Mistakes found in the weakest topics of the basic exercises:\n${mistakes(basics)}` : ''}`
  }

  return `# STUDENT'S RECORDS
Today is ${dayKey(now)} (${new Date(now).toLocaleDateString('en-GB', { weekday: 'long' })}). Days in a row with at least an hour of study (planned rest days do not break the row): ${streakOf(db.lit, db.rests, now).n}.${isRest(db.rests, dayKey(now)) ? ' Today is a rest day planned by the student.' : ''}
Mock exam in progress: ${mock ? mock.examId : 'none'}

${EXAM_SUBJECTS.map(part).join('\n\n')}`
}
