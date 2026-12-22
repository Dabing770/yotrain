/**
 * Which simulation goes with which basic exercise, both ways. scripts/check-data.mjs compares every line with the
 * lessons and the questions, by number and name, and stops the build when one no longer fits.
 *
 * Only plain data and types here, for that script.
 */
export type SimLink = {
  lesson: string
  /** where to look it up when the exercise is hard */
  step: string
  /** the step after which the lesson offers the exercise; none: at the end */
  after?: string
  code: string
  examId: string
  questionId: string
  number: number
  title: string
}

const q = (lesson: string, step: string, code: string, number: number, title: string, after?: string): SimLink => {
  const examId = `fy-harj-${code.replace('.', '-')}`
  return { lesson, step, ...(after ? { after } : {}), code, examId, questionId: `${examId}-${number}`, number, title }
}

export const LINKS: SimLink[] = [
  q('fy5-kaarteessa', 'kitka', '5.2', 4, 'Auto kaarteessa'),
  q('fy5-kaarteessa', 'vauhti', '5.2', 7, 'Voima nopeuden neliön funktiona', 'vauhti'),
  q('fy6-mittarit', 'virta', '6.1', 3, 'Mittarit piirissä'),
]

/** The simulation for one exercise. */
export const linkFor = (questionId: string) => LINKS.find((x) => x.questionId === questionId)
/** The exercises a lesson offers after a step, or at its end. */
export const linksAfter = (lesson: string, step?: string) => LINKS.filter((x) => x.lesson === lesson && x.after === step)
