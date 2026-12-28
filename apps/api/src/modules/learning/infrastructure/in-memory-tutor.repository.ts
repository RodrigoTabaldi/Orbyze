import {
  chunkLessonMarkdown,
  type LessonChunkCandidate,
  type TutorPublishedContext,
} from '../domain/tutor.entity.js';
import type {
  AiTutorHintRequest,
  AiTutorHintResponse,
  LessonForIndexing,
  StoredChunkRecord,
  TutorAiClient,
  TutorRepository,
} from '../application/tutor.port.js';

export const TUTOR_REPOSITORY_TOKEN = Symbol('TUTOR_REPOSITORY_TOKEN');
export const TUTOR_AI_CLIENT_TOKEN = Symbol('TUTOR_AI_CLIENT_TOKEN');

export class NoopTutorAiClient implements TutorAiClient {
  async requestGroundedHint(): Promise<AiTutorHintResponse> {
    return {
      status: 'fallback',
      reason: 'provider_disabled',
      hint: null,
      citations: [],
      estimatedCostCents: 0,
    };
  }

  async requestEmbeddings(): Promise<null> {
    return null;
  }
}

export class InMemoryTutorRepository implements TutorRepository {
  private readonly contexts: TutorPublishedContext[];
  private readonly publishedRevisions = new Set<string>();
  private readonly storedChunks = new Map<string, StoredChunkRecord[]>();
  private readonly lessonsByRevision = new Map<string, LessonForIndexing[]>();

  constructor(initialContexts: TutorPublishedContext[] = []) {
    this.contexts = initialContexts.map((ctx) => {
      const chunks =
        ctx.chunks.length > 0
          ? ctx.chunks
          : chunkLessonMarkdown({
              contentId: ctx.guideContentId,
              revisionId: ctx.revisionId,
              lessonId: ctx.lessonId,
              baseUrl: ctx.lessonUrl,
              title: ctx.lessonTitle,
              bodyMarkdown: ctx.lessonBodyMarkdown,
            });
      this.publishedRevisions.add(`${ctx.guideContentId}:${ctx.revisionId}`);
      const list = this.lessonsByRevision.get(ctx.revisionId) ?? [];
      list.push({
        guideContentId: ctx.guideContentId,
        guideSlug: ctx.guideSlug,
        revisionId: ctx.revisionId,
        lessonId: ctx.lessonId,
        position: ctx.lessonPosition,
        title: ctx.lessonTitle,
        bodyMarkdown: ctx.lessonBodyMarkdown,
      });
      this.lessonsByRevision.set(ctx.revisionId, list);
      return { ...ctx, chunks };
    });
  }

  archiveRevision(guideContentId: string, revisionId: string): void {
    this.publishedRevisions.delete(`${guideContentId}:${revisionId}`);
  }

  async findPublishedContext(input: {
    lessonId?: string;
    exerciseId?: string;
  }): Promise<TutorPublishedContext | null> {
    const found = this.contexts.find((ctx) => {
      if (!this.publishedRevisions.has(`${ctx.guideContentId}:${ctx.revisionId}`)) {
        return false;
      }
      const matchExercise =
        input.exerciseId &&
        ctx.exercise &&
        (ctx.exercise.id === input.exerciseId ||
          ctx.exercise.slug === input.exerciseId ||
          ctx.exercise.key === input.exerciseId);
      const matchLesson =
        input.lessonId &&
        (ctx.lessonId === input.lessonId ||
          `${ctx.guideSlug}-${ctx.lessonPosition}` === input.lessonId ||
          ctx.guideSlug === input.lessonId);
      if (input.exerciseId && input.lessonId) {
        return Boolean(matchExercise || matchLesson);
      }
      return Boolean(matchExercise || matchLesson);
    });
    return found ?? null;
  }

  async isRevisionStillPublished(guideContentId: string, revisionId: string): Promise<boolean> {
    return this.publishedRevisions.has(`${guideContentId}:${revisionId}`);
  }

  async listPublishedLessonsForGuideRevision(
    _guideContentId: string,
    revisionId: string,
  ): Promise<LessonForIndexing[]> {
    return this.lessonsByRevision.get(revisionId) ?? [];
  }

  async listStoredChunks(revisionId: string, embeddingModel: string): Promise<StoredChunkRecord[]> {
    return this.storedChunks.get(`${revisionId}:${embeddingModel}`) ?? [];
  }

  async upsertChunksAndActivateModel(input: {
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
  }> {
    if (!this.publishedRevisions.has(`${input.contentId}:${input.revisionId}`)) {
      return { indexedCount: 0, skippedCount: 0, activated: false, discardedStale: true };
    }

    const key = `${input.revisionId}:${input.embeddingModel}`;
    const prev = new Map((this.storedChunks.get(key) ?? []).map((c) => [c.chunkIndex, c]));
    let indexedCount = 0;
    let skippedCount = 0;

    const nextRecords: StoredChunkRecord[] = input.chunks.map((chunk) => {
      const existing = prev.get(chunk.position);
      if (existing && existing.checksum === chunk.checksum) {
        skippedCount += 1;
        return { ...existing, isActive: true };
      }
      indexedCount += 1;
      return {
        id: chunk.chunkId,
        chunkIndex: chunk.position,
        checksum: chunk.checksum,
        embeddingModel: input.embeddingModel,
        isActive: true,
      };
    });

    this.storedChunks.set(key, nextRecords);
    return {
      indexedCount,
      skippedCount,
      activated: nextRecords.length === input.chunks.length,
      discardedStale: false,
    };
  }
}

export class StubTutorAiClient implements TutorAiClient {
  constructor(
    private readonly handler: (input: AiTutorHintRequest) => Promise<AiTutorHintResponse>,
  ) {}

  requestGroundedHint(input: AiTutorHintRequest): Promise<AiTutorHintResponse> {
    return this.handler(input);
  }

  async requestEmbeddings(): Promise<null> {
    return null;
  }
}
