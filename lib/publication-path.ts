import type { PublicationKind } from '@/types'

export function publicationPath(kind: PublicationKind, publicationId: string | number): string {
  return `/${kind}/${publicationId}`
}

export function publicationContentPath(publicationId: string | number): string {
  return `/api/publications/${publicationId}/content`
}
