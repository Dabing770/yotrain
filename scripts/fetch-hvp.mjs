// Fetch YTL's "hyvän vastauksen piirteet" (grading instructions) for each exam.
// Usage: node scripts/fetch-hvp.mjs [ma|fy]   (default: both subjects)
//
// From spring 2022 on (and autumn 2021 on YTL's own server), the exam viewer's main-bundle.js
// embeds the exam XML, including <e:answer-grading-instruction> with formulas as LaTeX.
// Output: scripts/hvp/<examId>.json  { examId, kind: 'xml', pdf, general, questions: { [n]: { html, text, choices } } }
//   html: small safe HTML subset where formulas are <m>tex</m> (rendered with KaTeX by build-data)
//   text: plain text for the AI grader, formulas as $tex$
//   choices: the question's choice items in document order, [{ n: '1.1', options: [{ text, score }] }]
// Older exams only have PDFs; those files are made by scripts/hvp-from-pdf.py.
import fs from 'node:fs'
import path from 'node:path'
import * as yaml from 'js-yaml'
import { parseDocument } from 'htmlparser2'
import { SUBJECTS, SEASON_ID } from './subjects.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'scripts', 'hvp')
const IMG = path.join(ROOT, '.cache', 'hvp-img')
const UA = { 'User-Agent': 'Mozilla/5.0 (Yotrain data build)' }
fs.mkdirSync(OUT, { recursive: true })

// --- helpers ------------------------------------------------------------------
async function get(url) {
  const res = await fetch(url, { headers: UA })
  if (!res.ok) return null
  return res.text()
}

/** Decode the JS string literal starting at s[i] (a quote char). */
function readJsString(s, i) {
  const q = s[i]
  let out = ''
  for (let k = i + 1; k < s.length; k++) {
    const c = s[k]
    if (c === q) return out
    if (c !== '\\') {
      out += c
      continue
    }
    const n = s[++k]
    if (n === 'n') out += '\n'
    else if (n === 't') out += '\t'
    else if (n === 'r') out += '\r'
    else if (n === 'b') out += '\b'
    else if (n === 'f') out += '\f'
    else if (n === 'v') out += '\v'
    else if (n === '0') out += '\0'
    else if (n === 'x') {
      out += String.fromCharCode(parseInt(s.slice(k + 1, k + 3), 16))
      k += 2
    } else if (n === 'u') {
      if (s[k + 1] === '{') {
        const end = s.indexOf('}', k)
        out += String.fromCodePoint(parseInt(s.slice(k + 2, end), 16))
        k = end
      } else {
        out += String.fromCharCode(parseInt(s.slice(k + 1, k + 5), 16))
        k += 4
      }
    } else if (n === '\n') {
      /* line continuation */
    } else out += n
  }
  throw new Error('unterminated string')
}

/** All exam XML documents embedded in a viewer bundle. */
function examXmls(bundle) {
  const out = []
  let i = 0
  while ((i = bundle.indexOf('<?xml', i)) !== -1) {
    let q = i - 1
    while (q > 0 && !`'"\``.includes(bundle[q])) q--
    try {
      const xml = readJsString(bundle, q)
      if (xml.includes('<e:exam')) out.push(xml)
      i = q + xml.length + 2
    } catch {
      i += 5
    }
  }
  return out
}

