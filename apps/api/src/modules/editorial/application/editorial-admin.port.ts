import type {
  AvailableTransition,
  EditorialContentKind,
  EditorialPublicStatus,
  EditorialRevisionState,
} from '../domain/editorial-state-machine.js';
import type {
  EditorialFieldDiffItem,
  EditorialRevisionPayload,
} from '../domain/editorial-validation.js';
import type { TiptapDocument } from '../domain/tiptap-document.js';

export const EDITORIAL_ADMIN_REPOSITORY_TOKEN = Symbol('EDITORIAL_ADMIN_REPOSITORY_TOKEN');
export const EDITORIAL_EVENT_PROCESSOR_TOKEN = Symbol('EDITORIAL_EVENT_PROCESSOR_TOKEN');
export const WEB_REVALIDATION_PORT_TOKEN = Symbol('WEB_REVALIDATION_PORT_TOKEN');

export interface EditorialRevisionSummary {
  readonly id: string;
  readonly number: number;
  readonly editorialState: EditorialRevisionState;
  readonly title: string;
  readonly summary: string | null;
  readonly authorId: string | null;
  readonly authorName: string | null;
  readonly reviewedById: string | null;
  readonly reviewedByName: string | null;
  readonly reviewedAt: string | null;
  readonly wordCount: number;
  readonly createdAt: string;
}

export interface EditorialRevisionFull extends EditorialRevisionSummary {
  readonly document: TiptapDocument;
  readonly payload: EditorialRevisionPayload;
}

export interface EditorialTransitionRecord {
  readonly id: string;
  readonly contentId: string;
  readonly revisionId: string;
  readonly revisionNumber: number;
  readonly fromState: EditorialRevisionState | null;
  readonly toState: EditorialRevisionState;
  readonly action: string;
  readonly actorUserId: string;
  readonly actorName: string;
  readonly comment: string | null;
  readonly createdAt: string;
}

export interface AdminContentListItem {
  readonly id: string;
  readonly kind: EditorialContentKind;
  readonly slug: string;
  readonly topic: string | null;
  readonly publicStatus: EditorialPublicStatus;
  readonly currentVersion: number;
  readonly publishedAt: string | null;
  readonly archivedAt: string | null;
  readonly archiveReason: string | null;
  readonly updatedAt: string;
  readonly publicRevision: EditorialRevisionSummary | null;
  readonly workingRevision: EditorialRevisionSummary;
}

export interface AdminContentListQuery {
  readonly kind?: EditorialContentKind | null;
  readonly authorId?: string | null;
  readonly status?: EditorialPublicStatus | null;
  readonly workingState?: EditorialRevisionState | null;
  readonly topic?: string | null;
  readonly dateFrom?: Date | null;
  readonly dateTo?: Date | null;
  readonly q?: string | null;
}

export interface AdminContentDetail {
  readonly id: string;
  readonly kind: EditorialContentKind;
  readonly slug: string;
  readonly topic: string | null;
  readonly publicStatus: EditorialPublicStatus;
  readonly currentVersion: number;
  readonly publishedAt: string | null;
  readonly archivedAt: string | null;
  readonly archiveReason: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly publicRevision: EditorialRevisionFull | null;
  readonly workingRevision: EditorialRevisionFull;
  readonly availableTransitions: readonly AvailableTransition[];
  readonly transitions: readonly EditorialTransitionRecord[];
}

export interface AdminContentPreview {
  readonly contentId: string;
  readonly kind: EditorialContentKind;
  readonly slug: string;
  readonly topic: string | null;
  readonly publicStatus: EditorialPublicStatus;
  readonly currentVersion: number;
  readonly previewRevision: EditorialRevisionFull;
  readonly publicRevision: EditorialRevisionFull | null;
  readonly diffsAgainstPublic: readonly EditorialFieldDiffItem[];
}

export interface CreateAdminContentInput {
  readonly kind: EditorialContentKind;
  readonly title: string;
  readonly slug: string;
  readonly topicSlug: string | null;
  readonly summary: string | null;
  readonly document: TiptapDocument;
  readonly wordCount: number;
  readonly readingMinutes: number;
  readonly payload: EditorialRevisionPayload;
  readonly actorId: string;
  readonly actorName: string;
}

export interface SaveContentRevisionInput {
  readonly contentId: string;
  readonly baseVersion: number;
  readonly title: string;
  readonly slug: string;
  readonly topicSlug: string | null;
  readonly summary: string | null;
  readonly document: TiptapDocument;
  readonly wordCount: number;
  readonly readingMinutes: number;
  readonly payload: EditorialRevisionPayload;
  readonly actorId: string;
  readonly actorName: string;
  readonly comment?: string | null;
}

export interface SubmitRevisionInput {
  readonly contentId: string;
  readonly revisionId: string;
  readonly actorId: string;
  readonly actorName: string;
  readonly comment?: string | null;
}

