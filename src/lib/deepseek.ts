import type { Grade, PartScore, Settings } from '../store'
import type { HvpKind } from '../data'
import { isBook, type Subject } from '../subjects'
import { translate, type Lang } from '../i18n'
import { readObjects, type Obj, type Shape } from './aijson'

const LANG_INSTRUCTION: Record<Lang, string> = {
  zh: 'Write all feedback text in Simplified Chinese. When you name a mathematical or physical concept, add the Finnish term in parentheses the first time, e.g. 导数 (derivaatta).',
  fi: 'Write all feedback text in Finnish.',
  en: 'Write all feedback text in English.',
}

/** The textbooks are in English: their own words help there more than the Finnish ones. */
const langRule = (lang: Lang, s: Subject) =>
  isBook(s)
    ? { zh: `Write all feedback text in Simplified Chinese. When you name a mathematical concept, add the English term of the book in parentheses the first time, e.g. ${s === 'bop' ? '逆否命题 (contrapositive)' : '链式法则 (Chain Rule)'}.`, fi: `${LANG_INSTRUCTION.fi} When you name a mathematical concept, add the English term of the book in parentheses the first time.`, en: LANG_INSTRUCTION.en }[lang]
    : LANG_INSTRUCTION[lang]

const SUBJECT_EN: Record<Subject, string> = {
  ma: 'advanced mathematics (pitkä matematiikka)',
  fy: 'physics (fysiikka)',
  bop: 'mathematical proof',
  calc: 'calculus',
}

const PHYSICS_RULES = `
Physics answers (these rules give way to the official grading instructions):
- A calculation needs the principle or law with its symbols explained, the equation solved for the wanted quantity, the values put in with their units, and a result with the right unit and a sensible number of significant figures (normally as many as the least accurate given value). A missing or wrong unit, or clearly wrong accuracy, usually costs about 1 point; carrying an earlier error onwards correctly does not cost points twice.
- Explanations must name the physical phenomenon or law and connect it to the situation; a bare claim earns little.
- Diagrams (force diagrams, field lines, ray diagrams) must show the right forces or directions, their points of application and sensible relative lengths. Graphs need axes with quantities and units, the data points and a fitted line; a slope is read from the line, not from single data points.
- Constants may be taken from tables; accept small differences caused by rounding or by g = 9.8 or 9.81 m/s².`

const BOOK_RULES = `
Exercises of Book of Proof (this is NOT an exam question and there are no YTL instructions; where these rules differ from those above, these win):
- The student works through the textbook on their own. Use its definitions: the natural numbers are 1, 2, 3, …; n is even if n = 2a for an integer a, odd if n = 2a+1; a | b if b = ac for an integer c; a ≡ b (mod n) if n | (a−b).
- A proof must be complete and correct: what is assumed and what is to be shown is clear, every step follows, definitions are used properly, quantifiers stand in the right order, the cases cover everything, and an induction has its base case and its inductive step. Name the first step that does not follow. Examples do not prove a general statement and earn at most 1 point; one counterexample does disprove it.
- Any valid method earns full points, also one other than the book's, unless the exercise asks for a certain method.
- A small gap or slip costs 1–2 points; a proof with the right idea but a hole in its central step gets about half; assuming what is to be proved earns little.
- "Prove or disprove", "true or false": the right verdict without its argument earns at most a third.
- Computations, truth tables, lists of sets, translations and sketches: grade the results; working is not needed unless the exercise asks to explain. Accept every equivalent form.
- An infinite set cannot be written out to its last element, and the book does not expect it: "list the elements" is done completely by a few elements that make the pattern clear and "…" on every side where the set goes on, e.g. {…, −1, 2, 5, …} for {3x+2 : x ∈ ℤ}. Never take points off for the "…", for how many elements are shown, for their order or for one written twice. Take them off only if an element is wrong or missing between those shown, if the pattern cannot be told, if a side that goes on has no "…", or if a finite set is given one that hides what its elements are.
- With sub-questions (a), (b), … divide the maximum evenly over them, round only the total, and list them in "parts" only if whole points can be given; otherwise leave "parts" empty and say in "mistakes" which ones are wrong.
- Before you take a point off, compare the answer with your own solution. If both say the same, or yours only differs in form, in length or in how many elements it shows, the answer is right and gets full points. A deduction needs a statement that is false, a step that is missing, or something the exercise asks for that is not there; what could merely be nicer goes into "suggestions" and costs nothing. If your suggestion would be what the student already wrote, there was no mistake: correct the score.
- The answer may be in any language. Write "solution" the way the book writes proofs: full sentences, one idea at a time.`

