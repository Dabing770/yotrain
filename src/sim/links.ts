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
  q('fy1-mittakaava', 'neliot', '1.1', 2, 'Yksikkömuunnoksia', 'neliot'),
  q('fy1-mittakaava', 'tiheys', '1.1', 6, 'Kiven tiheys', 'tiheys'),
  q('fy1-mittakaava', 'kuu', '1.1', 7, 'Pienoismalli avaruudesta'),
  q('fy1-mittaus', 'viivain', '1.2', 1, 'Viivaimen lukeminen', 'viivain'),
  q('fy1-mittaus', 'vaaka', '1.2', 4, 'Millainen virhe?', 'vaaka'),
  q('fy1-mittaus', 'kymmenen', '1.2', 5, 'Heilurin jaksonaika'),
  q('fy1-mittaus', 'koe', '1.2', 8, 'Suunnittele tutkimus'),
  q('fy1-malli', 'suora', '1.3', 3, 'Tiheys kuvaajasta', 'suora'),
  q('fy1-malli', 'ennuste', '1.3', 5, 'Kynttilän palaminen'),
  q('fy1-malli', 'kayra', '1.3', 8, 'Putoava kuula'),
  q('fy4-auto', 'kolme', '4.1', 4, 'Nopeuden kuvaaja'),
  q('fy4-tyonto', 'voimat', '4.2', 5, 'Luistelijat'),
  q('fy4-kelkka', 'vaaka', '4.3', 7, 'Kelkan veto'),
  q('fy4-kitka', 'huippu', '4.4', 4, 'Kitka vetovoiman funktiona'),
  q('fy5-kaarteessa', 'kitka', '5.2', 4, 'Auto kaarteessa'),
  q('fy5-kaarteessa', 'vauhti', '5.2', 7, 'Voima nopeuden neliön funktiona', 'vauhti'),
  q('fy6-mittarit', 'virta', '6.1', 3, 'Mittarit piirissä'),
  q('fy6-ohmin-laki', 'ennuste', '6.1', 2, 'Lämmitysvastus', 'ennuste'),
  q('fy6-ohmin-laki', 'lamppu', '6.1', 4, 'Kaksi komponenttia'),
  q('fy6-virran-jako', 'suunta', '6.3', 5, 'Virrat solmussa', 'suunta'),
  q('fy6-virran-jako', 'lamput', '6.3', 3, 'Kolme lamppua'),
  q('fy6-lampo', 'kuvaaja', '6.2', 7, 'Teho virran funktiona', 'kuvaaja'),
  q('fy6-lampo', 'nelio', '6.2', 5, 'Lamppu väärässä jännitteessä'),
  q('fy6-lampo', 'johto', '6.2', 8, 'Jatkojohtokela'),
]

/** The simulation for one exercise. */
export const linkFor = (questionId: string) => LINKS.find((x) => x.questionId === questionId)
/** The exercises a lesson offers after a step, or at its end. */
export const linksAfter = (lesson: string, step?: string) => LINKS.filter((x) => x.lesson === lesson && x.after === step)
