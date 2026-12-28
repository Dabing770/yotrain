// The exercises of Stewart's Calculus (7th edition): where they stand in the book, for the site.
// Usage: node scripts/build-calculus.mjs   (after calculus-places.py, which finds the places in the PDF)
//
// The book is under copyright, so there is no text and no picture of it here: only numbers of exercises and pages,
// titles of sections, and corners of rectangles. The site cuts the exercises out of the reader's own PDF.
//   public/data/calculus.json         the sets, with the page of every exercise and of every answer
//   public/data/exams/calc-….json     one set: [page, left, top, right, bottom] of its pieces, in points
// Pages count from the first page of the preview (the PDF has 26 before it); src/lib/book.ts says what is printed on them.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const EXAMS = path.join(ROOT, 'public', 'data', 'exams')
const FRONT = 26
const CHAPTERS = [
  'Functions and Models', 'Limits and Derivatives', 'Differentiation Rules', 'Applications of Differentiation', 'Integrals',
  'Applications of Integration', 'Techniques of Integration', 'Further Applications of Integration', 'Differential Equations',
  'Parametric Equations and Polar Coordinates', 'Infinite Sequences and Series', 'Vectors and the Geometry of Space', 'Vector Functions',
  'Partial Derivatives', 'Multiple Integrals', 'Vector Calculus', 'Second-Order Differential Equations', 'Appendixes',
]
const SUFFIX = { check: 'c', quiz: 't', review: 'r', plus: 'p' }

const places = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'calculus-places.json'), 'utf8'))
/** The page a chapter opens on: the one before its first section. */
const opening = (ch) => places.find((s) => s.chapter === ch && s.kind === 'sec').page - 1
const local = (l) => l.map(([page, ...box]) => [page - FRONT, ...box])

for (const f of fs.readdirSync(EXAMS)) if (f.startsWith('calc-')) fs.rmSync(path.join(EXAMS, f))
const sets = places.map((s) => {
  const id = `calc-${s.kind === 'sec' ? s.code.toLowerCase().replace('.', '-') : `${s.chapter}-${SUFFIX[s.kind]}`}`
  const chapterTitle = CHAPTERS[s.chapter - 1]
  // the title is that of the review otherwise: "Exercises"
  const title = s.kind === 'review' ? 'Review Exercises' : s.title
  const pages = []
  for (const [[page]] of s.items) {
    if (pages.at(-1)?.[0] === page - FRONT) pages.at(-1)[1]++
    else pages.push([page - FRONT, 1])
  }
  const answers = []
  for (const [n, [[page]]] of Object.entries(s.answers).map(([n, l]) => [Number(n), l])) {
    if (answers.at(-1)?.[0] === page - FRONT) answers.at(-1).push(n)
    else answers.push([page - FRONT, n])
  }
  fs.writeFileSync(
    path.join(EXAMS, `${id}.json`),
    JSON.stringify({ items: s.items.map(local), leads: s.leads.map(([from, to, l]) => [from, to, local(l)]), intro: local(s.intro), answers: Object.fromEntries(Object.entries(s.answers).map(([n, l]) => [n, local(l)])) }),
  )
  return {
    id,
    kind: s.kind,
    code: s.kind === 'sec' ? s.code : String(s.chapter),
    title,
    chapter: s.chapter,
    chapterTitle,
    // what explains it: the section, the introduction to the problems, or for a review the chapter
    theory: s.kind === 'sec' ? { code: s.code, title: s.title, page: s.page } : s.kind === 'plus' ? { code: `${s.chapter}`, title: s.title, page: s.page } : { code: `${s.chapter}`, title: chapterTitle, page: opening(s.chapter) },
    pages,
    answers,
  }
})
fs.writeFileSync(path.join(ROOT, 'public', 'data', 'calculus.json'), JSON.stringify(sets))
console.log(`Calculus: ${sets.length} sets, ${places.reduce((n, s) => n + s.items.length, 0)} exercises, ${places.reduce((n, s) => n + Object.keys(s.answers).length, 0)} answers`)
