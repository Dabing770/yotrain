// Parse the YO exam Markdown files into JSON for the web app.
// Usage: node scripts/build-data.mjs      (source folders: scripts/subjects.mjs)
// Output: public/data/index.json, public/data/exams/<id>.json, public/assets/<id>/*
import fs from 'node:fs'
import path from 'node:path'
import * as yaml from 'js-yaml'
import katex from 'katex'
import sharp from 'sharp'
import { parseDocument } from 'htmlparser2'
import { createRenderer, decimalComma, texFix } from '../shared/render.mjs'
import { SUBJECTS, SEASON_ID } from './subjects.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT_DATA = path.join(ROOT, 'public', 'data')
const OUT_ASSETS = path.join(ROOT, 'public', 'assets')
const TOPICS = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'topics.json'), 'utf8'))
const BOUNDARIES = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'grade-boundaries.json'), 'utf8'))
const HVP_DIR = path.join(ROOT, 'scripts', 'hvp')
const HVP_IMG = path.join(ROOT, '.cache', 'hvp-img')
const CHOICE_KEYS = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'choice-keys.json'), 'utf8'))
const CACHE = path.join(ROOT, '.cache', 'assets') // originals of the attachments that are shrunk for the site
const HVP_PDF = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'hvp-pdf-links.json'), 'utf8'))
const KATEX_MACROS = { '\\R': '\\mathbb{R}', '\\N': '\\mathbb{N}', '\\Z': '\\mathbb{Z}', '\\Q': '\\mathbb{Q}' }
const unesc = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

/** Grading-instruction HTML from fetch-hvp: <m>/<M> hold TeX; render them with KaTeX. */
function renderHvpHtml(html, where, problems, fix = (t) => t) {
  return html.replace(/<(m|M)>([\s\S]*?)<\/\1>/g, (_, tag, tex) => {
    const src = texFix(fix(unesc(tex)))
    try {
      return katex.renderToString(src, { displayMode: tag === 'M', throwOnError: true, strict: 'ignore', macros: { ...KATEX_MACROS } })
    } catch (e) {
      problems.push(`${where}: KaTeX: ${e.message} :: ${src}`)
      return katex.renderToString(src, { displayMode: tag === 'M', throwOnError: false, strict: 'ignore', macros: { ...KATEX_MACROS } })
    }
  })
}

const COUNT_WORDS = { kaksi: 2, kolme: 3, neljä: 4, viisi: 5, yhteen: 1, kahteen: 2, kolmeen: 3, neljään: 4, viiteen: 5, kuuteen: 6 }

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

/**
 * Put one picture into public/assets: big ones become WebP of at most 2000 px, the rest are copied.
 * Returns the file name used.
 */
async function placeImage(src, destDir, name) {
  const size = fs.statSync(src).size
  const still = /\.(png|jpe?g)$/i.test(name)
  if (still && size > 150_000) {
    const out = name.replace(/\.[^.]+$/, '') + '.webp'
    const dest = path.join(destDir, out)
    if (!fs.existsSync(dest)) await sharp(src).resize({ width: 2000, height: 2400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88 }).toFile(dest)
    if (fs.statSync(dest).size < size) return out
    fs.rmSync(dest)
  }
  const dest = path.join(destDir, name)
  if (!fs.existsSync(dest) || fs.statSync(dest).size !== size) fs.copyFileSync(src, dest)
  return name
}

// --- choice items and their official key ------------------------------------------
const textOf = (n) => {
  if (n.type === 'text') return n.data
  // KaTeX holds the formula three times; its TeX source is enough
  if (/(^| )katex( |$)/.test(n.attribs?.class || '')) {
    const find = (x) => (x.name === 'annotation' ? x : (x.children || []).map(find).find(Boolean))
    return textOf(find(n) ?? { children: [] })
  }
  return (n.children || []).map(textOf).join('')
}
const norm = (t) =>
  t
    .replace(/\\[a-z]+\{?(?:rm|bf)\}?|\\(?:rm|mathrm|text|left|right|displaystyle|[,;!: ])/g, '')
    .replace(/\\{2,}/g, '\\').replace(/[\s$.{}*~–−-]|\[kuva\]/g, '')
    .toLowerCase()

/** The groups the student picks one option from, in document order. */
function choiceGroups(html) {
  const out = []
  let heading = ''
  let line = '' // text since the last line break: "1.1. a_n = …" or "(a) Jos funktio …"
  const walk = (n) => {
    if (/^(h[1-6]|p|li|div|br)$/.test(n.name || '')) line = ''
    if (/^h[1-6]$/.test(n.name || '')) heading = /^\s*(\d+(?:\.\d+)+)/.exec(textOf(n))?.[1] ?? heading
    if (n.type === 'text') {
      line = (line + n.data).split('\n').pop()
      const own = /^\s*(\d+(?:\.\d+)+)\.?\s/.exec(line)?.[1]
      const letter = /^\s*(\([a-z]\))\s/.exec(line)?.[1]
      if (own) heading = own
      else if (letter) heading = `${heading.split(' ')[0]} ${letter}`
    }
    if (n.attribs && 'data-choice' in n.attribs) {
      const opts = n.children.filter((c) => c.type === 'tag')
      const img = (x) => (x.name === 'img' ? x.attribs.src : (x.children || []).map(img).find(Boolean))
      out.push({ n: heading, options: opts.map((o) => ({ text: norm(textOf(o)), img: img(o) })) })
      return
    }
    for (const c of n.children || []) walk(c)
  }
  walk(parseDocument(html))
  return out
}
const baseName = (src) => decodeURIComponent(src.split('/').pop()).replace(/\.[^.]+$/, '')

