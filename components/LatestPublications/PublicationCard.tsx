// One publication in a list. Deliberately free of client-only APIs so the same
// row renders in the server-prerendered first page and in later client pages.

import { TextListCard } from '@/components/TextListCard'
import { RelativeTime } from '@/components/RelativeTime'
import { VerifiedChip } from '@/components/VerifiedChip'
import { publicationPath } from '@/lib/publication-kind'
import { type PublicationInfo } from '@/types'

export const PublicationCard = ({ publication, showAuthor = true }: {
  publication: PublicationInfo
  showAuthor?: boolean
}) => (
  <TextListCard
    href={publicationPath(publication.publication_type, publication.id)}
    title={publication.publication_title}
    excerpt={publication.publication_excerpt}
    subtitle={publication.publication_subtitle}
    meta={
      <>
        <VerifiedChip label={publication.authorship_label} />
        {showAuthor && <span>{publication.author_name_libro}</span>}
        <RelativeTime date={publication.publication_date} />
      </>
    }
  />
)
