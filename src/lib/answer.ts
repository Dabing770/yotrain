import { isFormulaImage } from './images'

// Turn the rich-text editor's HTML into plain text with $LaTeX$ for the grader.
export function answerHtmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const out: string[] = []
  let shot = 0
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out.push(node.textContent || '')
      return
    }
    if (!(node instanceof HTMLElement)) return
    const tag = node.tagName
    if (tag === 'IMG') {
      // formula -> LaTeX; screenshot -> numbered marker that the grader pairs with the picture
      if (isFormulaImage(node)) {
        const latex = node.getAttribute('alt')?.trim()
        if (latex) out.push(` $${latex}$ `)
      } else out.push(` [kuva A${++shot}] `)
      return
    }
    if (tag === 'BR') {
      out.push('\n')
      return
    }
    const block = tag === 'DIV' || tag === 'P' || tag === 'LI'
    if (block && out.length && !out[out.length - 1].endsWith('\n')) out.push('\n')
    node.childNodes.forEach(walk)
    if (block) out.push('\n')
  }
  doc.body.firstChild?.childNodes.forEach(walk)
  return out
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function isEmptyAnswer(html: string) {
  return !answerHtmlToText(html).trim()
}
