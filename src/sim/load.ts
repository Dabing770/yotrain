import type { Lesson } from './types'

/** Every lesson is a file of its own, loaded when it is opened. */
export const LOAD: Record<string, () => Promise<{ default: Lesson }>> = {
  'fy1-mittakaava': () => import('./lessons/fy1/mittakaava'),
  'fy1-mittaus': () => import('./lessons/fy1/mittaus'),
  'fy1-malli': () => import('./lessons/fy1/malli'),
  'fy2-energia': () => import('./lessons/fy2/energia'),
  'fy2-hyotysuhde': () => import('./lessons/fy2/hyotysuhde'),
  'fy2-tuotanto': () => import('./lessons/fy2/tuotanto'),
  'fy3-tyo': () => import('./lessons/fy3/tyo'),
  'fy3-paine': () => import('./lessons/fy3/paine'),
  'fy3-sisaenergia': () => import('./lessons/fy3/sisaenergia'),
  'fy3-olomuoto': () => import('./lessons/fy3/olomuoto'),
  'fy3-laajeneminen': () => import('./lessons/fy3/laajeneminen'),
  'fy3-kaasu': () => import('./lessons/fy3/kaasu'),
  'fy4-auto': () => import('./lessons/fy4/auto'),
  'fy4-tyonto': () => import('./lessons/fy4/tyonto'),
  'fy4-kelkka': () => import('./lessons/fy4/kelkka'),
  'fy4-kitka': () => import('./lessons/fy4/kitka'),
  'fy4-energia': () => import('./lessons/fy4/energia'),
  'fy4-tormays': () => import('./lessons/fy4/tormays'),
  'fy5-momentti': () => import('./lessons/fy5/momentti'),
  'fy5-kaarteessa': () => import('./lessons/fy5/kaarteessa'),
  'fy5-planeetat': () => import('./lessons/fy5/planeetat'),
  'fy5-varahtely': () => import('./lessons/fy5/varahtely'),
  'fy5-aallot': () => import('./lessons/fy5/aallot'),
  'fy5-interferenssi': () => import('./lessons/fy5/interferenssi'),
  'fy5-aani': () => import('./lessons/fy5/aani'),
  'fy6-mittarit': () => import('./lessons/fy6/mittarit'),
  'fy6-ohmin-laki': () => import('./lessons/fy6/ohmin-laki'),
  'fy6-virran-jako': () => import('./lessons/fy6/virran-jako'),
  'fy6-lampo': () => import('./lessons/fy6/lampo'),
  'fy6-akku': () => import('./lessons/fy6/akku'),
  'fy6-kentta': () => import('./lessons/fy6/kentta'),
  'fy6-kondensaattori': () => import('./lessons/fy6/kondensaattori'),
  'fy6-diodi': () => import('./lessons/fy6/diodi'),
  'fy7-magneetit': () => import('./lessons/fy7/magneetit'),
  'fy7-hiukkanen': () => import('./lessons/fy7/hiukkanen'),
  'fy7-johdin': () => import('./lessons/fy7/johdin'),
  'fy7-induktio': () => import('./lessons/fy7/induktio'),
  'fy7-generaattori': () => import('./lessons/fy7/generaattori'),
  'fy7-sateily': () => import('./lessons/fy7/sateily'),
  'fy7-valo': () => import('./lessons/fy7/valo'),
  'fy7-hila': () => import('./lessons/fy7/hila'),
  'fy8-fotoni': () => import('./lessons/fy8/fotoni'),
  'fy8-atomi': () => import('./lessons/fy8/atomi'),
  'fy8-ydin': () => import('./lessons/fy8/ydin'),
  'fy8-hajoaminen': () => import('./lessons/fy8/hajoaminen'),
  'fy8-reaktiot': () => import('./lessons/fy8/reaktiot'),
  'fy8-ionisoiva': () => import('./lessons/fy8/ionisoiva'),
  'fy8-hiukkaset': () => import('./lessons/fy8/hiukkaset'),
  'fy8-kosmos': () => import('./lessons/fy8/kosmos'),
}

const loaded = new Map<string, Promise<Lesson>>()
export function loadLesson(id: string): Promise<Lesson> {
  let p = loaded.get(id)
  if (!p) {
    p = LOAD[id]().then((m) => m.default)
    // no connection: the next visit tries again
    p.catch(() => loaded.delete(id))
    loaded.set(id, p)
  }
  return p
}
