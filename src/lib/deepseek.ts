import type { Grade, Settings } from '../store'
import type { Lang } from '../i18n'

const LANG_INSTRUCTION: Record<Lang, string> = {
  zh: 'Write all feedback text in Simplified Chinese. When you name a mathematical concept, add the Finnish term in parentheses the first time, e.g. 导数 (derivaatta).',
  fi: 'Write all feedback text in Finnish.',
  en: 'Write all feedback text in English.',
}

const SYSTEM = `You are an experienced censor (sensori) for the Finnish matriculation examination (ylioppilastutkinto), advanced mathematics (pitkä matematiikka). You grade one exam question at a time, the way the YTL censors do.

Grading rules:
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
  "solution": "<a complete, concise model solution in Markdown, with LaTeX between $ or $$>"
}
Use "parts" only when the question has sub-questions; otherwise an empty array. In all strings, write mathematics in LaTeX between $ signs.`

export type GradeInput = {
  questionTitle: string
  questionMd: string
  maxPoints: number
  answerText: string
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
    model: settings.model,
    at: Date.now(),
  }
}

export async function testConnection(settings: Settings) {
  const reply = await chat(settings, [{ role: 'user', content: 'Reply with the single word: ok' }], false)
  return reply.trim()
}
