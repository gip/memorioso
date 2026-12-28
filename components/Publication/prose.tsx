import { ARTICLE_PROSE_CLASS, SHORT_PROSE_CLASS } from './prose-class'
import { sanitizeShortPublicationHtml } from '@/lib/libro/embed'


export const ArticleProse = ({ html }: { html: string }) => (
  <div className={ARTICLE_PROSE_CLASS} dangerouslySetInnerHTML={{ __html: html }} />
)

export const ShortProse = ({ html }: { html: string }) => (
  <div className={SHORT_PROSE_CLASS} dangerouslySetInnerHTML={{ __html: sanitizeShortPublicationHtml(html) }} />
)
