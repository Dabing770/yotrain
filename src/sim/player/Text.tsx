import { createContext, useContext, useMemo } from 'react'
import { renderQuestion } from '../../lib/markdown'
import type { Term } from '../types'

/** [[lepokitka]] or [[lepokitka|lepokitkan]]: a word of the lesson's list, in the form the sentence needs. */
const MARK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g
export const termsIn = (md: string) => [...md.matchAll(MARK)].map((m) => m[1])

type Words = {
  terms: Record<string, Term>
  /** words that come up for the first time in this step: with the English word beside them */
  fresh: Set<string>
  open: (key: string, at: HTMLElement) => void
}
export const WordsContext = createContext<Words>({ terms: {}, fresh: new Set(), open: () => {} })

/** A formula and the full stop after it: never on different lines. */
function keepTogether(html: string) {
  if (typeof document === 'undefined' || !html.includes('class="katex"')) return html
  const box = document.createElement('template')
  box.innerHTML = html
  box.content.querySelectorAll('.katex').forEach((katex) => {
    // the Markdown plugin puts a formula into an element of its own
    const el = katex.closest('eq') ?? katex
    const next = el.nextSibling
    const mark = next?.nodeType === 3 ? /^[.,:;!?)]+/.exec(next.textContent!)?.[0] : undefined
    if (!mark || el.closest('.katex-display')) return
    const both = document.createElement('span')
    both.style.whiteSpace = 'nowrap'
    el.before(both)
    both.append(el, mark)
    next!.textContent = next!.textContent!.slice(mark.length)
  })
  return box.innerHTML
}

const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

/** Lesson text: Markdown with $LaTeX$, in Finnish, its words explained at a click. */
export function Text({ md, className = '', line }: { md: string; className?: string; /** inside a sentence of the page: no paragraph around it */ line?: boolean }) {
  const { terms, fresh, open } = useContext(WordsContext)
  const html = useMemo(() => {
    const seen = new Set<string>()
    const out = keepTogether(renderQuestion(md)).replace(MARK, (_, key: string, shown?: string) => {
      const term = terms[key]
      if (!term) return safe(shown ?? key)
      const first = fresh.has(key) && !seen.has(key)
      seen.add(key)
      return `<button type="button" class="sim-term" data-term="${safe(key)}">${safe(shown ?? key)}</button>${first ? ` <span class="sim-en" lang="en">(${safe(term.en)})</span>` : ''}`
    })
    return line ? out.trim().replace(/^<p>([\s\S]*)<\/p>$/, '$1') : out
  }, [md, terms, fresh, line])
  const Tag = line ? 'span' : 'div'
  return (
    <Tag
      className={`sim-text ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
      onClick={(e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>('[data-term]')
        if (el) open(el.dataset.term!, el)
      }}
    />
  )
}
