/** The way back from a question to the library list it was opened from: same filters, same place. */

/** Router state of a question opened from the library; kept while stepping to the next question. */
export type FromLibrary = {
  /** the list's filters, as a query string */
  library?: string
  /** its questions as they stood when one was opened: answering must not reshuffle prev / next */
  ids?: string[]
}
/** Router state of the link back. */
export type Returning = { returning?: boolean }

const KEY = 'yotrain.library.scroll'

export function rememberPlace(search: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ search, y: window.scrollY }))
  } catch {
    // private mode: the list then simply opens at the top
  }
}

/** Scroll position of the list with these filters, if that was the last one left. */
export function placeIn(search: string): number | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    return saved?.search === search ? saved.y : undefined
  } catch {
    return undefined
  }
}
