'use client'

import { useState } from 'react'
import { PublicationList } from '@/components/PublicationList'
import { ButtonTabs } from '@/components/Tabs'
import type { PublicationKind } from '@/lib/publication-kind'
import type { AuthorPublicationCounts } from '@/lib/db/objects'

export const AuthorPublications = ({ authorId, counts }: {
  authorId: string
  counts: AuthorPublicationCounts
}) => {
  const [activeTab, setActiveTab] = useState<PublicationKind>(
    counts.article > 0 || counts.short === 0 ? 'article' : 'short'
  )

  return (
    <div>
      <ButtonTabs
        id="author-publications"
        label="Publication type"
        tabs={[
          { value: 'article', label: 'Articles', count: counts.article },
          { value: 'short', label: 'Shorts', count: counts.short },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />
      <div role="tabpanel" id="author-publications-panel" aria-labelledby={`author-publications-tab-${activeTab}`}>
        <PublicationList
          key={activeTab}
          endpoint={`/api/author/${authorId}/publications?type=${activeTab}`}
          pageSize={10}
          showAuthor={false}
          empty={`No ${activeTab === 'article' ? 'articles' : 'shorts'} yet.`}
        />
      </div>
    </div>
  )
}