const CALC_RULES = `
Exercises of Calculus: Early Transcendentals (this is NOT an exam question and there are no YTL instructions; where these rules differ from those above, these win):
- The student works through the textbook on their own. The exercise is a picture of the printed page: read every sign of it, also small exponents, primes, limits of integrals and the figures. If a sign cannot be read for certain, say in "summary" how you read it, and do not take points off for the other reading.
- If the answer from the back of the book is given, it settles which results are right; it shows results only, so the student's working may take any way there. The book is not always complete: answers to "explain", "prove" and "show that" are often left out, and then you decide.
- Accept every equivalent form: another but equal expression, a different constant of integration, sin²x/2 for −cos 2x/4, an exact value for a decimal one or the reverse unless the exercise asks for one of them, an answer in other letters that are explained. Before you call a result wrong, check that it is really different: put in a number, or differentiate an antiderivative.
- Computations, limits, derivatives, integrals, graphs, tables and "true or false" with a reason: grade the results and, where the exercise asks for it, the reason. A right result with little working gets full points; the working only has to be complete where the exercise says "show", "prove", "explain", "use the definition" or names the method to use. If a method is named, another one costs about a third.
- "+ C" missing from an indefinite integral, a missing unit in an applied exercise, or a slip in the last step costs 1 point; a right method with an error on the way gets about half or more; a wrong method earns little. Do not take points off twice for one error that is carried on correctly.
- A sketched graph needs the right shape and the features the exercise is about (intercepts, asymptotes, extreme values, concavity), not exact scale. If the exercise is marked for a graphing calculator or a computer algebra system, results read from one are fine.
- With sub-questions (a), (b), … divide the maximum evenly over them, round only the total, and list them in "parts" only if whole points can be given; otherwise leave "parts" empty and say in "mistakes" which ones are wrong.
- Before you take a point off, compare the answer with your own solution and with the answer of the book. A deduction needs a statement that is false, a step that is missing although the exercise asks for it, or something the exercise asks for that is not there; what could merely be nicer goes into "suggestions" and costs nothing.
- The answer may be in any language. "solution" shows the working step by step, with the rule used at each step.`

const CALC_OPENING = `You are an experienced university teacher of calculus. You grade one exercise from the textbook Calculus: Early Transcendentals (James Stewart, 7th edition) at a time.
`

const BOOK_OPENING = `You are an experienced university teacher of a first course in mathematical proof. You grade one exercise from the textbook Book of Proof (Richard Hammack) at a time.
`

const EXAM_OPENING = `You are an experienced censor (sensori) for the Finnish matriculation examination (ylioppilastutkinto), {SUBJECT}. You grade one exam question at a time, the way the YTL censors do.
`

