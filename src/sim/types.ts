import type { ComponentType } from 'react'

/** What a check says about the experiment and the answers. `say` is Markdown, in Finnish. */
export type Verdict = {
  ok: boolean
  say: string
  /** the answer that is wrong or missing */
  at?: string
  /** something for the scene to show along with it (earlier positions of the car, …) */
  show?: string
}

export type State = Record<string, unknown>

/** One thing to do in a step. They are done in order, but nothing is locked: the list only shows how far one is. */
export type Task<S> = {
  /** Markdown */
  text: string
  when?: (s: S) => boolean
} & (
  | { done: (s: S) => boolean }
  /** pick one; `lock`: an answer that has been put to the test stays as it was */
  | { key: keyof S & string; options: [value: string, label: string][]; lock?: (s: S) => boolean }
  /** type a number */
  | { key: keyof S & string; unit: string; label?: string; lock?: (s: S) => boolean }
)

export type SceneProps<S> = {
  s: S
  /** `live` while something is being dragged: the end of it comes as a call of its own, and is saved */
  set: (patch: Partial<S>, live?: boolean) => void
  /** the task is done, or its example is on the screen: the result may be drawn in */
  solved: boolean
  verdict?: Verdict
  /** run the check, as the button does */
  check: () => void
}

export type Step<S extends State = State> = {
  /** what the student has to know before the task, a few short sentences */
  text: string
  start: S
  tasks: Task<S>[]
  Scene: ComponentType<SceneProps<S>>
  check: (s: S) => Verdict
  hint: string | ((s: S) => string)
  /** the example: this experiment, done right */
  solve: (s: S) => S
  /** other numbers for trying again after the example (n = 1, 2, …) */
  vary?: (n: number) => Partial<S>
  /** why it is so; shown when the task is done */
  after: string | ((s: S) => string)
  /** saved numbers outside these are not used */
  limits?: Partial<Record<keyof S & string, [min: number, max: number]>>
}

/** Step types differ; the player only passes their state around. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyStep = Step<any>
export const step = <S extends State>(x: Step<S>): AnyStep => x

export type Term = { fi: string; en: string; say: string }

export type Lesson = {
  /** words of the lesson; in the texts [[lepokitka]] or, in another form, [[lepokitka|lepokitkan]] */
  terms: Record<string, Term>
  steps: Record<string, AnyStep>
  /** the experiment with everything free, after the last step */
  free: { text: string; start: State; Scene: ComponentType<SceneProps<any>> } // eslint-disable-line @typescript-eslint/no-explicit-any
  /** what to remember */
  remember: string[]
  /** what the model leaves out */
  limits: string
  /** step ids of earlier versions: old -> new */
  renamed?: Record<string, string>
}