export interface ReturnToDraftInput {
  readonly contentId: string;
  readonly revisionId: string;
  readonly actorId: string;
  readonly actorName: string;
  readonly comment?: string | null;
}

export interface PublishRevisionInput {
  readonly contentId: string;
  readonly revisionId: string;
  readonly version: number;
  readonly actorId: string;
  readonly actorName: string;
  readonly comment?: string | null;
}

export interface PublishRevisionOutput {
  readonly detail: AdminContentDetail;
  readonly eventId: string;
}

export interface ArchiveContentInput {
  readonly contentId: string;
  readonly reason: string;
  readonly version?: number | null;
  readonly actorId: string;
  readonly actorName: string;
}

export interface ArchiveContentOutput {
  readonly detail: AdminContentDetail;
  readonly eventId: string;
}

export interface RestoreDraftInput {
  readonly contentId: string;
  readonly actorId: string;
  readonly actorName: string;
  readonly comment?: string | null;
}

export interface EditorialEventRecord {
  readonly id: string;
  readonly eventType: 'ContentPublished' | 'ContentArchived';
  readonly contentId: string;
  readonly revisionId: string | null;
  readonly revisionNumber: number;
  readonly status: 'PENDING' | 'PROCESSING' | 'PROCESSED' | 'FAILED';
  readonly attempts: number;
  readonly lastError: string | null;
  readonly createdAt: string;
  readonly processedAt: string | null;
  readonly deliveries: ReadonlyArray<{
    readonly target: string;
    readonly status: 'PENDING' | 'SUCCEEDED' | 'FAILED';
    readonly attempts: number;
    readonly executedCount: number;
    readonly lastError: string | null;
    readonly completedAt: string | null;
  }>;
}

export interface EditorialPendenciesReport {
  readonly generatedAt: string;
  readonly counts: {
    readonly draftsInProgress: number;
    readonly awaitingReview: number;
    readonly publishedWithNewDraft: number;
    readonly archivedCount: number;
    readonly pendingEvents: number;
    readonly failedEvents: number;
  };
  readonly awaitingReviewItems: readonly AdminContentListItem[];
  readonly pendingOrFailedEvents: readonly EditorialEventRecord[];
}

export interface EditorialReferencesCatalog {
  readonly topics: ReadonlyArray<{ readonly slug: string; readonly name: string }>;
  readonly authors: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  readonly concepts: ReadonlyArray<{
    readonly id: string;
    readonly slug: string;
    readonly title: string;
    readonly status: EditorialPublicStatus;
  }>;
  readonly guides: ReadonlyArray<{
    readonly id: string;
    readonly slug: string;
    readonly title: string;
    readonly status: EditorialPublicStatus;
  }>;
  readonly exercises: ReadonlyArray<{
    readonly id: string;
    readonly slug: string;
    readonly title: string;
    readonly status: EditorialPublicStatus;
  }>;
}

export interface ProcessEventsResult {
  readonly scanned: number;
  readonly processedEvents: number;
  readonly failedEvents: number;
  readonly targetExecutions: number;
  readonly skippedAlreadyDelivered: number;
  readonly events: readonly EditorialEventRecord[];
}

export interface EditorialAdminRepository {
  listContents(query: AdminContentListQuery): Promise<AdminContentListItem[]>;
  getContentDetail(contentId: string): Promise<AdminContentDetail | null>;
  getRevisionForPreview(
    contentId: string,
    revisionId?: string | null,
  ): Promise<AdminContentPreview | null>;
  createContent(input: CreateAdminContentInput): Promise<AdminContentDetail>;
  saveNewRevision(input: SaveContentRevisionInput): Promise<AdminContentDetail>;
  submitRevision(input: SubmitRevisionInput): Promise<AdminContentDetail>;
  returnRevisionToDraft(input: ReturnToDraftInput): Promise<AdminContentDetail>;
  publishRevision(input: PublishRevisionInput): Promise<PublishRevisionOutput>;
  archiveContent(input: ArchiveContentInput): Promise<ArchiveContentOutput>;
  restoreArchivedToDraft(input: RestoreDraftInput): Promise<AdminContentDetail>;
  listPendencies(): Promise<EditorialPendenciesReport>;
  listReferences(): Promise<EditorialReferencesCatalog>;
}

export interface EditorialEventProcessor {
  processPendingEvents(options?: {
    eventId?: string;
    includeFailed?: boolean;
    limit?: number;
  }): Promise<ProcessEventsResult>;
  enqueueAfterCommit(eventId: string, contentId: string, revisionId: string | null): Promise<void>;
}

export interface WebRevalidationPort {
  revalidateContent(input: {
    readonly eventId: string;
    readonly eventType: 'ContentPublished' | 'ContentArchived';
    readonly contentId: string;
    readonly kind: EditorialContentKind;
    readonly slug: string;
  }): Promise<void>;
}