const SYSTEM = `{OPENING}
Grading rules:
- If OFFICIAL GRADING INSTRUCTIONS (YTL "hyvän vastauksen piirteet") are given, they are authoritative: follow them line by line and give exactly the points they list. They override the generic rules below. How to read them:
  - Each row ends with its points ("3 p." or a bare number); several points on one row may be separated with "/" or "+".
  - "TAI" separates alternative solution paths; give the points of the best matching path only.
  - Rows with a minus sign (−1, −2, max N, "−0") are deductions or caps that apply when the described error occurs.
  - "Vastaus riittää" = the correct answer alone earns the points; "täsmälleen" = only if this and all earlier steps are correct; "STOP" = later points require this condition; "Alkupisteitä" = only if no other points are earned; "riippumaton" = can be earned independently of earlier rows.
  - "Hyväksytyt vastaukset" lists accepted short answers with their points; "Oikea vaihtoehto" is the correct option of a choice item.
  - The instructions need not list every valid method: grade a different correct method by equivalent steps.
  - If the instructions say they come from PDF text, formulas there may be garbled (fractions split over lines, exponents flattened like x2 for $x^2$); read them sensibly.
- Award an integer score from 0 to the question's maximum. Sub-questions have their own maxima, written in the question as "(n p.)".
- First solve the question yourself, carefully, so you know the correct results.
- Answer-only items ("Anna pelkkä vastaus", multiple choice, fill-in blanks, "Oikea vastaus 2 p., väärä vastaus 0 p."): award the stated points only for a correct answer; no partial credit unless the question says so.
- Items that require reasoning: a correct final answer without justification earns little. Give credit for a correct method, correct intermediate results and clear reasoning; deduct for calculation errors, missing justification, wrong notation, missing units, unsimplified or unrounded answers when the question asks for them. A single small slip typically costs 1–2 points; a conceptual error costs more.
- Unanswered sub-questions get 0. An empty answer gets 0 in total.
- Be fair and consistent, neither lenient nor harsh. Do not give points for text that is merely copied from the question.
- ＿＿＿ in the question is an answer field. What the student typed into the fields comes first in the answer, one line per field in the order of the question, starting with the sub-question number; "–" means the field was left empty. A field asks for the final result only, so do not deduct for missing working there unless the question asks for it, and accept equivalent plain-text notation (e.g. 14(2x-1)^6, 0,5 or 1/2) unless the question demands a certain form.
- Pictures are marked in the text: [kuva Q1], [kuva Q2], … are figures of the question; [kuva A1], [kuva A2], … are pictures in the student's answer: screenshots (e.g. CAS or GeoGebra output, a graph, a table) or photos of work the student wrote by hand on paper. The pictures that could be sent follow the text, each labelled with its marker.
  - A screenshot is a legitimate part of a YO answer: read it carefully and grade its content as the student's work, exactly as if it were typed (judge whether it shows the needed steps and results, and whether it is explained in the text).
  - A photo of handwritten work may be the whole answer, or part of it. Read it line by line and grade it exactly like a typed answer, with the same rules for steps, units and justification. Ignore what is crossed out. Do not mark the student down for handwriting or for the photo itself. If part of it cannot be read (blurred, cut off, too small, too dark), say in "summary" which part could not be read and grade only what can be read; never guess what an unreadable part says.
  - The student does not see the marker names: in your feedback refer to pictures in words ("the figure", "your CAS screenshot", "your photo"), never as [kuva …].
  - If a marker has no picture attached, you cannot see it. For a question figure, say what you assumed. For a student's screenshot or photo, do NOT treat it as missing work and do not invent its content: grade the rest, and say in "summary" that the picture could not be checked.
- Choice items are shown in the question as a list of "- [ ]" lines, as a list after "Vaihtoehdot:" or as ［a ／ b］. What the student picked stands in the answer after the item's number, in the order of the question; "–" means no choice, and "kuva 2" means the second picture among the options.
- If CHOICE ITEMS SCORED WITH THE OFFICIAL KEY are given, their points are final: list them in "parts" under the same labels with the same points, count them in the total, and use each "comment" to explain in one sentence why the right option is right and, if the student was wrong, what the misconception was.
- [video, jota et näe] marks a video in the question that you cannot see; rely on the text and the grading instructions.
- The student's formulas are written in LaTeX between $ signs. Answer fields in the question are shown as ＿＿＿.

Respond with exactly one JSON object for the whole question and nothing else (sub-questions go into "parts", not into objects of their own; no second version after it):
{
  "score": <integer total>,
  "max": <integer maximum of the question>,
  "parts": [{"label": "1.1", "score": <int>, "max": <int>, "comment": "<short>"}],
  "summary": "<2–4 sentences: overall assessment>",
  "mistakes": ["<each error and how many points it cost>"],
  "suggestions": ["<concrete advice for writing a full-point answer>"],
  "solution": "<a complete, concise model solution in Markdown, with LaTeX between $ or $$>",
  "alternatives": [{"title": "<short name of the method>", "solution": "<another complete model solution in Markdown>"}]
}
Use "parts" only when the question has sub-questions; otherwise an empty array.
"alternatives": give 1–3 genuinely different correct methods besides "solution" whenever they exist — e.g. by hand vs. with CAS, algebraic vs. geometric, vectors vs. coordinates, a different theorem or substitution, a quicker estimate-and-verify route; if the official instructions show alternative solutions ("TAI"), include them. Each one must be complete and correct. If the problem really has only one sensible method (e.g. a pure answer-only item), use an empty array. Name the main method in "solution" with a bold first line.
In all strings, write mathematics in LaTeX between $ signs.`

const gradeSystem = (s: Subject) =>
  SYSTEM.replace('{OPENING}', () => (s === 'bop' ? BOOK_OPENING : s === 'calc' ? CALC_OPENING : EXAM_OPENING)).replace('{SUBJECT}', SUBJECT_EN[s]) + (s === 'fy' ? `\n${PHYSICS_RULES}` : s === 'bop' ? `\n${BOOK_RULES}` : s === 'calc' ? `\n${CALC_RULES}` : '')

/** Pictures for the AI, already re-encoded (null = could not be loaded). */
export type Pictures = {
  question: (string | null)[]
  questionTotal: number
  answer: (string | null)[]
  answerTotal: number
  /** what the pictures of the question show, if they are not simply its figures */
  questionLabels?: string[]
  /** the question itself is a picture: without it there is nothing to grade */
  required?: boolean
}

export type GradeInput = {
  subject: Subject
  /** choice items already scored with the official answer key */
  keyed?: PartScore[]
  questionTitle: string
  questionMd: string
  maxPoints: number
  answerText: string
  pictures?: Pictures
  /** official grading instructions for this question */
  hvp?: { text: string; general: string; source: HvpKind; preliminary: boolean } | null
  /** Book of Proof, for an exercise without a solution: solved ones of the same kind */
  similar?: Similar[]
}
export type Similar = { number: number; question: string; solution: string }

const similarBlock = (list: Similar[]) => `---
THE BOOK HAS NO SOLUTION TO THIS EXERCISE. Solutions from the back of the book to OTHER exercises with the same instruction (text taken from the PDF: formulas may be damaged). They show what form and how much detail the book accepts as a complete answer. Their results are not the results of this exercise: work those out yourself.

${list.map((x) => `EXERCISE ${x.number}: ${x.question}\nITS SOLUTION IN THE BOOK: ${x.solution}`).join('\n\n')}
`

