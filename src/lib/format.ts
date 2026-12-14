import type { Lang } from '../i18n'

const LOCALE: Record<Lang, string> = { zh: 'zh-CN', fi: 'fi-FI', en: 'en-GB' }

export function fmtDate(ts: number, lang: Lang) {
  return new Date(ts).toLocaleString(LOCALE[lang], { dateStyle: 'medium', timeStyle: 'short' })
}
export function fmtDay(ts: number, lang: Lang) {
  return new Date(ts).toLocaleDateString(LOCALE[lang], { dateStyle: 'medium' })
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
  const h = Math.floor(sec / 3600)
  const m = Math.round((sec % 3600) / 60)
  const hu = lang === 'zh' ? ' 小时' : ' h'
  const mu = lang === 'zh' ? ' 分钟' : ' min'
  if (h) return `${h}${hu}${m ? ` ${m}${mu}` : ''}`
  return `${m}${mu}`
}

export function pct(x: number) {
  return `${Math.round(x * 100)}%`
}
