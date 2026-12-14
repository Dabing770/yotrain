// Render LaTeX to an SVG data URL in the browser (no server), for equation
// images inside the Abitti-style answer editor.
import './mjversion'
import { mathjax } from 'mathjax-full/js/mathjax.js'
import { TeX } from 'mathjax-full/js/input/tex.js'
import { SVG } from 'mathjax-full/js/output/svg.js'
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js'
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js'
// Only the TeX packages MathQuill's LaTeX can produce (AllPackages would add ~1 MB).
import 'mathjax-full/js/input/tex/base/BaseConfiguration.js'
import 'mathjax-full/js/input/tex/ams/AmsConfiguration.js'
import 'mathjax-full/js/input/tex/newcommand/NewcommandConfiguration.js'
import 'mathjax-full/js/input/tex/noundefined/NoUndefinedConfiguration.js'
import 'mathjax-full/js/input/tex/boldsymbol/BoldsymbolConfiguration.js'
import 'mathjax-full/js/input/tex/textmacros/TextMacrosConfiguration.js'

const adaptor = liteAdaptor()
RegisterHTMLHandler(adaptor)
const tex = new TeX({ packages: ['base', 'ams', 'newcommand', 'noundefined', 'boldsymbol', 'textmacros'] })
const svg = new SVG({ fontCache: 'none' })
const doc = mathjax.document('', { InputJax: tex, OutputJax: svg })

const cache = new Map<string, string>()

export function latexToSvgUrl(latex: string): string {
  const hit = cache.get(latex)
  if (hit) return hit
  let markup: string
  try {
    const node = doc.convert(latex, { display: false, em: 16, ex: 8, containerWidth: 1000 })
    markup = adaptor.innerHTML(node)
  } catch {
    markup = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="16"><text x="0" y="12" fill="#c00">?</text></svg>`
  }
  // currentColor does not inherit into <img>; use a fixed ink colour.
  markup = markup.replace(/currentColor/g, '#111')
  if (!/xmlns=/.test(markup)) markup = markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup)
  cache.set(latex, url)
  return url
}
