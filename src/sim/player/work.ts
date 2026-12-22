import type { Sim, SimWork } from '../../store'
import { END, isStop, type LessonMeta } from '../catalogue'
import type { AnyStep, Lesson, State } from '../types'

/** The experiments of a lesson between the screen and the records. No page here: scripts/test-sim.mjs runs all of it. */

/** The steps, and the free experiment at the end. */
export type Stop = Pick<AnyStep, 'start' | 'vary' | 'limits' | 'check'>
export const stopOf = (lesson: Lesson, id: string): Stop =>
  id === END ? { start: lesson.free.start, check: () => ({ ok: false, say: '' }) } : lesson.steps[id]

/** A new try: with the lesson's own numbers (n = 0) or with other ones. */
export function fresh(stop: Stop, n = 0): SimWork {
  return { s: { ...structuredClone(stop.start), ...(n ? structuredClone(stop.vary?.(n) ?? {}) : {}) }, n, tries: 0 }
}

/** The same kind of value as the lesson starts with? */
function fits(start: unknown, x: unknown, range?: [number, number]): boolean {
  if (x === undefined) return false
  // "not drawn yet" becomes a number
  if (start === null || x === null) return x === null || (typeof x === 'number' && Number.isFinite(x))
  if (Array.isArray(start)) return Array.isArray(x)
  if (typeof start !== typeof x || Array.isArray(x)) return false
  return typeof x !== 'number' || (Number.isFinite(x) && (!range || (x >= range[0] && x <= range[1])))
}

/** A saved experiment on the screen again; what no longer fits the step starts afresh. */
export function revive(stop: Stop, saved: SimWork | undefined): SimWork {
  if (!saved) return fresh(stop)
  const base = fresh(stop, saved.n)
  const s: State = {}
  for (const [k, v] of Object.entries(base.s)) s[k] = fits(v, saved.s[k], stop.limits?.[k]) ? saved.s[k] : v
  const work = { ...saved, s }
  try {
    stop.check(s)
    return work
  } catch {
    return fresh(stop)
  }
}

/** Where to go on: the step left last, under its present name. */
export function placeOf(meta: LessonMeta, lesson: Pick<Lesson, 'renamed'>, saved: Sim | undefined): string {
  const step = saved && (lesson.renamed?.[saved.step] ?? saved.step)
  return step && isStop(meta, step) ? step : meta.steps[0].id
}

/**
 * The record to write on: a new one, or the saved one brought up to the present lesson. After a change that makes
 * old experiments useless they are dropped; the steps done stay done.
 */
export function recordOf(meta: LessonMeta, lesson: Pick<Lesson, 'renamed'>, saved: Sim | undefined): Omit<Sim, 'updatedAt'> {
  const blank = { id: meta.id, schemaVersion: 1 as const, lessonVersion: meta.version, step: meta.steps[0].id, work: {}, steps: {} }
  if (!saved) return blank
  const name = (id: string) => lesson.renamed?.[id] ?? id
  const known = <T>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).flatMap(([id, x]) => (isStop(meta, name(id)) ? [[name(id), x]] : [])))
  return { ...blank, step: placeOf(meta, lesson, saved), work: outdated(meta, saved) ? {} : known(saved.work), steps: known(saved.steps) }
}

export const outdated = (meta: LessonMeta, saved: Sim | undefined) => !!saved && saved.lessonVersion !== meta.version

/** Steps done of all, and whether every one is. */
export function doneIn(meta: LessonMeta, saved: Sim | undefined) {
  const n = meta.steps.filter((s) => saved?.steps[s.id]).length
  return { n, of: meta.steps.length, all: n === meta.steps.length }
}
