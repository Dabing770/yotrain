// Parse the YO exam Markdown files into JSON for the web app.
// Usage: node scripts/build-data.mjs [sourceDir]
//   default sourceDir: C:/notes/Matematiikka/YO-kokeet
// Output: public/data/index.json, public/data/exams/<id>.json, public/assets/<id>/*
import fs from 'node:fs'
import path from 'node:path'
import * as yaml from 'js-yaml'
import katex from 'katex'
import { createRenderer } from '../shared/render.mjs'

const SRC = process.argv[2] || 'C:/notes/Matematiikka/YO-kokeet'
const ROOT = path.resolve(import.meta.dirname, '..')
const OUT_DATA = path.join(ROOT, 'public', 'data')
const OUT_ASSETS = path.join(ROOT, 'public', 'assets')
const TOPICS = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'topics.json'), 'utf8'))
const BOUNDARIES = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'grade-boundaries.json'), 'utf8'))
const HVP_DIR = path.join(ROOT, 'scripts', 'hvp')
const HVP_PDF = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'hvp-pdf-links.json'), 'utf8'))
const KATEX_MACROS = { '\\R': '\\mathbb{R}', '\\N': '\\mathbb{N}', '\\Z': '\\mathbb{Z}', '\\Q': '\\mathbb{Q}' }
const unesc = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

/** Grading-instruction HTML from fetch-hvp: <m>/<M> hold TeX; render them with KaTeX. */
function renderHvpHtml(html, where, problems) {
  return html.replace(/<(m|M)>([\s\S]*?)<\/\1>/g, (_, tag, tex) => {
    const src = unesc(tex)
    try {
      return katex.renderToString(src, { displayMode: tag === 'M', throwOnError: true, strict: 'ignore', macros: { ...KATEX_MACROS } })
    } catch (e) {
      problems.push(`${where}: KaTeX: ${e.message} :: ${src}`)
      return katex.renderToString(src, { displayMode: tag === 'M', throwOnError: false, strict: 'ignore', macros: { ...KATEX_MACROS } })
    }
  })
}

const COUNT_WORDS = { kaksi: 2, kolme: 3, neljä: 4, viisi: 5, yhteen: 1, kahteen: 2, kolmeen: 3, neljään: 4, viiteen: 5, kuuteen: 6 }
const SEASON_ID = { Kevät: 'kevat', Syksy: 'syksy' }

fs.mkdirSync(path.join(OUT_DATA, 'exams'), { recursive: true })
fs.mkdirSync(OUT_ASSETS, { recursive: true })

async function download(url, dest) {
  if (fs.existsSync(dest) && fs.statSync(dest).size > 0) return true
  const res = await fetch(url)
  if (!res.ok) {
    console.warn(`  ! download failed ${res.status}: ${url}`)
    return false
  }
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
  return true
}

function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)
  if (!m) return { meta: {}, body: text }
  return { meta: yaml.load(m[1]) || {}, body: text.slice(m[0].length) }
}

const files = []
for (const year of fs.readdirSync(SRC).sort()) {
  const dir = path.join(SRC, year)
  if (!fs.statSync(dir).isDirectory()) continue
  for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.md')) files.push(path.join(dir, f))
}

const index = { generated: new Date().toISOString(), exams: [], questions: [] }
const problems = []

