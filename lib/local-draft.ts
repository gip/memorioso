import { type PublicationAccess, type PublicationContent } from '@/types';
import { isPublicationKind, type PublicationKind } from '@/lib/publication-kind';

const LOCAL_DRAFT_KEY = 'memorioso.draft.local.v1';

// Keep the original key for anonymous work that follows the writer through login.
export type LocalDraftScope = { userId: number } & ({ publicationId: string } | { draftId: string });

function storageKey(scope?: LocalDraftScope) {
  if (!scope) return LOCAL_DRAFT_KEY;
  const source = 'draftId' in scope ? `draft:${scope.draftId}` : `revision:${scope.publicationId}`;
  return `${LOCAL_DRAFT_KEY}:${scope.userId}:${source}`;
}

export type LocalDraft = {
  previousPublicationId?: string | null;
  access?: PublicationAccess;
  editVersion?: number;
  publicationType: PublicationKind;
  title: string;
  subtitle: string;
  content: PublicationContent;
  savedAt: string;
};

const isPublicationContent = (value: unknown): value is PublicationContent =>
  typeof value === 'object' && value !== null && typeof (value as PublicationContent).html === 'string';

/**
 * Reads the locally stored draft. Returns null when there is none, when storage
 * is unavailable (SSR, private mode, disabled cookies), or when the stored value
 * is not a draft we recognise.
 */
export const readLocalDraft = (scope?: LocalDraftScope): LocalDraft | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(storageKey(scope));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<LocalDraft>;
    if (!isPublicationContent(parsed.content)) {
      return null;
    }
    return {
      ...(typeof parsed.previousPublicationId === 'string' ? { previousPublicationId: parsed.previousPublicationId } : {}),
      ...(parsed.access === 'public' || parsed.access === 'gated' ? { access: parsed.access } : {}),
      ...(Number.isSafeInteger(parsed.editVersion) ? { editVersion: parsed.editVersion } : {}),
      publicationType: isPublicationKind(parsed.publicationType) ? parsed.publicationType : 'article',
      title: typeof parsed.title === 'string' ? parsed.title : '',
      subtitle: typeof parsed.subtitle === 'string' ? parsed.subtitle : '',
      content: parsed.content,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
};

/** Persists the draft locally. Storage failures must never break the editor. */
export const writeLocalDraft = (
  draft: Omit<LocalDraft, 'savedAt' | 'publicationType'> & { publicationType?: PublicationKind },
  scope?: LocalDraftScope,
  expected?: LocalDraft | null,
): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    if (expected !== undefined && !matchesLocalDraft(scope, expected)) return false;
    const payload: LocalDraft = {
      ...draft,
      publicationType: draft.publicationType || 'article',
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(storageKey(scope), JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
};

// Another tab may have saved a newer copy while a request was in flight.
function matchesLocalDraft(scope: LocalDraftScope | undefined, expected: LocalDraft | null) {
  return JSON.stringify(readLocalDraft(scope)) === JSON.stringify(expected);
}

export const clearLocalDraft = (scope?: LocalDraftScope, expected?: LocalDraft): void => {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (expected && !matchesLocalDraft(scope, expected)) return;
    window.localStorage.removeItem(storageKey(scope));
  } catch {
    // Nothing to do: the draft is already saved server-side by every caller.
  }
};
