import { useEffect, useRef, useState } from 'react'

type Kit = { ctx: AudioContext; osc: OscillatorNode; vol: GainNode }
/** Never loud: the largest gain of a tone */
const TOP = 0.09

/**
 * A quiet tone from the loudspeaker, for those who want to hear it: nothing in a lesson needs it. It starts only when
 * asked, and stops when the page is hidden or left. `loud`: 0…1; `parts`: shares of f, 2f, 3f, …
 */
export function useTone(f: number, loud = 1, parts?: number[]) {
  const [on, setOn] = useState(false)
  const kit = useRef<Kit>()
  const key = parts?.map((a) => a.toFixed(3)).join()
  useEffect(() => {
    if (!on) return
    const Make = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Make) return setOn(false)
    const ctx = new Make()
    const [osc, vol] = [ctx.createOscillator(), ctx.createGain()]
    vol.gain.value = 0
    osc.connect(vol).connect(ctx.destination)
    osc.start()
    kit.current = { ctx, osc, vol }
    const hide = () => document.hidden && setOn(false)
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      kit.current = undefined
      vol.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
      setTimeout(() => ctx.close().catch(() => {}), 150)
    }
  }, [on])
  useEffect(() => {
    const k = kit.current
    if (!on || !k) return
    k.osc.frequency.setTargetAtTime(f, k.ctx.currentTime, 0.02)
    k.vol.gain.setTargetAtTime(TOP * Math.max(0, Math.min(1, loud)), k.ctx.currentTime, 0.03)
    if (parts?.length) {
      const imag = new Float32Array([0, ...parts])
      k.osc.setPeriodicWave(k.ctx.createPeriodicWave(new Float32Array(imag.length), imag))
    } else k.osc.type = 'sine'
  }, [on, f, loud, key])
  return { on, toggle: () => setOn((x) => !x) }
}

export const Listen = ({ tone, disabled }: { tone: { on: boolean; toggle: () => void }; disabled?: boolean }) => (
  <button type="button" className="btn small" aria-pressed={tone.on} disabled={disabled} onClick={tone.toggle}>
    {tone.on ? 'Hiljennä' : 'Kuuntele'}
  </button>
)
