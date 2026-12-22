/**
 * An experiment often waits for an answer: a prediction is worth little once the result has been seen. What waits
 * looks dim, and a touch on it does nothing. These find it, so that the page can say why and lead to what is to be
 * done first.
 */

/** Whole controls that are off. A − at its smallest value, or "save" with nothing new to save, is not one of them. */
const SHUT = '.sim-slider.off, .sim-play:disabled, .sim-toggle button:disabled, .sim-switches button:disabled'

/** How much of the experiment waits: nothing, a part, or everything in it that could be used */
export function shutIn(stage: Element): '' | 'some' | 'all' {
  const all = [...stage.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input')].filter((e) => !e.closest('.sim-now, .sim-run-more'))
  if (all.length && all.every((e) => e.disabled)) return 'all'
  return stage.querySelector(SHUT) ? 'some' : ''
}

/** Is there something that waits at this point of the screen? What is off lets the touch through to the stage. */
export function waitsAt(stage: Element, x: number, y: number): boolean {
  return [...stage.querySelectorAll(shutIn(stage) === 'all' ? `${SHUT}, :disabled` : SHUT)].some((e) => {
    // the run button stands for the whole bar beside it
    const r = (e.closest('.sim-run') ?? e).getBoundingClientRect()
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
  })
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** "Look here": a ring that swells twice. Without motion it only stays for a moment. */
export function ring(el: HTMLElement) {
  const colour = getComputedStyle(el).getPropertyValue('--accent').trim() || 'currentColor'
  const at = (px: number) => `${px}px solid ${colour}`
  if (calm()) el.animate({ outline: [at(3), at(3)], outlineOffset: ['5px', '5px'] }, 1600)
  else el.animate({ outline: [at(0), at(3), at(0)], outlineOffset: ['1px', '6px', '1px'] }, { duration: 700, iterations: 2, easing: 'ease-in-out' })
}

/** Into view when it is not in it already. True when the page had to move. */
export function reveal(el: HTMLElement, block: ScrollLogicalPosition): boolean {
  const r = el.getBoundingClientRect()
  // under the bar at the top, or behind the one at the bottom of a phone
  if (r.top >= 70 && r.bottom <= innerHeight - 90) return false
  el.scrollIntoView({ block, behavior: calm() ? 'auto' : 'smooth' })
  return true
}
