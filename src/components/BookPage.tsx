import type { ReactNode } from 'react'
import { useT } from '../i18n'
import { BOOK_SITE, bookUrl, openBook, pageLabel } from '../lib/book'
import { useBookUrl } from '../lib/bookFile'
import type { BookSubject } from '../subjects'
import Icon from './Icon'

/**
 * A page number of a textbook: opens the book there. With Ctrl or the middle button the book opens in a tab of its own.
 * `label` gets the number as printed.
 */
export function BookPage({ page, book = 'bop', title, className = 'pill book-page', label }: { page: number; book?: BookSubject; /** what is there */ title?: string; className?: string; label?: (n: string) => ReactNode }) {
  const { t } = useT()
  const n = pageLabel(page, book)
  const props = { className: `${className} ${book}`, title: title ? `${title} · ${t('bookOpen', { n })}` : t('bookOpen', { n }) }
  const inside = (
    <>
      <Icon name="library" /> {label ? label(n) : t('bookPage', { n })}
    </>
  )
  const href = bookUrl(page, book, useBookUrl())
  if (!href)
    return (
      <button type="button" {...props} onClick={() => openBook(page, book)}>
        {inside}
      </button>
    )
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      {...props}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        openBook(page, book)
      }}
    >
      {inside}
    </a>
  )
}

/** Whose exercises these are: as the licence of Book of Proof asks, and where those of Calculus come from. */
export function BookCredit({ book }: { book: BookSubject }) {
  const { t } = useT()
  if (book === 'calc')
    return (
      <p className="muted small book-credit">
        James Stewart: Calculus: Early Transcendentals, 7th Edition · © Cengage Learning · {t('bookFileFrom')} · {t('bookNote')}
      </p>
    )
  return (
    <p className="muted small book-credit">
      Richard Hammack:{' '}
      <a href={BOOK_SITE} target="_blank" rel="noreferrer">
        Book of Proof
      </a>
      , Edition 3.2 ·{' '}
      <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/" target="_blank" rel="noreferrer">
        CC BY-NC-ND 4.0
      </a>
      {' · '}
      {t('bookNote')}
    </p>
  )
}
