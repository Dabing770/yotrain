import { useEffect, useRef, useState } from 'react'

/**
 * How fast a value is being moved by hand right now, in units per second. It falls to zero as soon as the hand stops.
 * `onRest` is told where it stands after it has not moved for a while.
 */
export function useMotion(x: number, { onRest, rest = 0.9 }: { onRest?: (x: number) => void; rest?: number } = {}): number {
  const [v, setV] = useState(0)
  const now = useRef({ x, seen: x, v: 0, still: 0, on: false, onRest })
  now.current.x = x
  now.current.onRest = onRest
  const id = useRef(0)
  useEffect(() => {
    const s = now.current
    if (s.on || s.x === s.seen) return
    s.on = true
    s.still = 0
    let last = performance.now()
    const tick = (at: number) => {
      const dt = Math.min(0.1, Math.max(0.004, (at - last) / 1000))
      last = at
      const move = s.x - s.seen
      s.seen = s.x
      s.still = move === 0 ? s.still + dt : 0
      // the hand trembles: a little of the past stays in it
      s.v += (move / dt - s.v) * (1 - Math.exp(-dt / 0.07))
      if (s.still > 0.25 && Math.abs(s.v) < 0.3) s.v = 0
      setV(s.v)
      if (s.still > rest) {
        s.on = false
        s.onRest?.(s.x)
        return
      }
      id.current = requestAnimationFrame(tick)
    }
    id.current = requestAnimationFrame(tick)
  }, [x, rest])
  useEffect(() => () => cancelAnimationFrame(id.current), [])
  return v
}
