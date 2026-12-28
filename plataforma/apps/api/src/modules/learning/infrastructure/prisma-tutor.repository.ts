import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ContentKind, ContentStatus } from '@prisma/client';
import { PrismaReadService, PrismaService } from '../../../database/prisma.service.js';
import type {
  LessonForIndexing,
  StoredChunkRecord,
  TutorRepository,
} from '../application/tutor.port.js';
import {
  chunkLessonMarkdown,
  type LessonChunkCandidate,
  type TutorContextExercise,
  type TutorPublishedContext,
} from '../domain/tutor.entity.js';

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

@Injectable()
export class PrismaTutorRepository implements TutorRepository {
  private readonly readPrisma: PrismaService;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PrismaReadService) readPrisma?: PrismaReadService,
  ) {
    this.readPrisma = readPrisma ?? prisma;
  }

  async findPublishedContext(input: {
    lessonId?: string;
    exerciseId?: string;
  }): Promise<TutorPublishedContext | null> {
    let matchedExercise: TutorContextExercise | null = null;
    let targetGuideContentId: string | null = null;
    let targetLessonId: string | null = null;

    // 1. Se exerciseId foi informado, busca exercício publicado (SEM selecionar answerKey!)
    if (input.exerciseId) {
      const exerciseKeyMap: Record<string, string> = {
        E1: 'estudos:1',
        E2: 'estudos:2',
        T1: 'trabalho:1',
        T2: 'trabalho:2',
        D1: 'desenvolvimento:1',
        D2: 'desenvolvimento:2',
      };
      const normalizedEx = exerciseKeyMap[input.exerciseId.toUpperCase()] ?? input.exerciseId;

      const exercises = await this.readPrisma.content.findMany({
        where: {
          kind: ContentKind.EXERCISE,
          status: ContentStatus.PUBLISHED,
          publishedRevisionId: { not: null },
        },
        select: {
          id: true,
          slug: true,
          publishedRevision: {
            select: {
              title: true,
              data: true,
              exerciseDetail: {
                select: {
                  promptMarkdown: true,
                  sourceExcerpt: true,
                  hintText: true,
                  guideLinks: {
                    select: {
                      guideRevision: {
                        select: {
                          revision: {
                            select: {
                              contentId: true,
                              content: { select: { status: true } },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      const foundEx = exercises.find((ex) => {
        const data = asRecord(ex.publishedRevision?.data);
        const exKey = typeof data.exerciseKey === 'string' ? data.exerciseKey : '';
        return ex.id === input.exerciseId || ex.slug === input.exerciseId || exKey === normalizedEx;
      });

      if (foundEx?.publishedRevision?.exerciseDetail) {
        const rev = foundEx.publishedRevision;
        const det = rev.exerciseDetail!;
        const data = asRecord(rev.data);
        matchedExercise = {
          id: foundEx.id,
          slug: foundEx.slug,
          key: typeof data.exerciseKey === 'string' ? data.exerciseKey : null,
          title: rev.title,
          promptMarkdown: det.promptMarkdown,
          sourceExcerpt: det.sourceExcerpt,
          hintText: det.hintText,
        };

        const publishedGuideLink = det.guideLinks.find(
          (l) => l.guideRevision.revision.content.status === ContentStatus.PUBLISHED,
        );
        if (publishedGuideLink) {
          targetGuideContentId = publishedGuideLink.guideRevision.revision.contentId;
        }
      }
    }

    // 2. Carrega guias publicados com suas aulas ordenadas
    const guides = await this.readPrisma.content.findMany({
      where: {
        kind: ContentKind.GUIDE,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
        ...(targetGuideContentId ? { id: targetGuideContentId } : {}),
      },
      select: {
        id: true,
        slug: true,
        publishedRevisionId: true,
        publishedRevision: {
          select: {
            id: true,
            guideDetail: {
              select: {
                lessons: {
                  orderBy: { position: 'asc' },
                  select: {
                    id: true,
                    position: true,
                    title: true,
                    bodyMarkdown: true,
                    destinationContentId: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    for (const guide of guides) {
      const lessons = guide.publishedRevision?.guideDetail?.lessons ?? [];
      if (lessons.length === 0) {
        continue;
      }

      const matchedLesson =
        lessons.find(
          (l) =>
            (input.lessonId &&
              (l.id === input.lessonId ||
                `${guide.slug}-${l.position}` === input.lessonId ||
                guide.slug === input.lessonId)) ||
            (matchedExercise && l.destinationContentId === matchedExercise.id),
        ) ?? (targetGuideContentId === guide.id ? lessons[0] : undefined);

      if (!matchedLesson) {
        continue;
      }

      targetLessonId = matchedLesson.id;
      const revisionId = guide.publishedRevision!.id;
      const lessonUrl = `/academy/${guide.slug}/aulas/${matchedLesson.position}`;

      // Constrói chunks apenas da aula pública atual (ou recupera do banco se já indexados)
      const chunks = chunkLessonMarkdown({
        contentId: guide.id,
        revisionId,
        lessonId: targetLessonId,
        baseUrl: lessonUrl,
        title: matchedLesson.title,
        bodyMarkdown: matchedLesson.bodyMarkdown,
      });

      // Inclui também o trecho da fonte do exercício como chunk adicional da aula quando presente
      const enrichedChunks = matchedExercise?.sourceExcerpt
        ? [
            ...chunks,
            ...chunkLessonMarkdown({
              contentId: guide.id,
              revisionId,
              lessonId: targetLessonId,
              baseUrl: lessonUrl,
              title: matchedExercise.title,
              bodyMarkdown: matchedExercise.sourceExcerpt,
            }).map((c, idx) => ({
              ...c,
              chunkId: `chk_ex_${matchedExercise!.id}_${idx}`,
              position: chunks.length + idx,
            })),
          ]
        : chunks;

      return {
        guideContentId: guide.id,
        guideSlug: guide.slug,
        revisionId,
        lessonId: matchedLesson.id,
        lessonPosition: matchedLesson.position,
        lessonTitle: matchedLesson.title,
        lessonBodyMarkdown: matchedLesson.bodyMarkdown,
        lessonUrl,
        exercise: matchedExercise,
        chunks: enrichedChunks,
      };
    }

    return null;
  }

  async isRevisionStillPublished(guideContentId: string, revisionId: string): Promise<boolean> {
    const content = await this.readPrisma.content.findUnique({
      where: { id: guideContentId },
      select: { status: true, publishedRevisionId: true },
    });
    return (
      Boolean(content) &&
      content!.status === ContentStatus.PUBLISHED &&
      content!.publishedRevisionId === revisionId
    );
  }

  async listPublishedLessonsForGuideRevision(
    guideContentId: string,
    revisionId: string,
  ): Promise<LessonForIndexing[]> {
    const content = await this.readPrisma.content.findUnique({
      where: { id: guideContentId },
      select: {
        id: true,
        slug: true,
        status: true,
        publishedRevisionId: true,
        publishedRevision: {
          select: {
            guideDetail: {
              select: {
                lessons: {
                  orderBy: { position: 'asc' },
                  select: {
                    id: true,
                    position: true,
                    title: true,
                    bodyMarkdown: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !content ||
      content.status !== ContentStatus.PUBLISHED ||
      content.publishedRevisionId !== revisionId
    ) {
      return [];
    }

    const lessons = content.publishedRevision?.guideDetail?.lessons ?? [];
    return lessons.map((l) => ({
      guideContentId: content.id,
      guideSlug: content.slug,
      revisionId,
      lessonId: l.id,
      position: l.position,
      title: l.title,
      bodyMarkdown: l.bodyMarkdown,
    }));
  }

  async listStoredChunks(revisionId: string, embeddingModel: string): Promise<StoredChunkRecord[]> {
    return this.readPrisma.contentEmbedding.findMany({
      where: {
        contentRevisionId: revisionId,
        embeddingModel,
      },
      orderBy: { chunkIndex: 'asc' },
      select: {
        id: true,
        chunkIndex: true,
        checksum: true,
        embeddingModel: true,
        isActive: true,
      },
    });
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
    return this.prisma.$transaction(async (tx) => {
      // Se a revisão mudou durante o job, descarta o resultado antigo
      const current = await tx.content.findUnique({
        where: { id: input.contentId },
        select: { status: true, publishedRevisionId: true },
      });
      if (
        !current ||
        current.status !== ContentStatus.PUBLISHED ||
        current.publishedRevisionId !== input.revisionId
      ) {
        return { indexedCount: 0, skippedCount: 0, activated: false, discardedStale: true };
      }

      const existing = await tx.contentEmbedding.findMany({
        where: {
          contentRevisionId: input.revisionId,
          embeddingModel: input.embeddingModel,
        },
        select: { id: true, chunkIndex: true, checksum: true },
      });
      const existingByIndex = new Map(existing.map((c) => [c.chunkIndex, c]));

      let indexedCount = 0;
      let skippedCount = 0;

      for (let i = 0; i < input.chunks.length; i += 1) {
        const chunk = input.chunks[i]!;
        const prev = existingByIndex.get(chunk.position);
        if (prev && prev.checksum === chunk.checksum) {
          skippedCount += 1;
          continue;
        }

        const rowId = prev?.id ?? `emb_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
        await tx.contentEmbedding.upsert({
          where: {
            contentRevisionId_chunkIndex_embeddingModel: {
              contentRevisionId: input.revisionId,
              chunkIndex: chunk.position,
              embeddingModel: input.embeddingModel,
            },
          },
          create: {
            id: rowId,
            contentId: input.contentId,
            contentRevisionId: input.revisionId,
            lessonId: chunk.lessonId,
            chunkIndex: chunk.position,
            anchor: chunk.anchor,
            url: chunk.url,
            chunkText: chunk.text,
            checksum: chunk.checksum,
            embeddingModel: input.embeddingModel,
            dimensions: input.dimensions,
            isActive: false,
          },
          update: {
            contentId: input.contentId,
            lessonId: chunk.lessonId,
            anchor: chunk.anchor,
            url: chunk.url,
            chunkText: chunk.text,
            checksum: chunk.checksum,
            dimensions: input.dimensions,
          },
        });

        const vec = input.vectors?.[i];
        if (vec && vec.length > 0) {
          const vectorLiteral = `[${vec.join(',')}]`;
          await tx.$executeRawUnsafe(
            'UPDATE "content_embeddings" SET "embedding" = $1::vector WHERE "id" = $2',
            vectorLiteral,
            rowId,
          );
        }

        indexedCount += 1;
      }

      // Valida cobertura completa antes de ativar o novo índice e desativar modelos anteriores
      const countForModel = await tx.contentEmbedding.count({
        where: {
          contentRevisionId: input.revisionId,
          embeddingModel: input.embeddingModel,
        },
      });

      const hasFullCoverage = countForModel >= input.chunks.length && input.chunks.length > 0;
      if (hasFullCoverage) {
        await tx.contentEmbedding.updateMany({
          where: {
            contentRevisionId: input.revisionId,
            embeddingModel: { not: input.embeddingModel },
          },
          data: { isActive: false },
        });
        await tx.contentEmbedding.updateMany({
          where: {
            contentRevisionId: input.revisionId,
            embeddingModel: input.embeddingModel,
          },
          data: { isActive: true },
        });
      }

      return {
        indexedCount,
        skippedCount,
        activated: hasFullCoverage,
        discardedStale: false,
      };
    });
  }
}