function hvpBlock(h: NonNullable<GradeInput['hvp']>) {
  if (h.source === 'own')
    return `---
MODEL SOLUTION OF THIS EXERCISE (this is a basic course exercise, not an exam question; the solution came with it, it is NOT from YTL and lists no points):

${h.text.trim()}

Check the solution against your own. Divide the maximum evenly over the sub-questions, in whole points, and grade at the level of a basic exercise: the right method and result with the unit earn full points.
`
  if (h.source === 'answer')
    return `---
ANSWER FROM THE BACK OF THE BOOK:

${h.text}
`
  if (h.source === 'book')
    return `---
SOLUTION FROM THE BACK OF THE BOOK (text taken from the PDF: formulas may be damaged or out of order, bars over sets and figures may be missing; read it sensibly. It lists no points):

${h.text.trim()}

Check it against your own solution. It is one way to do it, not the only one, and often shorter than what a student should write.
`
  const note =
    h.source === 'pdf'
      ? '(Extracted from the official PDF as plain text: formulas may be garbled.)'
      : h.preliminary
        ? '(Preliminary version published on the exam day; the final version may add details.)'
        : '(Final version.)'
  return `---
OFFICIAL GRADING INSTRUCTIONS FOR THIS QUESTION ${note}

${h.text.trim()}

---
GENERAL GRADING RULES OF THIS EXAM (apply where the question-specific instructions say nothing):

${h.general.trim().slice(0, 8000)}
`
}

function keyBlock(parts: PartScore[]) {
  // the first line is what the student chose (✗ wrong, ✓ right), the second the right option
  const text = (p: PartScore) => (p.comment ?? '').replace(/!\[(\d+)\]\([^)]*\)/g, 'kuva $1').replace(/\s*\n/g, ' ')
  return `---
CHOICE ITEMS SCORED WITH THE OFFICIAL KEY (final points):

${parts.map((p) => `${p.label}: ${p.score}/${p.max} ${text(p)}`).join('\n')}
`
}

type Block = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
type Message = { role: string; content: string | Block[] }

/** Busy or briefly failing server: worth another try. */
const TRANSIENT = new Set([429, 500, 502, 503])
const RETRIES = 2

// older browsers leave `reason` empty
const aborted = (signal: AbortSignal) => signal.reason ?? new DOMException('Aborted', 'AbortError')

/** Wait, but stop at once (with the AbortError) when the request is cancelled. */
function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(aborted(signal))
    const stop = () => {
      clearTimeout(timer)
      reject(aborted(signal!))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop)
      resolve()
    }, ms)
    signal?.addEventListener('abort', stop, { once: true })
  })
}

/** 1 s, then 3 s, a little spread out; the server's Retry-After (at most 20 s) when it gives one. */
function delay(attempt: number, res?: Response) {
  const after = Number(res?.headers.get('retry-after'))
  if (after > 0) return Math.min(after, 20) * 1000
  return (attempt ? 3000 : 1000) + Math.random() * 500
}

async function httpError(res: Response) {
  // read the body once: as JSON if it is JSON, else as text (e.g. a proxy's HTML page)
  const raw = await res.text().catch(() => '')
  let detail = raw.trim().slice(0, 300)
  try {
    const j = JSON.parse(raw)
    detail = j?.error?.message || JSON.stringify(j)
  } catch {
    /* not JSON */
  }
  const err = new Error(`HTTP ${res.status}${detail ? ': ' + detail : ''}`)
  ;(err as Error & { status?: number }).status = res.status
  return err
}