for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const { meta, body } = parseFrontmatter(raw)
  const label = String(meta.tutkintokerta || path.basename(file, '.md'))
  const [yearStr, seasonName] = label.split(' ')
  const year = Number(yearStr)
  const season = SEASON_ID[seasonName]
  const examId = `${year}-${season}`
  console.log(`• ${label}`)

  // --- assets -------------------------------------------------------------
  const assetDir = path.join(OUT_ASSETS, examId)
  fs.mkdirSync(assetDir, { recursive: true })
  const urlMap = new Map()
  const urls = [...new Set(body.match(/https:\/\/yle\.fi\/plus\/abitreenit\/[^)\s"]+/g) || [])]
  for (const url of urls) {
    if (/\/index\.html(#.*)?$/.test(url)) continue
    const name = decodeURIComponent(url.split('/').pop())
    const ok = await download(url, path.join(assetDir, name))
    if (ok) urlMap.set(url, `assets/${examId}/${encodeURIComponent(name)}`)
  }
  const rewriteUrl = (u) => (u && urlMap.has(u) ? urlMap.get(u) : u)

  // Attachment titles link to Yle's attachment browser; the picture is right below, so keep only the text.
  // Points of an option list item ("<sup>1 p.</sup>" after the options) belong to the item's own line.
  const movedPoints = body.replace(
    /^(\d+\. .*)\n((?:[ \t]+.*\n)*?)[ \t]+<sup>([^<]+)<\/sup>[ \t]*$/gm,
    (_, head, middle, pts) => `${head} <span class="pts">(${pts})</span>\n${middle.replace(/\n$/, '')}`,
  )
  const clean = movedPoints.replace(/\[([^\]]+)\]\(https:\/\/yle\.fi\/plus\/abitreenit\/[^)]*\/index\.html[^)]*\)/g, '$1')

  // --- structure ----------------------------------------------------------
  const lines = clean.split('\n')
  const intro = []
  const parts = []
  let part = null
  let q = null
  let ended = false // after '---' inside a part (A-osa return notice)
  for (const line of lines) {
    if (/^# /.test(line)) continue
    const pm = /^## (.+)$/.exec(line)
    if (pm) {
      const id = pm[1].replace(/-osa$/, '').trim()
      part = { id, title: pm[1].trim(), instruction: '', answerCount: null, questions: [] }
      parts.push(part)
      q = null
      ended = false
      continue
    }
    const qm = /^### (\d+)\.\s+(.+?)\s*\((\d+)\s*p\.\)\s*$/.exec(line)
    if (qm && part) {
      q = { number: Number(qm[1]), title: qm[2].replace(/\*/g, ''), titleMd: qm[2], points: Number(qm[3]), lines: [] }
      part.questions.push(q)
      ended = false
      continue
    }
    if (part && /^---\s*$/.test(line)) {
      ended = true
      q = null
      continue
    }
    if (!part) {
      intro.push(line)
      continue
    }
    if (ended) continue
    if (q) q.lines.push(line)
    else {
      const im = /^\**(?:Vastaa (\S+) tehtävään|Ratkaise (\S+) tehtävistä)/.exec(line)
      if (im) part.answerCount = COUNT_WORDS[im[1] || im[2]] ?? null
      if (/^\**Ratkaise kaikki/.test(line)) part.answerCount = 'all'
      if (line.trim()) part.instruction += (part.instruction ? '\n' : '') + line.trim()
    }
  }

  // --- render + validate ---------------------------------------------------
  const errors = []
  const { render } = createRenderer({ errors, rewriteUrl })
  // A second pass where math becomes an inert marker: anything that still looks like TeX is garbage.
  const probe = createRenderer({ rewriteUrl }).md
  probe.renderer.rules.math_inline = () => '⟦M⟧'
  probe.renderer.rules.math_block = () => '⟦M⟧'
  probe.renderer.rules.math_inline_double = () => '⟦M⟧'
  probe.renderer.rules.math_block_eqno = () => '⟦M⟧'
  const check = (where, src) => {
    const before = errors.length
    const html = render(src)
    for (const e of errors.slice(before)) problems.push(`${label} ${where}: KaTeX: ${e.message} :: ${e.tex}`)
    const text = probe
      .render(src)
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[a-z]+;/g, ' ')
    const leftovers = text.match(/\$|\\[a-zA-Z]+|\^\{|_\{/g)
    if (leftovers) problems.push(`${label} ${where}: raw TeX outside math: ${[...new Set(leftovers)].join(' ')}`)
    return html
  }

  // Intro: drop the "Lähde" callout (shown as structured source info instead).
  const introMd = intro.join('\n').replace(/> \[!info\] Lähde[\s\S]*?(\n\n|$)/, '\n').trim()

  // --- official grading instructions (scripts/hvp, made by fetch-hvp.mjs / hvp-from-pdf.py) ---
  const hvpFile = path.join(HVP_DIR, `${examId}.json`)
  const hvpRaw = fs.existsSync(hvpFile) ? JSON.parse(fs.readFileSync(hvpFile, 'utf8')) : null
  if (!hvpRaw) problems.push(`${label}: no grading instructions (scripts/hvp/${examId}.json)`)
  const hvpFirst = (hvpRaw?.general?.text || '').split('\n')[0]
  const hvpInfo = hvpRaw && {
    kind: hvpRaw.kind,
    // XML from the exam-day viewer is the preliminary version; the PDFs we use are the final ones.
    status: hvpRaw.kind === 'xml' && /^Alustavat/i.test(hvpFirst) ? 'preliminary' : 'final',
    pdf: HVP_PDF[examId] || null,
    generalText: hvpRaw.general?.text || '',
  }
  const hvpFor = (n) => {
    const h = hvpRaw?.questions?.[String(n)]
    if (!h) {
      if (hvpRaw) problems.push(`${label} ${n}: no grading instructions`)
      return null
    }
    return { html: h.html ? renderHvpHtml(h.html, `${label} ${n} hvp`, problems) : null, text: h.text }
  }

  const exam = {
    id: examId,
    year,
    season,
    label,
    date: meta.koepäivä ? String(meta.koepäivä) : null,
    source: meta.lähde || null,
    viewer: meta.katseluversio || null,
    hvp: hvpInfo,
    boundaries: BOUNDARIES[examId] || null,
    introHtml: check('intro', introMd),
    parts: parts.map((p) => ({
      ...(p.answerCount === 'all' ? (p.answerCount = p.questions.length, {}) : {}),
      id: p.id,
      title: p.title,
      answerCount: p.answerCount,
      instructionHtml: check(`${p.title} ohje`, p.instruction),
      questions: p.questions.map((qq) => {
        const qid = `${examId}-${qq.number}`
        const md = qq.lines.join('\n').trim()
        const topics = TOPICS[qid]
        if (!topics) problems.push(`${label} ${qq.number}: no topic tags`)
        const question = {
          id: qid,
          number: qq.number,
          title: qq.title,
          titleHtml: check(`${qq.number} otsikko`, qq.titleMd).replace(/^<p>|<\/p>\s*$/g, ''),
          points: qq.points,
          part: p.id,
          topics: topics || [],
          html: check(`teht. ${qq.number}`, md),
          // Plain Markdown for the AI grader (images are invisible to it).
          md: md.replace(/!\[[^\]]*\]\([^)]*\)/g, '[kuva]'),
          hvp: hvpFor(qq.number),
        }
        index.questions.push({
          id: qid,
          examId,
          number: qq.number,
          title: qq.title,
          titleHtml: question.titleHtml,
          points: qq.points,
          part: p.id,
          topics: question.topics,
        })
        return question
      }),
    })),
  }

  const qCount = exam.parts.reduce((n, p) => n + p.questions.length, 0)
  if (!BOUNDARIES[examId]) problems.push(`${label}: no grade boundaries in scripts/grade-boundaries.json`)
  index.exams.push({
    id: examId,
    year,
    season,
    label,
    date: exam.date,
    questionCount: qCount,
    // YTL's lowest score for each grade (L E M C B A) in this exam; max 120
    boundaries: BOUNDARIES[examId] || null,
    parts: exam.parts.map((p) => ({ id: p.id, answerCount: p.answerCount, questions: p.questions.map((x) => x.number) })),
  })
  fs.writeFileSync(path.join(OUT_DATA, 'exams', `${examId}.json`), JSON.stringify(exam))
  console.log(`  ${qCount} tehtävää, ${urlMap.size} liitettä, osat ${exam.parts.map((p) => `${p.id}(${p.answerCount ?? '?'})`).join(' ')}`)
}

index.exams.sort((a, b) => b.year - a.year || (a.season === 'syksy' ? -1 : 1))
fs.writeFileSync(path.join(OUT_DATA, 'index.json'), JSON.stringify(index))
console.log(`\n${index.exams.length} koetta, ${index.questions.length} tehtävää.`)
if (problems.length) {
  console.log(`\n${problems.length} ongelmaa:`)
  for (const p of problems) console.log('  - ' + p)
  process.exitCode = 1
} else {
  console.log('Kaikki kaavat renderöityvät ilman virheitä.')
}
