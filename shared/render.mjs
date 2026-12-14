// Shared Markdown + KaTeX renderer.
// Used at build time (scripts/build-data.mjs) to pre-render exam questions,
// and in the browser to render AI feedback with the same rules.
import MarkdownIt from 'markdown-it'
import texmath from 'markdown-it-texmath'
import katex from 'katex'

const KATEX_MACROS = {
  '\\R': '\\mathbb{R}',
  '\\N': '\\mathbb{N}',
  '\\Z': '\\mathbb{Z}',
  '\\Q': '\\mathbb{Q}',
}

/**
 * Create a renderer. `errors` collects KaTeX failures so the build can
 * refuse to ship formulas that would show up as garbage.
 */
/*
 * markdown-it-texmath keeps the engine of the FIRST md.use() call globally, so a per-renderer
 * engine would report every later renderer's errors into the first renderer's list.
 * One shared engine reports to whichever renderer is rendering right now.
 */
let currentErrors = null
const engine = {
  renderToString(tex, opts) {
    try {
      return katex.renderToString(tex, {
        ...opts,
        macros: { ...KATEX_MACROS },
        throwOnError: true,
        strict: 'ignore',
        trust: false,
      })
    } catch (e) {
      if (currentErrors) currentErrors.push({ tex, message: String(e.message || e) })
      return katex.renderToString(tex, { ...opts, macros: { ...KATEX_MACROS }, throwOnError: false, strict: 'ignore' })
    }
  },
}

export function createRenderer({ errors = null, rewriteUrl = (u) => u, html = true } = {}) {
  const md = new MarkdownIt({ html, linkify: false, typographer: false, breaks: false })
  md.use(texmath, { engine, delimiters: 'dollars', katexOptions: {} })

  // Obsidian callouts: "> [!note] Title" -> <div class="callout"> with a title row.
  md.core.ruler.after('block', 'callout', (state) => {
    const tokens = state.tokens
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'blockquote_open') continue
      const pOpen = tokens[i + 1]
      const inline = tokens[i + 2]
      if (!pOpen || pOpen.type !== 'paragraph_open' || !inline || inline.type !== 'inline') continue
      const m = /^\[!(\w+)\][+-]?\s*([^\n]*)\n?([\s\S]*)$/.exec(inline.content)
      if (!m) continue
      const [, kind, title, rest] = m
      tokens[i].attrSet('class', `callout callout-${kind.toLowerCase()}`)
      inline.content = title
      pOpen.attrSet('class', 'callout-title')
      if (rest.trim()) {
        const Token = state.Token
        const po = new Token('paragraph_open', 'p', 1)
        const inl = new Token('inline', '', 0)
        inl.content = rest
        inl.children = []
        const pc = new Token('paragraph_close', 'p', -1)
        po.block = pc.block = inl.block = true
        // insert after the title paragraph_close (i+3)
        tokens.splice(i + 4, 0, po, inl, pc)
      }
    }
  })

  // Links / images: rewrite remote attachment URLs to local copies, open links in new tab.
  const defaultImage = md.renderer.rules.image
  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const t = tokens[idx]
    t.attrSet('src', rewriteUrl(t.attrGet('src')))
    t.attrSet('loading', 'lazy')
    return defaultImage(tokens, idx, options, env, self)
  }
  const defaultLinkOpen =
    md.renderer.rules.link_open || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options))
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const t = tokens[idx]
    t.attrSet('href', rewriteUrl(t.attrGet('href')))
    t.attrSet('target', '_blank')
    t.attrSet('rel', 'noopener noreferrer')
    return defaultLinkOpen(tokens, idx, options, env, self)
  }

  function render(src) {
    const prev = currentErrors
    currentErrors = errors
    let html
    try {
      html = md.render(src)
    } finally {
      currentErrors = prev
    }
    // Answer blanks and dropdown placeholders from the exam text.
    html = html.replace(/＿＿＿/g, '<span class="blank" aria-label="vastauskenttä"></span>')
    html = html.replace(/［([^［］]*?)］/g, (_, inner) => {
      const opts = inner.split('／').map((s) => s.trim())
      return `<span class="dropdown">${opts.map((o) => `<span>${o}</span>`).join('')}</span>`
    })
    // Multiple-choice option lists.
    html = html.replace(/(Vaihtoehdot:)\s*(<\/p>)?\s*<ul>/g, (_, label, p) => `<span class="opts-label">${label}</span>${p || ''}<ul class="options">`)
    return html
  }

  return { render, md }
}
