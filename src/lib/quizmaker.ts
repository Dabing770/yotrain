import { useSyncExternalStore } from 'react'
import { createRenderer } from '../../shared/render.mjs'
import { allQuestions, loadExam, loadIndex, type Index } from '../data'
import type { Lang } from '../i18n'
import { actions, getDb, getSettings, uid, type Quiz, type QuizItem, type Settings } from '../store'
import { PROMPT_LANG, streamChat } from './deepseek'
import { forCheck, ITEM_MARK, planSlots, readItems, readLetter, replaceSlot, shuffled, toItem, QUIZ_SIZE, type Kind, type Slot } from './quiz'

/**
 * Writes a new multiple-choice set with DeepSeek. Every question is solved a second time in a request
 * of its own that does not know the intended answer; where the two disagree, the question is dropped
 * and another one is written. Like the coach, this lives outside the page, so it goes on while another
 * page is open.
 */

/** Questions per request: requests run side by side, and a short answer is not cut off. */
const GROUP = 5
/** The first round and the ones that replace dropped questions. */
const ROUNDS = 4

// ------------------------------------------------------------------ what the AI is told
const KIND: Record<Kind, string> = {
  calc: 'a one- or two-step calculation; the options are results with units',
  concept: 'conceptual: which statement is true, or which explanation is right',
  ratio: 'proportional reasoning: how a quantity changes when another one is doubled, halved, …; no long calculation',
  situation: 'an everyday or laboratory situation: what happens, or which law or quantity explains it',
  estimate: 'an order of magnitude, a unit check or a sensible estimate',
}

const WRITER = `You write multiple-choice items for question 1 of the Finnish matriculation examination in physics (fysiikan ylioppilaskoe, osa 1, "Monivalintatehtäviä fysiikan eri osa-alueilta"). Each item is worth 2 points: right 2, wrong 0.

Level: exactly that of the real question 1, for a student who has taken the modules FY1–FY8 (LOPS 2021). An item tests whether the student understands a law or can use it in one or two steps, in 1–3 minutes, with a calculator and the usual table book. Neither bare recall of a definition nor a long calculation, and nothing beyond the upper-secondary syllabus.

Every item:
- is in Finnish, in the matter-of-fact style of the exam, 1–4 short sentences, and stands on its own;
- has exactly four options, of which exactly ONE is right beyond doubt. The three wrong ones come from typical mistakes (a forgotten square or factor, a wrong law, a wrong direction, a common misconception), are clearly wrong for somebody who knows the matter, and look like the right one in length and form;
- never has options like "kaikki edelliset" or "ei mikään edellisistä", nor two options that mean the same;
- needs no picture: there is none, so never refer to a figure or a graph. Give every value that is needed and is not in the table book. A small Markdown table is allowed;
- has numbers that work out. Numerical options differ by at least 15 % from each other. Decimal comma (9,81), a space before the unit, mathematics and quantities in LaTeX between $ signs, units upright: $a = 2{,}5\\ \\mathrm{m/s^2}$.

First solve the item yourself in [WORK]; only then write the options. If the item turns out unclear or its numbers do not work out, change it before you go on.

The explanation [WHY] is for the student, in {LANG}: 2–4 sentences with the law that decides it, the short calculation if there is one, and why the most tempting wrong option is wrong. The order of the options is changed afterwards, so never call an option A, B, C or D or "the first one" there; refer to its content.{TERMS}

Answer with the items only, in exactly this form and nothing around it (plain text, no JSON, no code block, every tag at the start of a line):
=====ITEM 1=====
[QUESTION]
the question
[WORK]
your own short solution
[A] first option
[B] second option
[C] third option
[D] fourth option
[ANSWER] C
[WHY]
the explanation`