/** Points of every option of every choice group, or null where there is no official key. */
function choiceKeys(html, qid, hvpChoices, where, problems) {
  const groups = choiceGroups(html)
  if (!groups.length) return undefined
  const manual = CHOICE_KEYS[qid]
  return groups.map((g, i) => {
    const none = { n: g.n, points: null }
    if (manual) {
      const k = manual.key[i]
      const at = typeof k === 'number' ? k - 1 : g.options.findIndex((o) => o.text === norm(k))
      if (at < 0 || at >= g.options.length) {
        problems.push(`${where} ${g.n}: key "${k}" is not among the options ${g.options.map((o) => o.text).join(' | ')}`)
        return none
      }
      return { n: g.n, points: g.options.map((_, j) => (j === at ? manual.points[i] : 0)) }
    }
    if (!hvpChoices) return none
    const x = hvpChoices[i]
    if (!x || x.options.length !== g.options.length) {
      problems.push(`${where} ${g.n}: ${g.options.length} options, official key has ${x?.options.length ?? 'none'}`)
      return none
    }
    const left = x.options.map((o) => ({ ...o, text: norm(o.text) }))
    const points = g.options.map((o) => {
      const at = left.findIndex((y) => y && (o.img && y.img ? baseName(y.img) === baseName(o.img) : y.text === o.text))
      if (at < 0) return null
      const s = left[at].score
      left[at] = null
      return s
    })
    if (points.includes(null)) {
      problems.push(`${where} ${g.n}: options differ from the official key: ${g.options.filter((_, j) => points[j] === null).map((o) => o.text || o.img).join(' | ')} <> ${left.filter(Boolean).map((o) => o.text || o.img).join(' | ')}`)
      return none
    }
    return { n: x.n || g.n, points }
  })
}

const files = []
for (const [subject, cfg] of Object.entries(SUBJECTS)) {
  for (const year of fs.readdirSync(cfg.src).sort()) {
    const dir = path.join(cfg.src, year)
    if (!fs.statSync(dir).isDirectory()) continue
    for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.md')) files.push({ subject, cfg, file: path.join(dir, f) })
  }
}

const index = { generated: new Date().toISOString(), exams: [], questions: [] }
const problems = []