async function post(settings: Settings, body: Record<string, unknown>, signal?: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    let res: Response
    try {
      res = await fetch(settings.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey.trim()}` },
        body: JSON.stringify(body),
        signal,
      })
    } catch (e) {
      // the connection dropped before an answer came: try again, unless cancelled
      if (signal?.aborted || attempt >= RETRIES) throw e
      await wait(delay(attempt), signal)
      continue
    }
    if (res.ok) return res
    if (!TRANSIENT.has(res.status) || attempt >= RETRIES) throw await httpError(res)
    await res.body?.cancel().catch(() => {})
    await wait(delay(attempt, res), signal)
  }
}

async function chat(settings: Settings, messages: Message[], json: boolean, signal?: AbortSignal, model = settings.model) {
  const body: Record<string, unknown> = { model, messages, stream: false }
  if (json) body.response_format = { type: 'json_object' }
  if (!/reasoner/.test(model)) body.temperature = 0.2
  const data = await (await post(settings, body, signal)).json()
  return String(data?.choices?.[0]?.message?.content ?? '')
}

/** Send a conversation; `onText` gets the answer piece by piece as it is written. */
export async function streamChat(settings: Settings, messages: { role: string; content: string }[], onText: (chunk: string) => void, signal?: AbortSignal, temperature = 0.4) {
  if (!settings.apiKey.trim()) throw new Error('Missing API key')
  const body: Record<string, unknown> = { model: settings.model, messages, stream: true }
  if (!/reasoner/.test(settings.model)) body.temperature = temperature
  const res = await post(settings, body, signal)
  // a server that does not stream answers in one piece
  if (!res.body || /application\/json/.test(res.headers.get('content-type') ?? '')) {
    onText(String((await res.json())?.choices?.[0]?.message?.content ?? ''))
    return
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let rest = ''
  const line = (l: string) => {
    if (!l.startsWith('data:')) return
    const data = l.slice(5).trim()
    if (!data || data === '[DONE]') return
    const j = JSON.parse(data)
    if (j.error) throw new Error(j.error.message || 'Stream error')
    const text = j.choices?.[0]?.delta?.content
    if (text) onText(String(text))
  }
  for (;;) {
    const { done, value } = await reader.read()
    rest += done ? decoder.decode() : decoder.decode(value, { stream: true })
    const lines = rest.split(/\r?\n/)
    rest = done ? '' : lines.pop()!
    lines.forEach(line)
    if (done) return
  }
}

const statusOf = (e: unknown) => (e as { status?: number }).status

/** With JSON mode, if `json`; some models / image requests reject response_format, so retry once without. */
async function chatJson(settings: Settings, messages: Message[], json: boolean, signal?: AbortSignal, model?: string) {
  try {
    return await chat(settings, messages, json, signal, model)
  } catch (e) {
    if (json && statusOf(e) === 400) return chat(settings, messages, false, signal, model)
    throw e
  }
}

/** Number the question's [kuva] markers in document order: [kuva Q1], [kuva Q2], … */
export function numberQuestionFigures(md: string) {
  let n = 0
  return md.replace(/\[kuva\]/g, () => `[kuva Q${++n}]`)
}

function imageBlocks(p: Pictures): Block[] {
  const out: Block[] = []
  p.question.forEach((url, i) => {
    if (!url) return
    out.push({ type: 'text', text: `[kuva Q${i + 1}] – ${p.questionLabels?.[i] ?? 'figure of the question'}:` }, { type: 'image_url', image_url: { url } })
  })
  p.answer.forEach((url, i) => {
    if (!url) return
    out.push({ type: 'text', text: `[kuva A${i + 1}] – picture in the student's answer (a screenshot, or a photo of handwritten work):` }, { type: 'image_url', image_url: { url } })
  })
  return out
}

export type AskResult = { content: string; model: string; images: { sent: number; total: number } }

/**
 * Send one request. With pictures and a vision model configured, the pictures go along to the
 * vision model; if that request is refused (model or format not accepted), it falls back to
 * text only so grading still works, and reports that no picture was seen.
 */
async function ask(settings: Settings, system: string, text: string, pictures: Pictures | undefined, json: boolean, signal?: AbortSignal): Promise<AskResult> {
  const total = pictures ? pictures.questionTotal + pictures.answerTotal : 0
  const blocks = pictures ? imageBlocks(pictures) : []
  const vision = settings.visionModel.trim()
  if (blocks.length && vision) {
    try {
      const content = await chatJson(settings, [{ role: 'system', content: system }, { role: 'user', content: [{ type: 'text', text }, ...blocks] }], json, signal, vision)
      return { content, model: vision, images: { sent: blocks.length / 2, total } }
    } catch (e) {
      const st = statusOf(e)
      // auth, balance, rate limits and aborts are not about the pictures
      if (st === 401 || st === 402 || st === 429 || (e as Error).name === 'AbortError' || st === undefined) throw e
      if (pictures?.required) throw new Error(`${translate(settings.lang, 'calcNeedsVision')} (${(e as Error).message})`)
    }
  }
  const content = await chatJson(settings, [{ role: 'system', content: system }, { role: 'user', content: text }], json, signal)
  return { content, model: settings.model, images: { sent: 0, total } }
}

/** What was read from an answer, and how much of it seems to be missing: 0 = nothing. */
type Read<T> = { value: T; missing: number }

const AGAIN = `Your last answer to this could not be read. Answer again with exactly ONE JSON object in the form described above: opened once, closed once at the very end, and nothing before or after it. Inside the strings write every backslash twice ("\\\\frac") and put a backslash before every quotation mark.`

/**
 * Ask for JSON and read it. If the answer cannot be read or part of it is lost, ask once more, now without JSON mode:
 * then the API passes on whatever the AI writes, and the reader can make something of it.
 */
async function askJson<T>(settings: Settings, system: string, text: string, pictures: Pictures | undefined, read: (content: string) => Read<T> | undefined, signal?: AbortSignal) {
  let best: (Omit<AskResult, 'content'> & Read<T>) | undefined
  for (const json of [true, false]) {
    try {
      const { content, ...from } = await ask(settings, json ? system : `${system}\n\n${AGAIN}`, text, pictures, json, signal)
      const got = read(content)
      if (got && (!best || got.missing < best.missing)) best = { ...from, ...got }
      if (got?.missing === 0) break
      console.warn('This answer of the AI could not be read as a whole:', content)
    } catch (e) {
      if (signal?.aborted) throw e
      // a SyntaxError: the reply around the answer was cut off. Else it was refused: a first answer with gaps is still better.
      if (!(e instanceof SyntaxError) && !best) throw e
    }
  }
  if (!best) throw new Error(translate(settings.lang, 'aiUnreadable'))
  return best
}

