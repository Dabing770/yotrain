import { createRenderer, decimalComma } from '../../shared/render.mjs'

// html: false — AI output must not inject markup.
const { render } = createRenderer({ html: false })
const { render: renderFi } = createRenderer({ html: false, fix: decimalComma })

/** Render Markdown with $LaTeX$ (AI feedback) to HTML. */
export function renderMd(src: string): string {
  return render(src || '')
}

/** The same for questions the AI wrote for the Finnish exam, and their explanations: decimal commas without a gap ("9,81"). */
export function renderQuestion(src: string): string {
  return renderFi(src || '')
}

/** One line of text, such as an option: without the paragraph around it. */
export function renderLine(src: string): string {
  return renderQuestion(src).trim().replace(/^<p>([\s\S]*)<\/p>$/, (all, x: string) => (x.includes('<p>') ? all : x))
}
