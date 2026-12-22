import type { Db, Sim, SimStep, SimWork } from '../store'

/**
 * Progress in the simulation lessons as records: joining two copies of it, and checking one that comes from
 * outside (a backup, another device). What happens inside a lesson is in player/.
 */

const PREFIX = 'sim:'
/** The study log knows a lesson by this id; it starts like every physics id. */
const REF = 'fy-sim-'
export const simRef = (id: string) => REF + id
export const simIdOf = (ref: string | undefined) => (ref?.startsWith(REF) ? ref.slice(REF.length) : undefined)

/** Done on one's own counts for more than the example; of two equal ones the first day counts. */
function better(a: SimStep | undefined, b: SimStep | undefined): SimStep {
  if (!a || !b) return (a ?? b)!
  if (a.how !== b.how) return a.how === 'own' ? a : b
  return a.at <= b.at ? a : b
}

/** The experiments of the newer copy, and the steps done in either. */
export function joinSim(a: Sim, b: Sim): Sim {
  const [newer, older] = b.updatedAt > a.updatedAt ? [b, a] : [a, b]
  const ids = [...new Set([...Object.keys(newer.steps), ...Object.keys(older.steps)])].sort()
  return { ...newer, steps: Object.fromEntries(ids.map((id) => [id, better(newer.steps[id], older.steps[id])])) }
}

/**
 * A lesson learnt again starts from nothing: what is older than that must not bring its steps back, not even in a
 * copy that was written to later without knowing about it.
 */
export function mergeSims(a: Db['sims'], b: Db['sims'], deleted: Db['deleted']): Db['sims'] {
  const out: Db['sims'] = {}
  for (const src of [a, b])
    for (const [id, x] of Object.entries(src)) {
      const since = deleted[PREFIX + id] ?? -1
      if (since >= x.updatedAt) continue
      const steps = Object.entries(x.steps).filter(([, s]) => s.at > since)
      const mine = steps.length < Object.keys(x.steps).length ? { ...x, steps: Object.fromEntries(steps) } : x
      out[id] = out[id] ? joinSim(out[id], mine) : mine
    }
  return out
}

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const isTime = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0
const ID = /^[a-z0-9-]+$/
/** An experiment is a few numbers, arrows and wires; anything much larger is not one of ours. */
const MAX_WORK = 20_000

const isWork = (x: unknown): x is SimWork =>
  isRecord(x) && isRecord(x.s) && isTime(x.n) && isTime(x.tries) && JSON.stringify(x.s).length <= MAX_WORK
const isStep = (x: unknown): x is SimStep => isRecord(x) && (x.how === 'own' || x.how === 'shown') && isTime(x.at)
const pick = <T>(r: Record<string, unknown>, ok: (x: unknown) => x is T) =>
  Object.fromEntries(Object.entries(r).filter((e): e is [string, T] => ID.test(e[0]) && ok(e[1])))

/** Lessons from another copy: what is not a plausible record is left out, and so is a spoilt part of a good one. */
export function readSims(sims: unknown): Db['sims'] {
  const out: Db['sims'] = {}
  if (!isRecord(sims)) return out
  for (const [id, x] of Object.entries(sims)) {
    if (
      !ID.test(id) || id in Object.prototype || !isRecord(x) || x.id !== id || x.schemaVersion !== 1 || !isTime(x.lessonVersion) ||
      typeof x.step !== 'string' || !isRecord(x.work) || !isRecord(x.steps) || !isTime(x.updatedAt)
    )
      continue
    out[id] = { ...(x as Sim), work: pick(x.work, isWork), steps: pick(x.steps, isStep) }
  }
  return out
}
