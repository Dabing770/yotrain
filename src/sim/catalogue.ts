/**
 * The simulation lessons as the rest of the site sees them: names and addresses, no lesson code. The lessons
 * themselves (texts, experiments, checks) are loaded when one is opened: see load.ts.
 *
 * Ids and addresses are kept in the users' records and in links: never change them without `renamed` in the
 * lesson. Only plain data here: scripts/check-data.mjs reads this file too.
 */

/** One switch for every way in; the lessons stay reachable by their address. */
export const SIM_ON = true

export type StepMeta = { id: string; /** the question the step answers */ title: string }
export type LessonMeta = {
  id: string
  /** 'fy4', as in the topics */
  module: string
  slug: string
  /** practice set and textbook section on the same topic */
  code: string
  title: string
  /** what you do in it */
  about: string
  steps: StepMeta[]
  /** goes up when experiments saved by the version before cannot be used any more */
  version: number
  /** lessons that should come first */
  needs: string[]
}

export const LESSONS: LessonMeta[] = [
  {
    id: 'fy5-kaarteessa',
    module: 'fy5',
    slug: 'kaarteessa',
    code: '5.2',
    title: 'Pysyykö auto kaarteessa?',
    about: 'Muuta auton vauhtia, kaarteen sädettä ja tien pintaa. Etsi raja, jolla pito loppuu.',
    steps: [
      { id: 'suunta', title: 'Mihin auto jatkaa, jos pito katoaa kokonaan?' },
      { id: 'kiihtyvyys', title: 'Mihin kiihtyvyys osoittaa?' },
      { id: 'kitka', title: 'Mikä voima kääntää auton?' },
      { id: 'vauhti', title: 'Mitä tapahtuu, kun vauhti kaksinkertaistuu?' },
      { id: 'raja', title: 'Etsi suurin mahdollinen vauhti.' },
      { id: 'sade', title: 'Mitä muuttuu, jos kaarteen säde kaksinkertaistuu?' },
    ],
    version: 1,
    needs: [],
  },
  {
    id: 'fy6-mittarit',
    module: 'fy6',
    slug: 'mittarit',
    code: '6.1',
    title: 'Mitä mittari näyttää?',
    about: 'Kytke virtamittari ja jännitemittari, lue lukemat ja korjaa väärä kytkentä.',
    steps: [
      { id: 'piiri', title: 'Miksi lamppu ei pala?' },
      { id: 'virta', title: 'Miten virta mitataan?' },
      { id: 'jannite', title: 'Miten jännite mitataan?' },
      { id: 'resistanssit', title: 'Millainen on hyvä mittari?' },
      { id: 'vika', title: 'Mikä kytkennässä on vialla?' },
      { id: 'uusi', title: 'Mittaa uusi piiri.' },
    ],
    version: 1,
    needs: [],
  },
]

/** The last stop of every lesson: a free experiment and what to remember. */
export const END = 'lopuksi'

const byId = new Map(LESSONS.map((l) => [l.id, l]))
export const lessonById = (id: string | undefined) => (id === undefined ? undefined : byId.get(id))
export const lessonAt = (module: string | undefined, slug: string | undefined) => LESSONS.find((l) => l.module === module && l.slug === slug)
export const lessonUrl = (l: LessonMeta, step?: string) => `/sim/${l.module}/${l.slug}${step ? `/${step}` : ''}`
export const isStop = (l: LessonMeta, step: string) => step === END || l.steps.some((s) => s.id === step)
