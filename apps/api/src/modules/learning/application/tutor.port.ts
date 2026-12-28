import type { LessonChunkCandidate, TutorPublishedContext } from '../domain/tutor.entity.js';

export interface StoredChunkRecord {
  readonly id: string;
  readonly chunkIndex: number;
  readonly checksum: string | null;
  readonly embeddingModel: string;
  readonly isActive: boolean;
}

export interface LessonForIndexing {
  readonly guideContentId: string;
  readonly guideSlug: string;
  readonly revisionId: string;
  readonly lessonId: string;
  readonly position: number;
  readonly title: string;
  readonly bodyMarkdown: string;
}

export interface TutorRepository {
  findPublishedContext(input: {
    lessonId?: string;
    exerciseId?: string;
  }): Promise<TutorPublishedContext | null>;

  isRevisionStillPublished(guideContentId: string, revisionId: string): Promise<boolean>;

  listPublishedLessonsForGuideRevision(
    guideContentId: string,
    revisionId: string,
  ): Promise<LessonForIndexing[]>;

  listStoredChunks(revisionId: string, embeddingModel: string): Promise<StoredChunkRecord[]>;

  upsertChunksAndActivateModel(input: {
    contentId: string;
    revisionId: string;
    embeddingModel: string;
    dimensions: number;
    chunks: readonly LessonChunkCandidate[];
    vectors: ReadonlyArray<readonly number[]> | null;
  }): Promise<{
    indexedCount: number;
    skippedCount: number;
    activated: boolean;
    discardedStale: boolean;
  }>;
}

export interface AiTutorHintRequest {
  readonly question: string;
  readonly exercisePrompt: string;
  readonly level: 1 | 2;
  readonly chunks: readonly LessonChunkCandidate[];
  readonly timeoutMs: number;
}

export interface AiTutorHintResponse {
  readonly status: 'grounded' | 'fallback';
  readonly reason: string | null;
  readonly hint: string | null;
  readonly citations: ReadonlyArray<{ readonly chunkId: string; readonly quotedText: string }>;
  readonly estimatedCostCents: number;
}

export interface TutorAiClient {
  requestGroundedHint(input: AiTutorHintRequest): Promise<AiTutorHintResponse>;
  requestEmbeddings(input: {
    texts: readonly string[];
    model: string;
    dimensions?: number;
  }): Promise<{ model: string; dimensions: number; vectors: number[][] } | null>;
}