for (const { subject, cfg, file } of files) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const { meta, body } = parseFrontmatter(raw)
  const label = String(meta.tutkintokerta || path.basename(file, '.md'))
  const [yearStr, seasonName] = label.split(' ')
  const year = Number(yearStr)
  const season = SEASON_ID[seasonName]
  const examId = `${cfg.prefix}${year}-${season}`
  console.log(`• ${subject} ${label}`)

  // --- assets -------------------------------------------------------------
  const assetDir = path.join(OUT_ASSETS, examId)
  fs.mkdirSync(assetDir, { recursive: true })
  const urlMap = new Map()
  const urls = [...new Set(body.match(/https:\/\/yle\.fi\/plus\/abitreenit\/[^)\s"]+/g) || [])]
  for (const url of urls) {
    if (/\/index\.html(#.*)?$/.test(url)) continue
    let name = decodeURIComponent(url.split('/').pop())
    if (subject === 'ma') {
      if (!(await download(url, path.join(assetDir, name)))) continue
    } else {
      const cacheDir = path.join(CACHE, examId)
      fs.mkdirSync(cacheDir, { recursive: true })
      if (!(await download(url, path.join(cacheDir, name)))) {
        problems.push(`${label}: attachment missing: ${url}`)
        continue
      }
      name = await placeImage(path.join(cacheDir, name), assetDir, name)
    }
    urlMap.set(url, `assets/${examId}/${encodeURIComponent(name)}`)
  }
  const rewriteUrl = (u) => (u && urlMap.has(u) ? urlMap.get(u) : u)

  // Attachment titles link to Yle's attachment browser; the picture is right below, so keep only the text.
  // Points of an option list item ("<sup>1 p.</sup>" after the options) belong to the item's own line.
  const movedPoints = body.replace(
    /^(\d+\. .*)\n((?:[ \t]+.*\n)*?)[ \t]+<sup>([^<]+)<\/sup>[ \t]*$/gm,
    (_, head, middle, pts) => `${head} <span class="pts">(${pts})</span>\n${middle.replace(/\n$/, '')}`,
  )
  const clean = movedPoints.replace(/\[([^\]]+)\]\(https:\/\/yle\.fi\/plus\/abitreenit\/[^)]*\/index\.html[^)]*\)/g, '$1')
    // Videos are written as HTML: use the local copy, and drop the plain link to the same file below.
    .replace(/<video\b[^>]*\bsrc="([^"]+)"[^>]*><\/video>/g, (_, u) => `<video controls playsinline preload="metadata" src="${rewriteUrl(u)}"></video>`)
    .replace(/^(?:> )?\[Video: [^\]]+\]\([^)]+\.mp4\)[ \t]*$/gm, (l) => (l.startsWith('>') ? '>' : ''))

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
      // "A-osa" | "Osa 2: 15 pisteen tehtävät" | "OSA II 15 pisteen tehtävät. Vastaa neljään tehtävään."
      const num = /^osa (I{1,3}|[123])\b/i.exec(pm[1])?.[1]
      const id = num ? String(/I/.test(num) ? num.length : num) : pm[1].replace(/-osa$/, '').trim()
      const own = /Vastaa (?:(\S+) tehtävään|tehtävään 1)\.\s*$/.exec(pm[1])
      part = { id, title: pm[1].trim(), instruction: own ? own[0] : '', answerCount: own ? (own[1] ? COUNT_WORDS[own[1]] : 1) : null, questions: [] }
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
      if (/^\**Vastaa tehtävään 1\./.test(line)) part.answerCount = 1
      if (line.trim()) part.instruction += (part.instruction ? '\n' : '') + line.trim()
    }
  }

  // --- render + validate ---------------------------------------------------
  const errors = []
  const fix = subject === 'fy' ? decimalComma : undefined
  const { render } = createRenderer({ errors, rewriteUrl, fix })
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
  const introMd = intro.join('\n').replace(/> \[!info\] Lähde[\s\S]*?(\n\n|$)/, '\n')
    // the 2019 physics papers list their questions here; the exam page shows them anyway
    .replace(/\nOSA I\n[\s\S]*?\nOSA III\n(?:.*\n\d+\. .*|\d+\. .*|20 pisteen .*|\n)*/, '\n')
    .trim()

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
  // Pictures inside the instructions (model graphs, force diagrams)
  const hvpImgs = new Map()
  if (fs.existsSync(path.join(HVP_IMG, examId)))
    for (const f of fs.readdirSync(path.join(HVP_IMG, examId))) {
      fs.mkdirSync(path.join(assetDir, 'hvp'), { recursive: true })
      hvpImgs.set(f, `assets/${examId}/hvp/${encodeURIComponent(await placeImage(path.join(HVP_IMG, examId, f), path.join(assetDir, 'hvp'), f))}`)
    }
  const hvpFor = (n) => {
    const h = hvpRaw?.questions?.[String(n)]
    if (!h) {
      if (hvpRaw) problems.push(`${label} ${n}: no grading instructions`)
      return null
    }
    const html = h.html?.replace(/src="hvp-img:([^"]+)"/g, (_, f) => {
      const local = hvpImgs.get(decodeURIComponent(f))
      if (!local) problems.push(`${label} ${n} hvp: picture ${f} missing, run scripts/fetch-hvp.mjs`)
      return `src="${local}" loading="lazy"`
    })
    return { html: html ? renderHvpHtml(html, `${label} ${n} hvp`, problems, fix) : null, text: h.text }
  }

  const exam = {
    id: examId,
    subject,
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
        const html = check(`teht. ${qq.number}`, md)
        const where = `${subject} ${label} ${qq.number}`
        const question = {
          id: qid,
          number: qq.number,
          title: qq.title,
          titleHtml: check(`${qq.number} otsikko`, qq.titleMd).replace(/^<p>|<\/p>\s*$/g, ''),
          points: qq.points,
          part: p.id,
          topics: topics || [],
          html,
          // one entry per choice group of the question; what each option is worth by the official key
          choices: choiceKeys(html, qid, hvpRaw?.questions?.[String(qq.number)]?.choices, where, problems),
          // Plain Markdown for the AI grader (images are invisible to it).
          md: md
            .replace(/!\[[^\]]*\]\([^)]*\)/g, '[kuva]')
            .replace(/<video\b[\s\S]*?<\/video>/g, '[video, jota et näe]')
            .replace(/^> (?:Jokainen alla oleva tiedosto|\[[^\]]+\]\([^)]*\.(?:ods|ggb|vcp|cmbl|tns|gambl|csv)\)).*\n/gm, ''),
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
    subject,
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

index.exams.sort((a, b) => Object.keys(SUBJECTS).indexOf(a.subject) - Object.keys(SUBJECTS).indexOf(b.subject) || b.year - a.year || (a.season === 'syksy' ? -1 : 1))
fs.writeFileSync(path.join(OUT_DATA, 'index.json'), JSON.stringify(index))
console.log(`\n${index.exams.length} koetta, ${index.questions.length} tehtävää.`)
if (problems.length) {
  console.log(`\n${problems.length} ongelmaa:`)
  for (const p of problems) console.log('  - ' + p)
  process.exitCode = 1
} else {
  console.log('Kaikki kaavat renderöityvät ilman virheitä.')
}
