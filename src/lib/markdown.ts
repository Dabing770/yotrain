import { createRenderer, decimalComma } from '../../shared/render.mjs'
import type { Subject } from '../subjects'

// html: false — AI output must not inject markup.
const { render } = createRenderer({ html: false })
const { render: renderFi } = createRenderer({ html: false, fix: decimalComma })
/** In maths two numbers that fill their brackets are a point, an interval or a set, not a decimal: "(1,2)", "[0,5]". */
const PAIR = /((?:[([\]]|\\\{)\s*\d+),(\d+\s*(?:\\right\s*)?(?:[)\][]|\\\}))(?!\s*\^)/g
const { render: renderMaths } = createRenderer({ html: false, fix: (tex) => decimalComma(tex.replace(PAIR, '$1, $2')) })

/** Render Markdown with $LaTeX$ (AI feedback) to HTML. */
export function renderMd(src: string): string {
  return render(src || '')
}

/** The same for questions the AI wrote for the Finnish exam, and their explanations: decimal commas without a gap ("9,81"). */
export function renderQuestion(src: string, subject: Subject = 'fy'): string {
  return (subject === 'ma' ? renderMaths : renderFi)(src || '')
}

/** One line of text, such as an option: without the paragraph around it. */
export function renderLine(src: string, subject?: Subject): string {
  return renderQuestion(src, subject).trim().replace(/^<p>([\s\S]*)<\/p>$/, (all, x: string) => (x.includes('<p>') ? all : x))
}
