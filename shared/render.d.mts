import type MarkdownIt from 'markdown-it'
export function createRenderer(opts?: {
  errors?: { tex: string; message: string }[] | null
  rewriteUrl?: (u: string | null) => string | null
  html?: boolean
}): { render: (src: string) => string; md: MarkdownIt }
