import type { Lang } from '../i18n'

const LOCALE: Record<Lang, string> = { zh: 'zh-CN', fi: 'fi-FI', en: 'en-GB' }

export function fmtDate(ts: number, lang: Lang) {
  return new Date(ts).toLocaleString(LOCALE[lang], { dateStyle: 'medium', timeStyle: 'short' })
}
export function fmtDay(ts: number, lang: Lang) {
  return new Date(ts).toLocaleDateString(LOCALE[lang], { dateStyle: 'medium' })
}

/** 14.12. / 12月14日 / 14 Dec */
export function fmtShortDay(ts: number, lang: Lang) {
  return new Date(ts).toLocaleDateString(LOCALE[lang], lang === 'fi' ? { day: 'numeric', month: 'numeric' } : { day: 'numeric', month: 'short' })
}
export function fmtWeekday(ts: number, lang: Lang) {
  return new Date(ts).toLocaleDateString(LOCALE[lang], { weekday: 'short' })
}

/** 3725 -> "1:02:05", 125 -> "2:05" */
export function fmtClock(sec: number) {
  sec = Math.max(0, Math.floor(sec))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? h + ':' : ''}${mm}:${String(s).padStart(2, '0')}`
}

/** 5400 -> "1 h 30 min" */
export function fmtDuration(sec: number, lang: Lang) {
  const total = Math.round(sec / 60)
  const h = Math.floor(total / 60)
  const m = total % 60
  const hu = lang === 'zh' ? ' 小时' : ' h'
  const mu = lang === 'zh' ? ' 分钟' : ' min'
  if (h) return `${h}${hu}${m ? ` ${m}${mu}` : ''}`
  return `${m}${mu}`
}

/** "14:05", on the user's clock */
export function fmtTime(ts: number, lang: Lang) {
  return new Date(ts).toLocaleTimeString(LOCALE[lang], { hour: '2-digit', minute: '2-digit' })
}

/** 5400 -> "1:30" (hours:minutes), for the top bar */
export function fmtHm(sec: number) {
  const total = Math.floor(Math.max(0, sec) / 60)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** Like fmtDuration, but under a minute in seconds: "40 s" / "40 秒" */
export function fmtSpan(sec: number, lang: Lang) {
  return sec < 60 ? `${Math.max(0, Math.round(sec))}${lang === 'zh' ? ' 秒' : ' s'}` : fmtDuration(sec, lang)
}

export function pct(x: number) {
  return `${Math.round(x * 100)}%`
}
