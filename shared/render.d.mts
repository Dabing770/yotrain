import type MarkdownIt from 'markdown-it'
export function createRenderer(opts?: {
  errors?: { tex: string; message: string }[] | null
  rewriteUrl?: (u: string | null) => string | null
  html?: boolean
  /** rewrites the TeX of every formula before it is rendered */
  fix?: ((tex: string) => string) | null
}): { render: (src: string) => string; md: MarkdownIt }
export function decimalComma(tex: string): string