const CHECKER = `You check multiple-choice items for the Finnish matriculation examination in physics before students see them. The items are in Finnish, at the level of the upper-secondary modules FY1–FY8. You are not told which option is meant to be right.

Solve every item yourself from the beginning: name the law, calculate, then compare with each of the four options. Do not guess, and do not choose an option just because it is the closest one. The answer is NONE if no option is right, if more than one could be defended, if a needed value is missing, if the item refers to a picture, or if its physics is wrong.

Answer for every item in exactly this form and nothing around it (every tag at the start of a line):
=====ITEM 1=====
[WORK]
your solution, 1–5 lines
[ANSWER] one letter A, B, C or D, or NONE`

/** Past question 1s without pictures, as examples of the level. */
const SAMPLES = ['fy-2021-kevat', 'fy-2022-kevat', 'fy-2024-syksy']

async function loadSample() {
  try {
    const exam = await loadExam(shuffled(SAMPLES)[0])
    return allQuestions(exam)[0].md.trim()
  } catch {
    return '' // it helps with the level, but the set can be written without it
  }
}

const describe = (s: Slot, n: number) =>
  [
    `ITEM ${n}: ${s.module}, topic "${s.title}". Kind: ${KIND[s.kind]}.`,
    ...(s.known.length ? ['  Already asked, so ask something else:', ...s.known.map((q) => `  - ${q.replace(/\s+/g, ' ').slice(0, 200)}`)] : []),
  ].join('\n')

// ------------------------------------------------------------------ writing and checking
/** Formulas that cannot be shown make a question useless. */
function renders(item: QuizItem) {
  const errors: { tex: string; message: string }[] = []
  const { render } = createRenderer({ html: false, errors })
  for (const text of [item.q, item.why, ...item.options]) render(text)
  return !errors.length
}

const groups = <T,>(list: T[]) => Array.from({ length: Math.ceil(list.length / GROUP) }, (_, i) => list.slice(i * GROUP, (i + 1) * GROUP))

/** The key, the balance or the request itself is wrong: trying again would not help. */
const hopeless = (e: unknown) => [400, 401, 402, 403, 404].includes((e as { status?: number }).status ?? 0)

type Place = { n: number; slot: Slot }
export type SlotState = 'wait' | 'written' | 'ok'
type Report = (slots: SlotState[], replacing: number) => void

/** Write the questions of `places` and keep those that pass the check. */
async function writeAndCheck(settings: Settings, places: Place[], sample: string, lang: Lang, onState: (n: number, state: SlotState) => void, signal: AbortSignal) {
  const system = WRITER.replace('{LANG}', PROMPT_LANG[lang]).replace('{TERMS}', lang === 'fi' ? '' : ' Give the Finnish term in parentheses when you first name a concept.')
  const user = `${sample ? `A real question 1, only as an example of the level and the style. Do not copy or vary its items:\n\n<example>\n${sample}\n</example>\n\n` : ''}Write these ${places.length} items:\n\n${places.map((p, i) => describe(p.slot, i + 1)).join('\n')}`

  let text = ''
  let seen = 0
  await streamChat(
    settings,
    [{ role: 'system', content: system }, { role: 'user', content: user }],
    (chunk) => {
      text += chunk
      // an item is written once the next one begins
      const begun = [...text.matchAll(ITEM_MARK)].length
      while (seen < begun - 1 && seen < places.length) onState(places[seen++].n, 'written')
    },
    signal,
    1,
  )
  const fields = readItems(text)
  const written = places.flatMap((p, i) => {
    const item = toItem(fields.get(i + 1), p.slot, uid())
    const good = item && renders(item)
    onState(p.n, good ? 'written' : 'wait')
    return good ? [{ ...p, item }] : []
  })
  if (!written.length) return []

  let verdict = ''
  await streamChat(
    settings,
    [
      { role: 'system', content: CHECKER },
      { role: 'user', content: written.map((w, i) => forCheck(w.item, i + 1)).join('\n\n') },
    ],
    (chunk) => (verdict += chunk),
    signal,
    0,
  )
  const answers = readItems(verdict)
  return written.filter((w, i) => {
    const agrees = readLetter(answers.get(i + 1)?.ANSWER) === w.item.answer
    onState(w.n, agrees ? 'ok' : 'wait')
    return agrees
  })
}

