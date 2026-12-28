import { chunkLessonMarkdown, type LessonChunkCandidate } from '../domain/tutor.entity.js';
import type { TutorAiClient, TutorRepository } from './tutor.port.js';

export interface IndexLessonChunksResult {
  readonly guideContentId: string;
  readonly revisionId: string;
  readonly embeddingModel: string;
  readonly totalChunks: number;
  readonly indexedCount: number;
  readonly skippedCount: number;
  readonly activated: boolean;
  readonly discardedStale: boolean;
}

export class IndexLessonChunks {
  constructor(
    private readonly repository: TutorRepository,
    private readonly aiClient: TutorAiClient,
    private readonly config: {
      embeddingModel: string;
      providerEnabled: boolean;
    },
  ) {}

  async execute(input: {
    guideContentId: string;
    revisionId: string;
    embeddingModel?: string;
  }): Promise<IndexLessonChunksResult> {
    const model = input.embeddingModel?.trim() || this.config.embeddingModel;
    const stillPublished = await this.repository.isRevisionStillPublished(
      input.guideContentId,
      input.revisionId,
    );
    if (!stillPublished) {
      return {
        guideContentId: input.guideContentId,
        revisionId: input.revisionId,
        embeddingModel: model,
        totalChunks: 0,
        indexedCount: 0,
        skippedCount: 0,
        activated: false,
        discardedStale: true,
      };
    }

    const lessons = await this.repository.listPublishedLessonsForGuideRevision(
      input.guideContentId,
      input.revisionId,
    );

    const allChunks: LessonChunkCandidate[] = [];
    for (const lesson of lessons) {
      const baseUrl = `/academy/${lesson.guideSlug}/aulas/${lesson.position}`;
      const chunks = chunkLessonMarkdown({
        contentId: lesson.guideContentId,
        revisionId: lesson.revisionId,
        lessonId: lesson.lessonId,
        baseUrl,
        title: lesson.title,
        bodyMarkdown: lesson.bodyMarkdown,
      });
      allChunks.push(...chunks);
    }

    const existing = await this.repository.listStoredChunks(input.revisionId, model);
    const existingByIndex = new Map(existing.map((c) => [c.chunkIndex, c]));
    const changedChunks: LessonChunkCandidate[] = [];

    // Reindexa apenas trechos cujo checksum mudou para o mesmo modelo/revisão
    allChunks.forEach((chunk, globalIndex) => {
      const normalizedChunk: LessonChunkCandidate = {
        ...chunk,
        position: globalIndex,
      };
      const prev = existingByIndex.get(globalIndex);
      if (!prev || prev.checksum !== normalizedChunk.checksum) {
        changedChunks.push(normalizedChunk);
      }
    });

    if (changedChunks.length === 0 && existing.length === allChunks.length) {
      return {
        guideContentId: input.guideContentId,
        revisionId: input.revisionId,
        embeddingModel: model,
        totalChunks: allChunks.length,
        indexedCount: 0,
        skippedCount: allChunks.length,
        activated: true,
        discardedStale: false,
      };
    }

    let vectors: number[][] | null = null;
    let dimensions = 1;

    if (this.config.providerEnabled && changedChunks.length > 0) {
      const emb = await this.aiClient
        .requestEmbeddings({
          texts: changedChunks.map((c) => c.text),
          model,
        })
        .catch(() => null);
      if (emb && emb.vectors.length === changedChunks.length) {
        vectors = emb.vectors;
        dimensions = emb.dimensions;
      }
    }

    const normalizedAll = allChunks.map((c, idx) => ({ ...c, position: idx }));
    const persisted = await this.repository.upsertChunksAndActivateModel({
      contentId: input.guideContentId,
      revisionId: input.revisionId,
      embeddingModel: model,
      dimensions,
      chunks: normalizedAll,
      vectors,
    });

    return {
      guideContentId: input.guideContentId,
      revisionId: input.revisionId,
      embeddingModel: model,
      totalChunks: normalizedAll.length,
      indexedCount: persisted.indexedCount,
      skippedCount: persisted.skippedCount,
      activated: persisted.activated,
      discardedStale: persisted.discardedStale,
    };
  }
}