const GRADE: Shape = {
  keys: ['score', 'max', 'parts', 'summary', 'mistakes', 'suggestions', 'solution', 'alternatives'],
  lists: { parts: ['label', 'score', 'max', 'comment'], alternatives: ['title', 'solution'] },
}

/** Points as the AI writes them: 5, "5", "5/6", "5 p."; undefined if it is anything else. */
function points(x: unknown) {
  const m = /^\s*(-?\d+(?:[.,]\d+)?)\s*(?:\/\s*\d+\s*)?(?:p\.?)?\s*$/.exec(String(x ?? ''))
  return m ? Number(m[1].replace(',', '.')) : undefined
}
const sum = (list: Obj[], key: 'score' | 'max') => list.reduce((s, o) => s + (points(o[key]) ?? NaN), 0)
const objectsIn = (x: unknown) => (Array.isArray(x) ? x.filter((o): o is Obj => !!o && typeof o === 'object') : [])
/** A text; if the AI made an object of it, the texts in it. */
const line = (x: unknown): string => (x && typeof x === 'object' ? Object.values(x).map(line).filter(Boolean).join(' – ') : String(x ?? ''))
const linesIn = (x: unknown) => (Array.isArray(x) ? x : [x]).map(line).filter((s) => s.trim())

/** The AI wrote an object for every sub-question instead of one for the question: put together. */
function joined(list: Obj[]): Obj {
  const named = list.map((o, i) => ({ o, label: String(o.label ?? objectsIn(o.parts)[0]?.label ?? i + 1) }))
  const all = (key: string) => list.flatMap((o) => (Array.isArray(o[key]) ? o[key] : []))
  return {
    score: sum(list, 'score'),
    max: sum(list, 'max'),
    parts: named.flatMap(({ o, label }) => (objectsIn(o.parts).length ? objectsIn(o.parts) : [{ ...o, label }])),
    summary: list.flatMap((o) => linesIn(o.summary)).join('\n\n'),
    mistakes: all('mistakes'),
    suggestions: all('suggestions'),
    ...(list.some((o) => o.solution) && { solution: named.flatMap(({ o, label }) => linesIn(o.solution).map((s) => `**${label}**\n\n${s}`)).join('\n\n') }),
    alternatives: all('alternatives'),
  }
}

/** The grade in an answer; undefined if it does not say how many points: that must never pass for 0 points. */
export function readGrade(content: string, max: number, keyed = false): Read<Pick<Grade, 'score' | 'summary' | 'parts' | 'mistakes' | 'suggestions' | 'solution' | 'alternatives'>> | undefined {
  const { objects, torn, intact } = readObjects(content, GRADE)
  const scored = objects.filter((o) => points(o.score) !== undefined)
  const fromList = (o: Obj) => 'label' in o || 'title' in o
  /** a sub-question or a method that has lost its place in the list */
  let stray = objects.some(fromList)
  let g: Obj | undefined
  if (scored.length < 2) {
    // one object, or one in pieces
    g = Object.assign({}, ...objects.filter((o) => !fromList(o)), ...scored)
  } else if (sum(scored, 'max') === max) {
    // the official points of choice items are found by their labels
    if (keyed && !scored.every((o) => o.label || objectsIn(o.parts).length)) return
    g = joined(scored)
    stray = false
  } else {
    // the same question again: the last one counts
    g = scored.filter((o) => points(o.max) === max).pop()
  }
  // where the form is broken, the maximum tells whether these are the points of the whole question
  if (!g || (!intact && points(g.max) !== max)) return
  // a number without a word about the answer is not a grade
  if (!('summary' in g || 'solution' in g)) return
  const parts = objectsIn(g.parts)
  const score = points(g.score) ?? (sum(parts, 'max') === max ? sum(parts, 'score') : NaN)
  if (Number.isNaN(score)) return
  const gaps = [torn, stray, parts.some((p) => points(p.score) === undefined || points(p.max) === undefined), !('summary' in g), !('solution' in g)]
  return {
    value: {
      score: Math.max(0, Math.min(max, Math.round(score))),
      summary: line(g.summary),
      parts: parts.filter((p) => p.label !== undefined || p.score !== undefined).map((p) => ({ label: line(p.label), score: points(p.score) ?? 0, max: points(p.max) ?? 0, comment: line(p.comment) || undefined })),
      mistakes: linesIn(g.mistakes),
      suggestions: linesIn(g.suggestions),
      solution: line(g.solution),
      alternatives: objectsIn(g.alternatives)
        .filter((x) => x.solution)
        .slice(0, 3)
        .map((x) => ({ title: line(x.title), solution: line(x.solution) })),
    },
    missing: intact ? 0 : gaps.filter(Boolean).length,
  }
}

