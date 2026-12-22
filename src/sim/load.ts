import type { Lesson } from './types'

/** Every lesson is a file of its own, loaded when it is opened. */
export const LOAD: Record<string, () => Promise<{ default: Lesson }>> = {
  'fy5-kaarteessa': () => import('./lessons/fy5/kaarteessa'),
  'fy6-mittarit': () => import('./lessons/fy6/mittarit'),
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