const KEEP = new Set(['p', 'br', 'b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'sub', 'sup'])
const BLOCK = new Set(['p', 'ul', 'ol', 'li', 'table', 'tr', 'div', 'br'])
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const tidy = (t) =>
  t
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

/** Convert a grading-instruction element to { html, text }. */
function convert(nodes) {
  let html = ''
  let text = ''
  const walk = (list, ctx) => {
    for (const n of list) {
      if (n.type === 'text') {
        const t = n.data.replace(/\s+/g, ' ')
        html += esc(t)
        text += t
        continue
      }
      if (n.type !== 'tag') continue
      const name = n.name
      if (name === 'e:formula') {
        const tex = textOf(n).trim()
        const display = n.attribs.mode === 'display'
        html += display ? `<M>${esc(tex)}</M>` : `<m>${esc(tex)}</m>`
        text += display ? `\n$$${tex}$$\n` : ` $${tex}$ `
        continue
      }
      if (name === 'e:image' || name === 'img') {
        // resolved to a downloaded file by the caller when the viewer serves it
        html += n.attribs.src ? ` <img src="${esc(n.attribs.src)}" alt=""> ` : ' [kuva] '
        text += ' [kuva] '
        continue
      }
      if (name === 'e:attachment-link' || name === 'e:reference' || name === 'e:audio' || name === 'e:video') {
        walk(n.children, ctx)
        continue
      }
      if (name === 'td' || name === 'th') {
        const cls = n.attribs.class || ''
        html += `<${name}${/text-right/.test(cls) ? ' class="pts-cell"' : ''}>`
        walk(n.children, ctx)
        html += `</${name}>`
        text += ' | '
        continue
      }
      if (name === 'li') {
        html += '<li>'
        text += '\n- '
        walk(n.children, ctx)
        html += '</li>'
        continue
      }
      if (KEEP.has(name)) {
        if (name === 'br') {
          html += '<br>'
          text += '\n'
          continue
        }
        html += `<${name}>`
        if (name === 'b' || name === 'strong') text += '**'
        walk(n.children, ctx)
        if (name === 'b' || name === 'strong') text += '**'
        html += `</${name}>`
        if (BLOCK.has(name)) text += '\n'
        continue
      }
      // span, div, e:* wrappers: keep the content only
      if (BLOCK.has(name)) text += '\n'
      walk(n.children, ctx)
      if (BLOCK.has(name)) text += '\n'
    }
  }
  walk(nodes, {})
  html = html
    .replace(/\s+/g, ' ')
    .replace(/<p>\s*<\/p>/g, '')
    .trim()
  text = tidy(text.replace(/\*\*\s*\*\*/g, '').replace(/ \| \n/g, '\n').replace(/ \| $/gm, ''))
  return { html, text }
}

function textOf(n) {
  if (n.type === 'text') return n.data
  return (n.children || []).map(textOf).join('')
}
const kids = (n, name) => (n.children || []).filter((c) => c.type === 'tag' && c.name === name)
function find(n, name, out = []) {
  for (const c of n.children || []) {
    if (c.type !== 'tag') continue
    if (c.name === name) out.push(c)
    find(c, name, out)
  }
  return out
}
/** Like find, but do not descend into nested questions. */
function findOwn(n, names, out = []) {
  for (const c of n.children || []) {
    if (c.type !== 'tag') continue
    if (names.includes(c.name)) out.push(c)
    if (c.name !== 'e:question') findOwn(c, names, out)
  }
  return out
}

/** Grading for one top-level question (and its sub-questions). */
function questionGrading(q) {
  const top = q.attribs['display-number']
  const html = []
  const text = []
  const choices = []
  const visit = (node) => {
    const dn = node.attribs['display-number']
    const label = dn !== top ? dn : null
    const head = (h) => {
      if (label) {
        html.push(`<p class="hvp-sub"><b>${label}</b>${h ? ' ' + h : ''}</p>`)
        text.push(`\n[${label}]${h ? ' ' + h : ''}`)
      }
    }
    let headed = false
    const ensureHead = () => {
      if (!headed) head('')
      headed = true
    }
    for (const el of findOwn(node, [
      'e:question-grading-instruction',
      'e:text-answer',
      'e:scored-text-answer',
      'e:choice-answer',
      'e:dropdown-answer',
      'e:question',
    ])) {
      if (el.name === 'e:question') {
        visit(el)
        continue
      }
      if (el.name === 'e:question-grading-instruction') {
        const c = convert(el.children)
        if (!c.text) continue
        ensureHead()
        html.push(c.html)
        text.push(c.text)
        continue
      }
      if (el.name === 'e:scored-text-answer') {
        const acc = kids(el, 'e:accepted-answer')
        if (acc.length) {
          ensureHead()
          const items = acc.map((a) => {
            const c = convert(a.children)
            return { ...c, score: a.attribs.score }
          })
          html.push(
            `<p>Hyväksytyt vastaukset: ${items.map((x) => `${x.html} <span class="pts">(${x.score} p.)</span>`).join('; ')}</p>`,
          )
          text.push(`Hyväksytyt vastaukset: ${items.map((x) => `${x.text} (${x.score} p.)`).join('; ')}`)
        }
      }
      if (el.name === 'e:choice-answer' || el.name === 'e:dropdown-answer') {
        const opts = el.children.filter((c) => c.type === 'tag' && /answer-option$/.test(c.name))
        choices.push({
          n: el.attribs['display-number'] || dn,
          options: opts.map((o) => {
            const img = find(o, 'e:image')[0]?.attribs.src
            return { text: convert(o.children).text, ...(img ? { img } : {}), score: Number(o.attribs.score) || 0 }
          }),
        })
        const right = opts.filter((o) => Number(o.attribs.score) > 0)
        if (right.length) {
          ensureHead()
          const items = right.map((o) => ({ ...convert(o.children), score: o.attribs.score }))
          html.push(`<p>Oikea vaihtoehto: ${items.map((x) => `<b>${x.html}</b> <span class="pts">(${x.score} p.)</span>`).join('; ')}</p>`)
          text.push(`Oikea vaihtoehto: ${items.map((x) => `${x.text} (${x.score} p.)`).join('; ')}`)
        }
      }
      for (const gi of kids(el, 'e:answer-grading-instruction')) {
        const c = convert(gi.children)
        if (!c.text) continue
        ensureHead()
        html.push(c.html)
        text.push(c.text)
      }
    }
  }
  visit(q)
  return { html: html.join('\n'), text: tidy(text.join('\n')), ...(choices.length ? { choices } : {}) }
}

/** Download the pictures of the instructions (model graphs, force diagrams); keep "[kuva]" where that fails. */
async function localImages(html, base, examId) {
  for (const src of new Set([...html.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1]))) {
    const name = src.replace(/&amp;/g, '&').split('/').pop()
    const dir = path.join(IMG, examId)
    const file = path.join(dir, name)
    if (!fs.existsSync(file)) {
      let ok = false
      for (const u of [`attachments/${src}`, src]) {
        const res = await fetch(new URL(u, base), { headers: UA }).catch(() => null)
        if (!res?.ok || !/^image\//.test(res.headers.get('content-type') || '')) continue
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()))
        ok = true
        break
      }
      if (!ok) {
        console.log(`    kuva puuttuu: ${src}`)
        html = html.split(`<img src="${src}" alt="">`).join('[kuva]')
        continue
      }
    }
    html = html.split(`<img src="${src}" alt="">`).join(`<img src="hvp-img:${encodeURIComponent(name)}" alt="">`)
  }
  return html
}

