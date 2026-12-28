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

export function rememberPlace(search: string, shown = 0) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ search, y: window.scrollY, shown }))
  } catch {
    // private mode: the list then simply opens at the top
  }
}

function saved(search: string): { y?: number; shown?: number } {
  try {
    const x = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    return x?.search === search ? x : {}
  } catch {
    return {}
  }
}

/** How many rows the list with these filters showed, if that was the last one left. */
export const shownIn = (search: string) => saved(search).shown ?? 0

/** Scroll position of the list with these filters, if that was the last one left. */
export const placeIn = (search: string): number | undefined => saved(search).y
