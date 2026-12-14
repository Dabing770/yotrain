import type { Grade, Settings } from '../store'
import type { Lang } from '../i18n'

const LANG_INSTRUCTION: Record<Lang, string> = {
  zh: 'Write all feedback text in Simplified Chinese. When you name a mathematical concept, add the Finnish term in parentheses the first time, e.g. 导数 (derivaatta).',
  fi: 'Write all feedback text in Finnish.',
  en: 'Write all feedback text in English.',
}

const SYSTEM = `You are an experienced censor (sensori) for the Finnish matriculation examination (ylioppilastutkinto), advanced mathematics (pitkä matematiikka). You grade one exam question at a time, the way the YTL censors do.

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
- The question text marks figures it contains as [kuva]; you cannot see them. If a figure matters, say what you assumed.
- The student's mathematics is written in LaTeX between $ signs. Answer fields in the question are shown as ＿＿＿ and dropdowns as ［a ／ b］.

Respond with a single JSON object and nothing else:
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

export type GradeInput = {
  questionTitle: string
  questionMd: string
  maxPoints: number
  answerText: string
  /** official grading instructions for this question */
  hvp?: { text: string; general: string; source: 'xml' | 'pdf'; preliminary: boolean } | null
}

function hvpBlock(h: NonNullable<GradeInput['hvp']>) {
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

function extractJson(text: string) {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end < start) throw new Error('No JSON in response')
  return JSON.parse(text.slice(start, end + 1))
}

async function chat(settings: Settings, messages: { role: string; content: string }[], json: boolean, signal?: AbortSignal) {
  const url = settings.baseUrl.replace(/\/+$/, '') + '/chat/completions'
  const body: Record<string, unknown> = { model: settings.model, messages, stream: false }
  if (json) body.response_format = { type: 'json_object' }
  if (!/reasoner/.test(settings.model)) body.temperature = 0.2
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey.trim()}` },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok) {
    let detail = ''
    try {
      const j = await res.json()
      detail = j?.error?.message || JSON.stringify(j)
    } catch {
      detail = await res.text().catch(() => '')
    }
    const err = new Error(`HTTP ${res.status}${detail ? ': ' + detail : ''}`)
    ;(err as Error & { status?: number }).status = res.status
    throw err
  }
  const data = await res.json()
  return String(data?.choices?.[0]?.message?.content ?? '')
}

export async function gradeAnswer(settings: Settings, input: GradeInput, signal?: AbortSignal): Promise<Grade> {
  if (!settings.apiKey.trim()) throw new Error('Missing API key')
  const lang: Lang = settings.feedbackLang === 'ui' ? settings.lang : settings.feedbackLang
  const user = `QUESTION: ${input.questionTitle} (max ${input.maxPoints} p.)

${input.questionMd}

${input.hvp ? hvpBlock(input.hvp) : ''}
---
STUDENT'S ANSWER:

${input.answerText.trim() || '(empty)'}`
  const messages = [
    { role: 'system', content: SYSTEM + '\n\n' + LANG_INSTRUCTION[lang] },
    { role: 'user', content: user },
  ]
  let content: string
  try {
    content = await chat(settings, messages, true, signal)
  } catch (e) {
    // Some models reject response_format; retry once without it.
    if ((e as { status?: number }).status === 400) content = await chat(settings, messages, false, signal)
    else throw e
  }
  const j = extractJson(content)
  const max = input.maxPoints
  const clamp = (n: unknown, m: number) => Math.max(0, Math.min(m, Math.round(Number(n) || 0)))
  return {
    score: clamp(j.score, max),
    max,
    summary: String(j.summary ?? ''),
    parts: Array.isArray(j.parts)
      ? j.parts.map((p: Record<string, unknown>) => ({
          label: String(p.label ?? ''),
          score: Number(p.score) || 0,
          max: Number(p.max) || 0,
          comment: p.comment ? String(p.comment) : undefined,
        }))
      : [],
    mistakes: Array.isArray(j.mistakes) ? j.mistakes.map(String) : [],
    suggestions: Array.isArray(j.suggestions) ? j.suggestions.map(String) : [],
    solution: String(j.solution ?? ''),
    alternatives: Array.isArray(j.alternatives)
      ? j.alternatives
          .filter((x: Record<string, unknown>) => x && x.solution)
          .slice(0, 3)
          .map((x: Record<string, unknown>) => ({ title: String(x.title ?? ''), solution: String(x.solution) }))
      : [],
    model: settings.model,
    at: Date.now(),
    hvp: input.hvp ? input.hvp.source : 'none',
  }
}

const HINT_SYSTEM = `You are a patient tutor helping a Finnish upper-secondary student practise a matriculation exam question in advanced mathematics (pitkä matematiikka). The student asks for a hint.

Rules:
- Give ONLY the next small step: a guiding question, the idea or theorem to use, or what to compute next. 1–3 short sentences.
- Never give the final answer, a full solution, or the numbers the student is supposed to find. Do not quote the official grading instructions.
- Look at the student's work so far: if it contains a mistake, point to where (not how to fix it completely); if they are on a good path, encourage the next step.
- If the student has not started and the problem can be approached in several ways, briefly name 2–3 possible approaches in one line each (e.g. "by hand: …", "with CAS: …", "geometrically: …") and let them choose.
- Each new hint should go a little further than the previous hints, without repeating them.
- Write mathematics in LaTeX between $ signs.
Respond with a JSON object: {"hint": "<the hint in Markdown>"}`

export type HintInput = {
  questionTitle: string
  questionMd: string
  officialText?: string
  answerText: string
  previous: string[]
}

export async function getHint(settings: Settings, input: HintInput, signal?: AbortSignal): Promise<string> {
  if (!settings.apiKey.trim()) throw new Error('Missing API key')
  const lang: Lang = settings.feedbackLang === 'ui' ? settings.lang : settings.feedbackLang
  const user = `QUESTION: ${input.questionTitle}

${input.questionMd}
${input.officialText ? `\n---\nOFFICIAL GRADING INSTRUCTIONS (for you only, to know the correct path; never reveal them):\n${input.officialText}\n` : ''}
---
STUDENT'S WORK SO FAR:
${input.answerText.trim() || '(nothing yet)'}

---
HINTS ALREADY GIVEN (${input.previous.length}):
${input.previous.map((h, i) => `${i + 1}. ${h}`).join('\n') || '(none)'}`
  const messages = [
    { role: 'system', content: HINT_SYSTEM + '\n\n' + LANG_INSTRUCTION[lang] },
    { role: 'user', content: user },
  ]
  let content: string
  try {
    content = await chat(settings, messages, true, signal)
  } catch (e) {
    if ((e as { status?: number }).status === 400) content = await chat(settings, messages, false, signal)
    else throw e
  }
  try {
    return String(extractJson(content).hint ?? '').trim() || content.trim()
  } catch {
    return content.trim()
  }
}

export async function testConnection(settings: Settings) {
  const reply = await chat(settings, [{ role: 'user', content: 'Reply with the single word: ok' }], false)
  return reply.trim()
}
