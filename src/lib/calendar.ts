import type { ExamEvent } from '../store'

// Both inputs are civil dates (YYYY-MM-DD), with today taken from the local clock.
// ISO date-only strings parse at UTC midnight, so a change of offset cannot lose a day.
export const daysUntil = (date: string, today: string) => (Date.parse(date) - Date.parse(today)) / 86400000

/** Use local noon for labels, never render a UTC midnight in the user's time zone. */
export const localDate = (date: string) => new Date(date + 'T12:00:00')

export function examSchedule(events: Record<string, ExamEvent>, today: string) {
  const all = Object.values(events).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  const byDay = new Map<string, ExamEvent[]>()
  for (const event of all) {
    const list = byDay.get(event.date)
    if (list) list.push(event)
    else byDay.set(event.date, [event])
  }
  const upcoming = all.filter((event) => event.date >= today)
  const past = all.filter((event) => event.date < today).reverse()
  const next = upcoming[0]
  const remaining = next ? daysUntil(next.date, today) : null
  const extra = next ? byDay.get(next.date)!.length - 1 : 0
  return { today, upcoming, past, byDay, next, remaining, extra }
}

/** Month keys are YYYY-MM. Monday is column zero, including on Sunday-starting months. */
export function examMonth(month: string) {
  const first = localDate(month + '-01')
  const year = first.getFullYear()
  const index = first.getMonth()
  const count = new Date(year, index + 1, 0).getDate()
  const days = Array.from({ length: count }, (_, i) => month + '-' + String(i + 1).padStart(2, '0'))
  const offset = (first.getDay() + 6) % 7
  const trailing = (7 - (offset + count) % 7) % 7
  const prev = index === 0 ? (year - 1) + '-12' : year + '-' + String(index).padStart(2, '0')
  const next = index === 11 ? (year + 1) + '-01' : year + '-' + String(index + 2).padStart(2, '0')
  return { first, days, offset, trailing, prev, next }
}

export function examTone(remaining: number | null) {
  if (remaining === null || remaining > 30) return ''
  return remaining <= 7 ? 'exam-soon' : 'exam-near'
}
