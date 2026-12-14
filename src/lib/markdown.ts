import { createRenderer } from '../../shared/render.mjs'

// html: false — AI output must not inject markup.
const { render } = createRenderer({ html: false })

/** Render Markdown with $LaTeX$ (AI feedback) to HTML. */
export function renderMd(src: string): string {
  return render(src || '')
}
