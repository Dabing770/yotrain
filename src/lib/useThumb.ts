import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { Spring } from './spring'

/**
 * The highlight behind the selected item of a row of choices. It slides from wherever it is now to
 * the item matching `selector`; with no such item it fades out where it is.
 * `key` changes when the selection or the set of items does.
 */
export function useThumb(box: RefObject<HTMLElement>, thumb: RefObject<HTMLElement>, selector: string, key: string) {
  const springs = useRef<{ x: Spring; w: Spring } | null>(null)

  const place = (animate: boolean) => {
    const b = box.current
    const th = thumb.current
    if (!b || !th) return
    if (!springs.current) {
      springs.current = {
        x: new Spring(0, (v) => (th.style.transform = `translateX(${v}px)`), { response: 0.32 }),
        w: new Spring(0, (v) => (th.style.width = `${v}px`), { response: 0.32 }),
      }
    }
    const on = b.querySelector<HTMLElement>(selector)
    const shown = th.style.opacity === '1'
    th.style.opacity = on ? '1' : '0'
    if (!on) return
    const { x, w } = springs.current
    if (animate && shown) {
      x.to(on.offsetLeft)
      w.to(on.offsetWidth)
    } else {
      x.jump(on.offsetLeft)
      w.jump(on.offsetWidth)
    }
  }

  const placed = useRef(false)
  useLayoutEffect(() => {
    place(placed.current)
    placed.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // Only a real change of the control's size (window, language) snaps the thumb into place.
  useEffect(() => {
    const b = box.current
    if (!b) return
    let last = b.offsetWidth
    const ro = new ResizeObserver(() => {
      if (b.offsetWidth === last) return
      last = b.offsetWidth
      // mid-slide (the bold label changed width): retarget, don't snap
      place(!!springs.current?.x.moving)
    })
    ro.observe(b)
    return () => {
      ro.disconnect()
      springs.current?.x.stop()
      springs.current?.w.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