/** Ten checked questions on random topics; fewer if some could not be replaced in time. */
export async function makeItems(settings: Settings, index: Index, lang: Lang, report: Report, signal: AbortSignal): Promise<QuizItem[]> {
  if (!settings.apiKey.trim()) throw new Error('Missing API key')
  const db = getDb()
  const sample = await loadSample()
  const slots: SlotState[] = Array.from({ length: QUIZ_SIZE }, () => 'wait')
  const items: (QuizItem | undefined)[] = slots.map(() => undefined)
  const used: string[] = []
  let open: Place[] = planSlots(index, db).map((slot, n) => ({ n, slot }))
  let error: unknown

  for (let round = 0; round < ROUNDS && open.length; round++) {
    const replacing = round ? open.length : 0
    report([...slots], replacing)
    const set = (n: number, state: SlotState) => {
      slots[n] = state
      report([...slots], replacing)
    }
    const results = await Promise.allSettled(groups(open).map((g) => writeAndCheck(settings, g, sample, lang, set, signal)))
    signal.throwIfAborted()
    for (const r of results) {
      if (r.status === 'fulfilled') r.value.forEach((w) => (items[w.n] = w.item))
      else error = r.reason
    }
    if (error && (hopeless(error) || results.every((r) => r.status === 'rejected'))) break
    used.push(...open.map((p) => p.slot.code))
    // a question whose request failed may still be shown as written
    open = open.filter((p) => !items[p.n]).map((p) => ({ n: p.n, slot: replaceSlot(index, db, p.slot, used) }))
    for (const p of open) slots[p.n] = 'wait'
  }
  const done = items.filter((x): x is QuizItem => !!x)
  if (!done.length) throw error ?? new Error('No question passed the check')
  return done
}

// ------------------------------------------------------------------ the one running
export type MakerState = {
  /** null = nothing is being written */
  slots: SlotState[] | null
  /** questions being replaced after the check */
  replacing: number
  error: string
  /** the set just finished, until its page is opened */
  ready: string | null
}
let state: MakerState = { slots: null, replacing: 0, error: '', ready: null }
let running: AbortController | null = null
const subs = new Set<() => void>()
function set(patch: Partial<MakerState>) {
  state = { ...state, ...patch }
  subs.forEach((f) => f())
}
export const useMaker = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => state,
  )

const blank = (items: QuizItem[], extra: Partial<Quiz>): Quiz => {
  const now = Date.now()
  return { id: uid(), createdAt: now, updatedAt: now, model: '', items, picks: items.map(() => null), elapsedSec: 0, ...extra }
}

export const maker = {
  async start() {
    if (running) return
    const run = new AbortController()
    running = run
    set({ slots: Array.from({ length: QUIZ_SIZE }, () => 'wait'), replacing: 0, error: '', ready: null })
    try {
      const settings = getSettings()
      const lang: Lang = settings.feedbackLang === 'ui' ? settings.lang : settings.feedbackLang
      const items = await makeItems(settings, await loadIndex(), lang, (slots, replacing) => running === run && set({ slots, replacing }), run.signal)
      if (running !== run) return
      const quiz = blank(items, { model: settings.model })
      actions.addQuiz(quiz)
      set({ slots: null, ready: quiz.id })
    } catch (e) {
      if (running === run) set({ slots: null, error: String((e as Error).message || e) })
    } finally {
      if (running === run) running = null
    }
  },
  stop() {
    const run = running
    running = null
    run?.abort()
    set({ slots: null, replacing: 0, error: '' })
  },
  /** The page of the finished set was opened. */
  opened() {
    if (state.ready) set({ ready: null })
  },
}

/** Do questions again, without the AI: the same ones with their options in a new order. */
export function startRedo(items: QuizItem[]) {
  const again = shuffled(items)
    .slice(0, QUIZ_SIZE)
    .map((x) => {
      const order = shuffled(x.options.map((_, i) => i))
      return { ...x, options: order.map((i) => x.options[i]), answer: order.indexOf(x.answer) }
    })
  const quiz = blank(again, { redo: true })
  actions.addQuiz(quiz)
  return quiz.id
}
