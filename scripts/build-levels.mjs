// Finds out how hard every past exam was and adds it to the index, for the grade forecast.
// Usage: node scripts/build-levels.mjs   (after build-data.mjs and build-practice.mjs: it completes their index)
//
// YTL sets the limits of an exam so that a grade means the same every time: a hard exam has low limits. So an
// exam is as hard as it takes for the examinees of the country to get the usual grades with its limits. The
// usual grades are the average of the spring exams, when most students take them (scripts/grade-shares.json).
// One number cannot fit six limits exactly, so the index also gets the totals where the model itself puts
// them (`marks`): with these, the examinees of the country get exactly the usual grades.
import fs from 'node:fs'
import path from 'node:path'
import { runnerImport } from 'vite'

const ROOT = path.resolve(import.meta.dirname, '..')
const DATA = path.join(ROOT, 'public', 'data')
const INDEX = path.join(DATA, 'index.json')
const GRADES = ['L', 'E', 'M', 'C', 'B', 'A', 'I']
const index = JSON.parse(fs.readFileSync(INDEX, 'utf8'))
const counts = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'grade-shares.json'), 'utf8'))
const { estimate, limitsOf, sit } = (await runnerImport(path.join(ROOT, 'src/lib/examModel.ts'))).module
const problems = []
const round = (x, digits) => Number(x.toFixed(digits))

// --- what guessing gives in questions with choice items
const past = index.exams.filter((e) => !e.practice && !e.book)
const byId = new Map(index.questions.map((q) => [q.id, q]))
for (const e of index.exams)
  for (const q of JSON.parse(fs.readFileSync(path.join(DATA, 'exams', `${e.id}.json`), 'utf8')).parts.flatMap((p) => p.questions)) {
    const mean = (points) => points.reduce((a, b) => a + b, 0) / points.length
    const guess = (q.choices ?? []).reduce((sum, c) => sum + (c.points ? mean(c.points) : 0), 0) / q.points
    const meta = byId.get(q.id)
    delete meta.guess
    if (guess > 0) meta.guess = round(guess, 3)
  }

// --- the usual grades
index.national = {}
for (const subject of ['ma', 'fy']) {
  const springs = past.filter((e) => e.subject === subject && e.season === 'kevat' && counts[e.id])
  const shares = springs.map((e) => {
    const total = GRADES.reduce((n, g) => n + counts[e.id][g], 0)
    return GRADES.map((g) => counts[e.id][g] / total)
  })
  index.national[subject] = GRADES.map((_, i) => round(shares.reduce((n, s) => n + s[i], 0) / shares.length, 4))
}

// --- the difficulty of every exam
const logit = (p) => Math.log(p / (1 - p))
/** "at least this grade", from L to A */
const upTo = (shares) => shares.slice(0, 6).map((_, i) => shares.slice(0, i + 1).reduce((a, b) => a + b, 0))
for (const subject of ['ma', 'fy']) {
  const questions = index.questions.filter((q) => (q.id.startsWith('fy-') ? 'fy' : q.id.startsWith('bop-') ? 'bop' : 'ma') === subject)
  const topics = [...new Set(questions.flatMap((q) => q.topics))].filter((t) => t !== 'fymix').sort()
  const everybody = estimate([], topics)
  const usual = upTo(index.national[subject])
  for (const e of past.filter((x) => x.subject === subject)) {
    const limits = limitsOf(e.boundaries).map((x) => x - 0.5) // totals are whole points
    const all = (level) => sit({ ...e, level }, questions, limits, everybody, { sittings: 4000 })
    const grades = (level) => upTo(all(level).odds)
    const off = (level) => grades(level).reduce((sum, p, i) => sum + logit(p) - logit(usual[i]), 0)
    let easy = -4
    let hard = 4
    for (let i = 0; i < 14; i++) {
      const middle = (easy + hard) / 2
      if (off(middle) > 0) easy = middle
      else hard = middle
    }
    e.level = round((easy + hard) / 2, 2)
    const totals = all(e.level).totals.sort((a, b) => b - a)
    e.marks = usual.map((p) => round(totals[Math.round(p * totals.length)], 1))
    const worst = Math.max(...e.marks.map((x, i) => Math.abs(x - limits[i])))
    console.log(`${e.id.padEnd(14)} ${e.level.toFixed(2).padStart(5)}   ${e.marks.map((x, i) => `${GRADES[i]} ${x} (${limits[i] + 0.5})`).join('  ')}`)
    if (worst > 10) problems.push(`${e.id}: a limit is ${worst.toFixed(0)} points from where the model expects it; is it right?`)
  }
}
fs.writeFileSync(INDEX, JSON.stringify(index))
if (problems.length) {
  for (const p of problems) console.log('  - ' + p)
  process.exit(1)
}