export async function gradeAnswer(settings: Settings, input: GradeInput, signal?: AbortSignal): Promise<Grade> {
  if (!settings.apiKey.trim()) throw new Error('Missing API key')
  const lang: Lang = settings.feedbackLang === 'ui' ? settings.lang : settings.feedbackLang
  const user = `QUESTION: ${input.questionTitle} (max ${input.maxPoints} p.)

${numberQuestionFigures(input.questionMd)}

${input.hvp ? hvpBlock(input.hvp) : input.similar?.length ? similarBlock(input.similar) : ''}
${input.keyed?.length ? keyBlock(input.keyed) : ''}
---
STUDENT'S ANSWER:

${input.answerText.trim() || '(empty)'}`
  const max = input.maxPoints
  const read = (content: string) => readGrade(content, max, !!input.keyed?.length)
  const { value, model, images } = await askJson(settings, gradeSystem(input.subject) + '\n\n' + langRule(lang, input.subject), user, input.pictures, read, signal)
  return {
    ...value,
    max,
    model,
    at: Date.now(),
    hvp: input.hvp ? input.hvp.source : input.similar?.length ? 'similar' : 'none',
    images: images.total ? images : undefined,
  }
}

const HINT_SYSTEM = `You are a patient tutor helping {WHO}. The student asks for a hint.

Rules:
- Give ONLY the next small step: a guiding question, the idea or theorem to use, or what to compute next. 1–3 short sentences.
- Never give the final answer, a full solution, or the numbers the student is supposed to find. Do not quote the official grading instructions.
- Look at the student's work so far: if it contains a mistake, point to where (not how to fix it completely); if they are on a good path, encourage the next step.
- If the student has not started and the problem can be approached in several ways, briefly name 2–3 possible approaches in one line each (e.g. "by hand: …", "with CAS: …", "geometrically: …") and let them choose.
- Each new hint should go a little further than the previous hints, without repeating them.
- Pictures: [kuva Qn] are figures of the question, [kuva An] are pictures in the student's work: screenshots (CAS, GeoGebra, graphs) or photos of work written by hand on paper. Those that could be sent follow the text, labelled; read them as part of the student's work, ignoring what is crossed out, and say so if a part cannot be read. If one is not attached, do not guess its content. Refer to pictures in words ("the figure", "your screenshot"), never by the marker name.
- Write mathematics in LaTeX between $ signs.
Respond with a JSON object: {"hint": "<the hint in Markdown>"}`

export type HintInput = {
  subject: Subject
  questionTitle: string
  questionMd: string
  officialText?: string
  answerText: string
  previous: string[]
  pictures?: Pictures
}

export async function getHint(settings: Settings, input: HintInput, signal?: AbortSignal): Promise<string> {
  if (!settings.apiKey.trim()) throw new Error('Missing API key')
  const lang: Lang = settings.feedbackLang === 'ui' ? settings.lang : settings.feedbackLang
  const user = `QUESTION: ${input.questionTitle}

${numberQuestionFigures(input.questionMd)}
${input.officialText ? `\n---\n${input.subject === 'bop' ? 'SOLUTION FROM THE BOOK, formulas may be damaged' : input.subject === 'calc' ? 'ANSWER FROM THE BACK OF THE BOOK' : 'OFFICIAL GRADING INSTRUCTIONS'} (for you only, to know the correct path; never reveal them):\n${input.officialText}\n` : ''}
---
STUDENT'S WORK SO FAR:
${input.answerText.trim() || '(nothing yet)'}

---
HINTS ALREADY GIVEN (${input.previous.length}):
${input.previous.map((h, i) => `${i + 1}. ${h}`).join('\n') || '(none)'}`
  const who = input.subject === 'bop' ? 'a student work through an exercise of the textbook Book of Proof (Richard Hammack)' : input.subject === 'calc' ? 'a student work through an exercise of the textbook Calculus: Early Transcendentals (James Stewart)' : `a Finnish upper-secondary student practise a matriculation exam question in ${SUBJECT_EN[input.subject]}`
  const system = HINT_SYSTEM.replace('{WHO}', who) + '\n\n' + langRule(lang, input.subject)
  return (await askJson(settings, system, user, input.pictures, readHint, signal)).value
}