// --- main ---------------------------------------------------------------------
const only = process.argv[2]
const missing = []
for (const [subject, cfg] of Object.entries(SUBJECTS)) {
  if (only && only !== subject) continue
  const files = []
  for (const year of fs.readdirSync(cfg.src).sort()) {
    const dir = path.join(cfg.src, year)
    if (!fs.statSync(dir).isDirectory()) continue
    for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.md')) files.push(path.join(dir, f))
  }
  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
    const meta = yaml.load(/^---\n([\s\S]*?)\n---\n/.exec(raw)?.[1] || '') || {}
    const label = String(meta.tutkintokerta || path.basename(file, '.md'))
    const [y, s] = label.split(' ')
    const examId = `${cfg.prefix}${y}-${SEASON_ID[s]}`
    const viewer = meta.katseluversio
    if (!viewer) continue
    const candidates = [viewer.replace(/index\.html$/, 'main-bundle.js')]
    const code = cfg.viewerCode.exec(viewer)?.[1]
    if (code) candidates[cfg.ytlFirst ? 'unshift' : 'push'](`https://tiedostot.ylioppilastutkinto.fi/kokeet/${code}/main-bundle.js`)

    let doc = null
    let from = null
    for (const url of candidates) {
      const bundle = await get(url)
      if (!bundle) continue
      const xml = examXmls(bundle).find((x) => /<e:(answer|question)-grading-instruction/.test(x))
      if (xml) {
        doc = parseDocument(xml.replace(/ svg="[^"]*"/g, ''), { xmlMode: true, decodeEntities: true })
        from = url
        break
      }
    }
    if (!doc) {
      missing.push(examId)
      console.log(`• ${subject} ${label}: no grading instructions in the viewer bundle`)
      continue
    }

    const exam = find(doc, 'e:exam')[0]
    const general = find(exam, 'e:exam-grading-instruction')[0]
    const questions = {}
    for (const section of kids(exam, 'e:section')) {
      for (const q of kids(section, 'e:question')) {
        const n = q.attribs['display-number']
        const g = questionGrading(q)
        g.html = await localImages(g.html, from, examId)
        if (g.text) questions[n] = g
      }
    }
    const out = {
      examId,
      kind: 'xml',
      from,
      general: general ? convert(general.children) : null,
      questions,
    }
    if (out.general) out.general.html = out.general.html.replace(/ <img [^>]*> /g, ' [kuva] ')
    fs.writeFileSync(path.join(OUT, `${examId}.json`), JSON.stringify(out, null, 1))
    console.log(`• ${subject} ${label}: ${Object.keys(questions).length} tehtävää (${from.includes('ylioppilastutkinto') ? 'YTL' : 'Yle'})`)
  }
}
if (missing.length) console.log(`\nPDF only: ${missing.join(', ')} -> run scripts/hvp-from-pdf.py`)
