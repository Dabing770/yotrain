import type { ReactNode } from 'react'
import { useT } from '../i18n'
import { BOOK_SITE, bookUrl, openBook } from '../lib/book'
import Icon from './Icon'

/** A page number of Book of Proof: opens the book there. With Ctrl or the middle button it opens in a tab of its own. */
export function BookPage({ page, title, className = 'pill book-page', children }: { page: number; /** what is there */ title?: string; className?: string; children?: ReactNode }) {
  const { t } = useT()
  return (
    <a
      href={bookUrl(page)}
      target="_blank"
      rel="noreferrer"
      className={className}
      title={title ? `${title} · ${t('bookOpen', { n: page })}` : t('bookOpen', { n: page })}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        openBook(page)
      }}
    >
      <Icon name="library" /> {children ?? t('bookPage', { n: page })}
    </a>
  )
}

/** Whose exercises these are, as the licence asks. */
export function BookCredit() {
  const { t } = useT()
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
