import { TextListCard } from '@/components/TextListCard'
import { TextListSkeleton } from '@/components/TextListCard/Skeleton'
import { extractReadableText } from '@libro/core'

export type FeedItemD = {
    id: string;
    title: string;
    subtitle?: string;
    content: { html: string };
    created_at?: string;
    updated_at?: string;
    author_name?: string;
    publicationType?: 'short' | 'article';
}

export const FeedItem = ({ item }: { item: FeedItemD | null }) => {
  if (!item) {
    return <TextListSkeleton rows={1} label="Loading draft" />
  }

  return (
    <TextListCard
      href={`/d/${item.id}`}
      title={item.publicationType === 'short' ? '' : item.title || 'Untitled article'}
      excerpt={item.publicationType === 'short' ? extractReadableText(item.content.html) : undefined}
      subtitle={item.subtitle}
      signed={false}
    />
  );
}
