import { useId } from 'react'
import Icon from '../../components/Icon'
import type { State, Task, Verdict } from '../types'
import { Text } from './Text'

const answered = (s: State, key: string) => String(s[key] ?? '').trim() !== ''
export const isDone = (task: Task<State>, s: State) => ('done' in task ? task.done(s) : answered(s, task.key))

/**
 * What to do in this step, in order: things to do in the experiment, a choice, a number to read or work out.
 * The first open one stands out; none is locked.
 */
export function Tasks({ tasks, s, set, verdict, solved, check }: {
  tasks: Task<State>[]
  s: State
  set: (patch: State, live?: boolean) => void
  verdict?: Verdict
  solved: boolean
  check: () => void
}) {
  const ns = useId()
  const list = tasks.filter((t) => !t.when || t.when(s))
  const next = solved ? -1 : list.findIndex((t) => !isDone(t, s))
  return (
    <ol className="sim-tasks">
      {list.map((task, i) => {
        const done = solved || isDone(task, s)
        const id = `${ns}${i}`
        const wrong = 'key' in task && verdict?.ok === false && verdict.at === task.key
        const locked = solved || ('key' in task && !!task.lock?.(s))
        return (
          <li key={i} className={`${done ? 'done' : ''}${i === next ? ' now' : ''}${wrong ? ' wrong' : ''}`}>
            <span className="sim-mark" aria-hidden>
              {done && !wrong ? <Icon name="check" size={14} /> : i + 1}
            </span>
            <div>
              <div id={id}>
                <Text md={task.text} line />
              </div>
              {'options' in task && (
                <div className="sim-options" role="radiogroup" aria-labelledby={id}>
                  {task.options.map(([value, label]) => (
                    <label key={value} className={`sim-option${s[task.key] === value ? ' on' : ''}${locked ? ' locked' : ''}`}>
                      <input
                        type="radio"
                        name={id}
                        checked={s[task.key] === value}
                        disabled={locked && s[task.key] !== value}
                        onChange={() => !locked && set({ [task.key]: value })}
                      />
                      <Text md={label} line />
                    </label>
                  ))}
                </div>
              )}
              {'unit' in task && (
                <label className="sim-number">
                  {task.label && <Text md={task.label} line />}
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    aria-labelledby={task.label ? undefined : id}
                    aria-invalid={wrong || undefined}
                    readOnly={locked}
                    value={String(s[task.key] ?? '')}
                    maxLength={16}
                    onChange={(e) => set({ [task.key]: e.target.value }, true)}
                    onBlur={() => set({})}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                      e.preventDefault()
                      check()
                    }}
                  />
                  {task.unit && <span className="sim-unit">{task.unit}</span>}
                </label>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
