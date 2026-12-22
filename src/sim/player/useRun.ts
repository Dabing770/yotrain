import { useEffect, useRef, useState } from 'react'

export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** One run of an experiment on its own clock, in seconds of the experiment. */
export type Run = {
  t: number
  end: number
  playing: boolean
  /** seconds of the experiment per second of the user */
  rate: number
  setRate: (rate: number) => void
  /** from where it stands; from the start when it is over */
  play: () => void
  pause: () => void
  /** to a moment, standing still */
  seek: (t: number) => void
  /** a new run from the start. Without motion (the system setting) it is over at once. */
  restart: () => void
}

/**
 * The clock of a run. It stands still when the page is hidden and goes on only when asked, so nothing moves by
 * itself when the student comes back.
 */
export function useRun({ end, at = 0, rate: first = 1, onEnd, onRest }: {
  end: number
  at?: number
  rate?: number
  /** it got to the end while running */
  onEnd?: () => void
  /** it stands still now, or the experiment is being left: a moment worth keeping */
  onRest?: (t: number) => void
}): Run {
  const [t, setT] = useState(() => Math.min(at, end))
  const [playing, setPlaying] = useState(false)
  const [rate, setRate] = useState(first)
  const now = useRef({ t, end, rate, playing, onEnd, onRest })
  now.current = { ...now.current, end, rate, playing, onEnd, onRest }
  const put = (x: number) => {
    now.current.t = x
    setT(x)
  }
  const rest = () => now.current.onRest?.(now.current.t)

  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let id = requestAnimationFrame(function tick(at) {
      // a page that was slow for a moment must not jump ahead
      const dt = Math.min(Math.max(at - last, 0) / 1000, 0.1)
      last = at
      const next = now.current.t + dt * now.current.rate
      if (next < now.current.end) {
        put(next)
        id = requestAnimationFrame(tick)
        return
      }
      put(now.current.end)
      setPlaying(false)
      now.current.onEnd?.()
      rest()
    })
    const hide = () => {
      if (document.visibilityState !== 'hidden') return
      setPlaying(false)
      rest()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      cancelAnimationFrame(id)
      document.removeEventListener('visibilitychange', hide)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing])
  // leaving the step in the middle of a run
  useEffect(() => () => void (now.current.playing && rest()), []) // eslint-disable-line react-hooks/exhaustive-deps

  // the end may have moved (another speed or radius)
  const shown = Math.min(t, end)
  return {
    t: shown,
    end,
    playing,
    rate,
    setRate,
    play: () => {
      if (now.current.t >= now.current.end) put(0)
      setPlaying(true)
    },
    pause: () => {
      setPlaying(false)
      rest()
    },
    seek: (x) => {
      setPlaying(false)
      put(Math.min(Math.max(x, 0), now.current.end))
    },
    restart: () => {
      if (calm()) {
        setPlaying(false)
        put(now.current.end)
        now.current.onEnd?.()
        rest()
        return
      }
      put(0)
      setPlaying(true)
    },
  }
}