export function readHint(content: string): Read<string> | undefined {
  const { objects, torn } = readObjects(content, { keys: ['hint'] })
  // it may also have written the hint without JSON around it
  const text = objects.length ? line(objects[objects.length - 1].hint) : /^\s*(?:```|[{[])/.test(content) ? '' : content
  return text.trim() ? { value: text.trim(), missing: Number(torn) } : undefined
}

export const PROMPT_LANG: Record<Lang, string> = { zh: 'Simplified Chinese', fi: 'Finnish', en: 'English' }
const PROMPT_MARK = '=====PROMPT====='

const PROMPT_SYSTEM = `You are an experienced teacher preparing a Finnish upper-secondary student for the matriculation examination (ylioppilastutkinto) in {SUBJECT}. From the student's results you (1) name their weak points and (2) write a prompt that the student will paste into ANOTHER AI assistant, which will then make practice questions for them.

Part 1, the analysis, for the student: 3–6 Markdown bullets. Name the concrete skill that is missing (not just the topic) and the evidence for it. Use only the data given: if a topic has few answers or no recorded mistakes, say that the conclusion is tentative. Invent nothing.

Part 2, the prompt. The other AI knows nothing about this student or this conversation, so the prompt must stand on its own. Address that AI directly. It must contain:
- its role, the exam and syllabus (Finnish LOPS 2021, the matriculation exam in this subject) and the student's level;
- the weak points: each topic with its Finnish name, the score rate, and the typical mistakes in general terms;
- the task: exactly {COUNT} new questions, how they are divided over the weak points (more for the weakest), and the difficulty: {LEVEL};
- what each question looks like: written in Finnish in the style of the exam, with its points, solvable with upper-secondary methods, mathematics in LaTeX between $ signs, and no figure needed unless the text fully describes it;
- each question should target one named mistake; do not copy past exam questions;
- the procedure: solve every question privately first and check that the numbers work out; show only the questions; wait for the student's answers; when asked, give a hint before a solution; then grade each answer with points, explain the mistakes in {LANG}, keeping the Finnish terms in parentheses, and offer follow-up questions on what is still wrong.
Write the prompt itself in {LANG} (Finnish terms kept), as plain Markdown without a surrounding code block. Do not write the practice questions yourself.

Write both parts in {LANG}. Output exactly: the analysis, then a line with only ${PROMPT_MARK}, then the prompt. Nothing else, no headings for the two parts.`

export type PromptLevel = 'basic' | 'mixed' | 'exam'
const PROMPT_LEVEL: Record<PromptLevel, string> = {
  basic: 'basic exercises, clearly easier than the exam, one skill at a time',
  mixed: 'rising from basic exercises to exam level',
  exam: 'the level of the real exam, including its harder parts',
}

export type PromptTopic = {
  name: string
  nameFi: string
  /** 0–1 */
  avg: number
  few: boolean
  answers: { title: string; part: string; practice: boolean; score: number; max: number; hints: number; mistakes: string[] }[]
}

/** One weak topic with its answers and mistakes, as text for the AI. */
export function topicBlock(tp: PromptTopic) {
  const name = tp.name === tp.nameFi ? tp.nameFi : `${tp.nameFi} (${tp.name})`
  const lines = tp.answers.flatMap((a) => [
    `- ${a.title} [${a.practice ? 'basic exercise' : `exam part ${a.part}`}]: ${a.score}/${a.max} p.${a.hints ? `, ${a.hints} hint(s) used` : ''}`,
    ...a.mistakes.map((m) => `  - ${m}`),
  ])
  return `## ${name}: average score ${Math.round(tp.avg * 100)} %, ${tp.answers.length} question(s)${tp.few ? ', too few for a firm judgement' : ''}\n${lines.join('\n')}`
}

/** Weak points in words, and a prompt with which another AI can make questions on them. */
export async function makePracticePrompt(
  settings: Settings,
  input: { subject: Subject; topics: PromptTopic[]; count: number; level: PromptLevel },
  signal?: AbortSignal,
): Promise<{ analysis: string; prompt: string }> {
  if (!settings.apiKey.trim()) throw new Error('Missing API key')
  const lang: Lang = settings.feedbackLang === 'ui' ? settings.lang : settings.feedbackLang
  const fill: Record<string, string> = {
    SUBJECT: SUBJECT_EN[input.subject],
    COUNT: String(input.count),
    LEVEL: PROMPT_LEVEL[input.level],
    LANG: PROMPT_LANG[lang],
  }
  const system = PROMPT_SYSTEM.replace(/\{([A-Z]+)\}/g, (m, k) => fill[k] ?? m)
  const user = `THE STUDENT'S WEAKEST TOPICS, worst first (latest answer to each of the most recent questions, with the mistakes found in grading):\n\n${input.topics.map(topicBlock).join('\n\n')}`
  // plain text, not JSON: a long text full of LaTeX backslashes breaks JSON too easily
  const text = await chat(settings, [{ role: 'system', content: system }, { role: 'user', content: user }], false, signal)
  const at = text.indexOf(PROMPT_MARK)
  const prompt = (at < 0 ? text : text.slice(at + PROMPT_MARK.length)).trim()
  if (!prompt) throw new Error('Empty response')
  return { analysis: at < 0 ? '' : text.slice(0, at).trim(), prompt }
}

export async function testConnection(settings: Settings) {
  const reply = await chat(settings, [{ role: 'user', content: 'Reply with the single word: ok' }], false)
  return reply.trim()
}

/** Ask the vision model what colour a tiny test picture is; throws if pictures are not accepted. */
export async function testVision(settings: Settings) {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#d00'
  ctx.fillRect(0, 0, 32, 32)
  const reply = await chat(
    settings,
    [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'What colour is this picture? Answer with one English word.' },
          { type: 'image_url', image_url: { url: c.toDataURL('image/png') } },
        ],
      },
    ],
    false,
    undefined,
    settings.visionModel.trim(),
  )
  return reply.trim()
}
