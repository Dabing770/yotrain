/**
 * Pictures for the AI: screenshots the student pasted into the answer, and the figures of the
 * question. Both are re-encoded in the browser (longest side ≤ MAX_SIDE) so a request stays
 * small, and so that every format becomes one the API accepts (JPEG/PNG).
 */

const MAX_SIDE = 1600
export const MAX_ANSWER_IMAGES = 8
export const MAX_QUESTION_IMAGES = 6

/**
 * Formula images made by the editor carry their LaTeX in `alt` and are SVG; they reach the AI
 * as text. Everything else in an answer is a screenshot.
 */
export function isFormulaImage(img: Element) {
  const src = img.getAttribute('src') || ''
  return !!img.getAttribute('alt') && !src.startsWith('data:image/png') && !src.startsWith('data:image/jpeg') && !src.startsWith('data:image/gif') && !src.startsWith('data:image/webp')
}

/** Screenshot sources in the answer, in document order (matches the [kuva An] markers). */
export function answerImageSources(html: string): string[] {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  return [...doc.querySelectorAll('img')].filter((i) => !isFormulaImage(i)).map((i) => i.getAttribute('src') || '').filter(Boolean)
}

/** Figure sources in the rendered question, in document order (matches the [kuva Qn] markers). */
export function questionImageSources(html: string): string[] {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  return [...doc.querySelectorAll('img')]
    .map((i) => i.getAttribute('src') || '')
    .filter(Boolean)
    .map((s) => (s.startsWith('data:') ? s : new URL(s, document.baseURI).href))
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image load failed'))
    img.src = src
  })
}

/** Re-encode as a data URL the API accepts; null if the picture cannot be loaded. */
export async function toApiImage(src: string): Promise<string | null> {
  try {
    const img = await loadImage(src)
    const w = img.naturalWidth || img.width
    const h = img.naturalHeight || img.height
    if (!w || !h) return null
    const k = Math.min(1, MAX_SIDE / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * k))
    canvas.height = Math.max(1, Math.round(h * k))
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    // screenshots may be transparent: put them on white like the exam page
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    // PNG keeps text in screenshots sharp; fall back to JPEG when PNG gets large
    const png = canvas.toDataURL('image/png')
    return png.length < 1_500_000 ? png : canvas.toDataURL('image/jpeg', 0.88)
  } catch {
    return null
  }
}

export async function prepareImages(srcs: string[], max: number): Promise<{ images: (string | null)[]; total: number }> {
  const take = srcs.slice(0, max)
  return { images: await Promise.all(take.map(toApiImage)), total: srcs.length }
}

/**
 * Everything the AI should see for one question and answer. With pictures switched off
 * (no vision model) nothing is loaded, but the counts still tell the grader that pictures exist.
 */
export async function gatherPictures(questionHtml: string, answerHtml: string, enabled: boolean) {
  const q = questionImageSources(questionHtml)
  const a = answerImageSources(answerHtml)
  if (!enabled) return { question: [], questionTotal: q.length, answer: [], answerTotal: a.length }
  const [qi, ai] = await Promise.all([prepareImages(q, MAX_QUESTION_IMAGES), prepareImages(a, MAX_ANSWER_IMAGES)])
  return { question: qi.images, questionTotal: q.length, answer: ai.images, answerTotal: a.length }
}
