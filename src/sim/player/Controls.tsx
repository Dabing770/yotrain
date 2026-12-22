import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import Icon from '../../components/Icon'
import { clamp, fi, num } from '../format'
import type { SceneProps } from '../types'
import type { Run } from './useRun'

const tidy = (x: number, step: number) => Number((Math.round(x / step) * step).toFixed(6))

/**
 * A quantity to change: drag, press − and +, or type it. `onLive` follows the drag, `onDone` comes once it is
 * let go (and after a button or a typed number), so that a new run starts only then.
 */
export function Slider({ label, sym, unit, value, min, max, step = 1, nudge = step, digits = 0, show, onLive, onDone, disabled }: {
  label: string
  sym?: ReactNode
  unit?: string
  value: number
  min: number
  max: number
  step?: number
  /** what − and + change */
  nudge?: number
  digits?: number
  /** the value in words instead of a field to type in (a logarithmic scale, …) */
  show?: string
  onLive?: (x: number) => void
  onDone: (x: number) => void
  disabled?: boolean
}) {
  const id = useId()
  const range = useRef<HTMLInputElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  // React has no event for letting go of a range field
  useEffect(() => {
    const el = range.current!
    const end = () => done.current(Number(el.value))
    el.addEventListener('change', end)
    return () => el.removeEventListener('change', end)
  }, [])
  const [text, setText] = useState<string>()
  const type = () => {
    const x = num(text ?? '', unit)
    setText(undefined)
    if (!Number.isNaN(x)) onDone(clamp(tidy(x, step), min, max))
  }
  const by = (d: number) => onDone(clamp(tidy(value + d, step), min, max))
  return (
    <div className={`sim-slider${disabled ? ' off' : ''}`}>
      <div className="sim-slider-top">
        <label htmlFor={id}>
          {label} {sym && <span className="sim-sym">{sym}</span>}
        </label>
        {show !== undefined ? (
          <output className="sim-value">{show}</output>
        ) : (
          <span className="sim-value">
            <input
              type="text"
              inputMode="decimal"
              aria-label={`${label}${unit ? ` (${unit})` : ''}`}
              disabled={disabled}
              value={text ?? fi(value, digits)}
              style={{ width: `calc(${Math.max(2, (text ?? fi(value, digits)).length)}ch + 20px)` }}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => text !== undefined && type()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') type()
                else if (e.key === 'Escape') setText(undefined)
              }}
            />
            {unit}
          </span>
        )}
      </div>
      <div className="sim-slider-row">
        <button type="button" className="sim-round" aria-label={`Pienennä: ${label}`} disabled={disabled || value <= min} onClick={() => by(-nudge)}>
          −
        </button>
        <input
          ref={range}
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-valuetext={show ?? `${fi(value, digits)} ${unit ?? ''}`.trim()}
          style={{ '--p': `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
          onChange={(e) => (onLive ?? onDone)(Number(e.target.value))}
        />
        <button type="button" className="sim-round" aria-label={`Suurenna: ${label}`} disabled={disabled || value >= max} onClick={() => by(nudge)}>
          +
        </button>
      </div>
    </div>
  )
}

/** Both ends of a slider for one value of the experiment: while it moves, and once it is let go. */
export const moves = <S,>(set: SceneProps<S>['set'], key: keyof S & string) => ({
  onLive: (x: number) => set({ [key]: x } as unknown as Partial<S>, true),
  onDone: (x: number) => set({ [key]: x } as unknown as Partial<S>),
})

/** A few settings of the experiment beside each other; one of them is on. */
export function Toggle<T extends string>({ label, value, options, onPick, disabled }: { label: string; value: T; options: readonly (readonly [T, ReactNode])[]; onPick: (value: T) => void; disabled?: boolean }) {
  return (
    <span className="sim-toggle" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} disabled={disabled} onClick={() => onPick(v)}>
          {text}
        </button>
      ))}
    </span>
  )
}

/** Things that can each be on or off. */
export function Switches<K extends string>({ label, items, onPick, disabled }: { label: string; items: readonly { id: K; label: ReactNode; on: boolean }[]; onPick: (id: K) => void; disabled?: boolean }) {
  return (
    <div className="sim-switches" role="group" aria-label={label}>
      {items.map((x) => (
        <button key={x.id} type="button" aria-pressed={x.on} disabled={disabled} onClick={() => onPick(x.id)}>
          <Icon name={x.on ? 'check' : 'plus'} size={15} /> {x.label}
        </button>
      ))}
    </div>
  )
}

const RATES = [0.25, 0.5, 1, 2]

/** Run, pause, back to the start, one step on, slower and faster; the bar is the time of the experiment. */
export function RunBar({ run, step = 0.1, digits = 1, scale = 1, unit = 's', speak = 'sekuntia', disabled, children }: {
  run: Run
  step?: number
  digits?: number
  /** seconds of the experiment for one of the picture */
  scale?: number
  /** when the time is counted in years or minutes: as it is written, and as it is said */
  unit?: string
  speak?: string
  disabled?: boolean
  children?: ReactNode
}) {
  const { t, end, playing } = run
  // a scaled clock may give 0.9999999
  const rate = RATES.find((r) => Math.abs(r - run.rate) < 1e-6) ?? run.rate
  return (
    <div className="sim-run" role="group" aria-label="Kokeen ohjaus">
      <button type="button" className="sim-play" disabled={disabled} aria-label={playing ? 'Tauko' : t >= end ? 'Aja uudelleen' : 'Käynnistä'} onClick={playing ? run.pause : run.play}>
        <Icon name={playing ? 'pause' : 'play'} fill={!playing} />
      </button>
      <input
        type="range"
        className="sim-time"
        aria-label="Aika"
        aria-valuetext={`${fi(t * scale, digits)} ${speak}`}
        min={0}
        max={end}
        step={0.01}
        value={t}
        disabled={disabled}
        style={{ '--p': `${end ? (t / end) * 100 : 0}%` } as React.CSSProperties}
        onChange={(e) => run.seek(Number(e.target.value))}
      />
      <span className="sim-clock">
        {fi(t * scale, digits)} {unit}
      </span>
      <span className="sim-run-more">
        <button type="button" className="icon-btn" title="Askel eteenpäin" aria-label="Askel eteenpäin" disabled={disabled || t >= end} onClick={() => run.seek(t + step)}>
          <Icon name="step" size={18} />
        </button>
        <button type="button" className="icon-btn" title="Alkuun" aria-label="Takaisin alkuun" disabled={disabled || t <= 0} onClick={() => run.seek(0)}>
          <Icon name="restart" size={18} />
        </button>
        <button
          type="button"
          className="sim-rate"
          title="Nopeus"
          aria-label={`Kuvan nopeus ${fi(rate, rate % 1 ? 2 : 0)}-kertainen. Vaihda.`}
          onClick={() => run.setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}
        >
          {rate === 0.25 ? '¼' : rate === 0.5 ? '½' : rate}×
        </button>
      </span>
      {children}
    </div>
  )
}

/** What stays as it is in this step. */
export function Fixed({ items }: { items: ReactNode[] }) {
  return (
    <p className="sim-fixed small">
      <Icon name="lock" size={14} />
      <span className="sr-only">Lukittu: </span>
      {items.map((x, i) => (
        <span key={i}>{x}</span>
      ))}
    </p>
  )
}

/** The numbers of the experiment, kept in view while something is changed. */
export function Readings({ items }: { items: { label: string; value: ReactNode; tone?: string }[] }) {
  return (
    <dl className="sim-readings">
      {items.map((x) => (
        <div key={x.label} className={x.tone}>
          <dt>{x.label}</dt>
          <dd>{x.value}</dd>
        </div>
      ))}
    </dl>
  )
}
