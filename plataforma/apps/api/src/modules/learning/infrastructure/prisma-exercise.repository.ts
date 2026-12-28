import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ContentKind, ContentStatus, Prisma, ProgressStatus } from '@prisma/client';
import { ApiDomainError } from '../../../common/api-error.js';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  ExerciseRepository,
  SubmitAttemptCommandInput,
} from '../application/exercise-repository.port.js';
import {
  computeGuideProgressPercent,
  type AttemptResult,
  type ExerciseGuideContext,
  type ExerciseNextAction,
  type ExerciseOption,
  type ExerciseStartReceipt,
  type PublicExerciseDetail,
  type PublicExerciseSummary,
  type ResolvedLearningActor,
} from '../domain/exercise.entity.js';

function parseOptionsJson(raw: Prisma.JsonValue): ExerciseOption[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const options: ExerciseOption[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      typeof (item as { id?: unknown }).id === 'string' &&
      typeof (item as { label?: unknown }).label === 'string'
    ) {
      options.push({
        id: (item as { id: string }).id,
        label: (item as { label: string }).label,
      });
    }
  }
  return options;
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

@Injectable()
export class PrismaExerciseRepository implements ExerciseRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  private async resolveGuideContextForExercise(
    tx: Prisma.TransactionClient,
    exerciseContentId: string,
  ): Promise<{
    guideContext: ExerciseGuideContext | null;
    guideRevisionId: string | null;
    nextExerciseSlug: string | null;
    orderedExerciseIds: string[];
  }> {
    const guideLink = await tx.guideExercise.findFirst({
      where: {
        exerciseContentId,
        guideRevision: {
          revision: {
            publishedByContent: {
              is: {
                kind: ContentKind.GUIDE,
                status: ContentStatus.PUBLISHED,
              },
            },
          },
        },
      },
      orderBy: [{ position: 'asc' }],
      select: {
        position: true,
        guideRevisionId: true,
        guideRevision: {
          select: {
            revision: {
              select: {
                title: true,
                content: {
                  select: {
                    id: true,
                    slug: true,
                  },
                },
              },
            },
            exercises: {
              orderBy: [{ position: 'asc' }],
              select: {
                position: true,
                exerciseContentId: true,
                exerciseContent: {
                  select: {
                    slug: true,
                    status: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!guideLink) {
      return {
        guideContext: null,
        guideRevisionId: null,
        nextExerciseSlug: null,
        orderedExerciseIds: [exerciseContentId],
      };
    }

    const publishedExercises = guideLink.guideRevision.exercises.filter(
      (item) => item.exerciseContent.status === ContentStatus.PUBLISHED,
    );
    const currentIndex = publishedExercises.findIndex(
      (item) => item.exerciseContentId === exerciseContentId,
    );
    const nextItem =
      currentIndex >= 0 && currentIndex + 1 < publishedExercises.length
        ? publishedExercises[currentIndex + 1]
        : null;

    return {
      guideContext: {
        guideId: guideLink.guideRevision.revision.content.id,
        guideSlug: guideLink.guideRevision.revision.content.slug,
        guideTitle: guideLink.guideRevision.revision.title,
        position: guideLink.position,
        totalExercises: publishedExercises.length,
      },
      guideRevisionId: guideLink.guideRevisionId,
      nextExerciseSlug: nextItem ? nextItem.exerciseContent.slug : null,
      orderedExerciseIds: publishedExercises.map((item) => item.exerciseContentId),
    };
  }

  private buildNextAction(params: {
    guideContext: ExerciseGuideContext | null;
    nextExerciseSlug: string | null;
    progress: number;
  }): ExerciseNextAction {
    if (params.nextExerciseSlug) {
      return {
        label: 'Próximo exercício',
        href: `/labs/${params.nextExerciseSlug}`,
        kind: 'next_exercise',
      };
    }
    if (params.guideContext && params.progress >= 100) {
      return {
        label: `Ver trilha ${params.guideContext.guideTitle}`,
        href: `/labs?guia=${encodeURIComponent(params.guideContext.guideSlug)}`,
        kind: 'back_to_labs',
      };
    }
    return {
      label: 'Voltar para o Labs',
      href: '/labs',
      kind: 'back_to_labs',
    };
  }

  async listPublishedExercises(actorId: string | null): Promise<readonly PublicExerciseSummary[]> {
    const rows = await this.prisma.content.findMany({
      where: {
        kind: ContentKind.EXERCISE,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
      },
      orderBy: [{ publishedAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        slug: true,
        publishedRevisionId: true,
        topic: { select: { slug: true } },
        publishedRevision: {
          select: {
            id: true,
            title: true,
            summary: true,
            exerciseDetail: {
              select: {
                difficulty: true,
              },
            },
          },
        },
        guideExercises: {
          where: {
            guideRevision: {
              revision: {
                publishedByContent: {
                  is: {
                    kind: ContentKind.GUIDE,
                    status: ContentStatus.PUBLISHED,
                  },
                },
              },
            },
          },
          take: 1,
          select: {
            position: true,
            guideRevision: {
              select: {
                revision: {
                  select: {
                    title: true,
                    content: { select: { id: true, slug: true } },
                  },
                },
                exercises: {
                  select: {
                    exerciseContent: { select: { status: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    const completionsByExercise = new Map<string, { firstAttemptCorrect: boolean }>();
    if (actorId) {
      const completions = await this.prisma.exerciseCompletion.findMany({
        where: { actorId },
        select: { exerciseContentId: true, firstAttemptCorrect: true },
      });
      for (const comp of completions) {
        completionsByExercise.set(comp.exerciseContentId, {
          firstAttemptCorrect: comp.firstAttemptCorrect,
        });
      }
    }

    const mapped = rows
      .filter((row) => row.publishedRevision && row.publishedRevision.exerciseDetail)
      .map((row) => {
        const rev = row.publishedRevision!;
        const detail = rev.exerciseDetail!;
        const guideLink = row.guideExercises[0] ?? null;
        const completion = completionsByExercise.get(row.id) ?? null;

        const guide: ExerciseGuideContext | null = guideLink
          ? {
              guideId: guideLink.guideRevision.revision.content.id,
              guideSlug: guideLink.guideRevision.revision.content.slug,
              guideTitle: guideLink.guideRevision.revision.title,
              position: guideLink.position,
              totalExercises: guideLink.guideRevision.exercises.filter(
                (e) => e.exerciseContent.status === ContentStatus.PUBLISHED,
              ).length,
            }
          : null;

        return {
          id: row.id,
          slug: row.slug,
          revisionId: rev.id,
          title: rev.title,
          summary: rev.summary,
          difficulty: detail.difficulty,
          topicSlug: row.topic?.slug ?? null,
          guide,
          completed: Boolean(completion),
          firstAttemptCorrect: completion ? completion.firstAttemptCorrect : null,
        };
      });

    return mapped.sort((a, b) => {
      const guideCompare = (a.guide?.guideSlug ?? '').localeCompare(b.guide?.guideSlug ?? '');
      if (guideCompare !== 0) return guideCompare;
      return (a.guide?.position ?? 99) - (b.guide?.position ?? 99);
    });
  }

  async findPublishedExerciseByIdOrSlug(
    idOrSlug: string,
    actorId: string | null,
  ): Promise<PublicExerciseDetail | null> {
    const row = await this.prisma.content.findFirst({
      where: {
        kind: ContentKind.EXERCISE,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      },
      select: {
        id: true,
        slug: true,
        topic: { select: { slug: true } },
        publishedRevision: {
          select: {
            id: true,
            title: true,
            summary: true,
            // Projeção estritamente pública: NEVER incluir answerKey ou correctOptionId
            exerciseDetail: {
              select: {
                revisionId: true,
                promptMarkdown: true,
                sourceExcerpt: true,
                optionsJson: true,
                difficulty: true,
              },
            },
          },
        },
      },
    });

    if (!row?.publishedRevision?.exerciseDetail) {
      return null;
    }

    const { guideContext, nextExerciseSlug, orderedExerciseIds } =
      await this.resolveGuideContextForExercise(this.prisma, row.id);

    let completed = false;
    let firstAttemptCorrect: boolean | null = null;
    let attemptCount = 0;
    let guideProgress = 0;

    if (actorId) {
      const [completion, attemptsTotal, guideCompletions] = await Promise.all([
        this.prisma.exerciseCompletion.findUnique({
          where: {
            actorId_exerciseContentId: {
              actorId,
              exerciseContentId: row.id,
            },
          },
          select: { firstAttemptCorrect: true },
        }),
        this.prisma.attempt.count({
          where: { actorId, exerciseContentId: row.id },
        }),
        this.prisma.exerciseCompletion.count({
          where: {
            actorId,
            exerciseContentId: { in: orderedExerciseIds },
          },
        }),
      ]);

      completed = Boolean(completion);
      firstAttemptCorrect = completion ? completion.firstAttemptCorrect : null;
      attemptCount = attemptsTotal;
      guideProgress = computeGuideProgressPercent(guideCompletions, orderedExerciseIds.length);
    }

    const rev = row.publishedRevision;
    const detail = rev.exerciseDetail!;

    return {
      id: row.id,
      slug: row.slug,
      revisionId: rev.id,
      title: rev.title,
      summary: rev.summary,
      difficulty: detail.difficulty,
      topicSlug: row.topic?.slug ?? null,
      guide: guideContext,
      completed,
      firstAttemptCorrect,
      promptMarkdown: detail.promptMarkdown,
      sourceExcerpt: detail.sourceExcerpt,
      options: parseOptionsJson(detail.optionsJson),
      nextExerciseSlug,
      guideProgress,
      attemptCount,
    };
  }

  async recordExerciseStart(
    actor: ResolvedLearningActor,
    idOrSlug: string,
  ): Promise<ExerciseStartReceipt> {
    const content = await this.prisma.content.findFirst({
      where: {
        kind: ContentKind.EXERCISE,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      },
      select: {
        id: true,
        slug: true,
        topicId: true,
        publishedRevisionId: true,
      },
    });

    if (!content?.publishedRevisionId) {
      throw new ApiDomainError({
        code: 'EXERCISE_NOT_FOUND',
        message: 'Exercício não encontrado ou indisponível.',
        statusCode: 404,
      });
    }

    const revisionId = content.publishedRevisionId;
    const { guideContext, guideRevisionId } = await this.resolveGuideContextForExercise(
      this.prisma,
      content.id,
    );

    const startRow = await this.prisma.$transaction(async (tx) => {
      const row = await tx.exerciseStart.upsert({
        where: {
          actorId_exerciseContentId_exerciseRevisionId: {
            actorId: actor.actorId,
            exerciseContentId: content.id,
            exerciseRevisionId: revisionId,
          },
        },
        create: {
          id: `est_${crypto.randomUUID().replace(/-/g, '')}`,
          actorId: actor.actorId,
          exerciseContentId: content.id,
          exerciseRevisionId: revisionId,
        },
        update: {},
        select: { startedAt: true },
      });

      const startDedupKey = `start:${actor.actorId}:${content.id}:${revisionId}`;
      await tx.learningEvent.upsert({
        where: { dedupKey: startDedupKey },
        create: {
          id: `evt_${crypto.randomUUID().replace(/-/g, '')}`,
          eventType: 'exercise_started',
          dedupKey: startDedupKey,
          actorId: actor.actorId,
          guideId: guideContext?.guideId ?? null,
          guideRevisionId,
          guidePosition: guideContext?.position ?? null,
          topicId: content.topicId,
          exerciseContentId: content.id,
          exerciseRevisionId: revisionId,
        },
        update: {},
      });
      return row;
    });

    return {
      actorKind: actor.kind,
      exerciseId: content.id,
      exerciseSlug: content.slug,
      revisionId,
      startedAt: startRow.startedAt.toISOString(),
    };
  }

  private async loadExistingIdempotentAttempt(
    actorId: string,
    idempotencyKey: string,
    expectedRequestHash: string,
    expectedExerciseId: string,
  ): Promise<AttemptResult | null> {
    const existing = await this.prisma.attempt.findUnique({
      where: {
        actorId_idempotencyKey: {
          actorId,
          idempotencyKey,
        },
      },
      select: {
        id: true,
        exerciseContentId: true,
        exerciseRevisionId: true,
        selectedOptionId: true,
        isCorrect: true,
        feedbackSnapshot: true,
        attemptOrder: true,
        requestHash: true,
        guideProgressSnapshot: true,
        exerciseContent: { select: { slug: true } },
        exerciseRevision: { select: { hintText: true } },
      },
    });

    if (!existing) {
      return null;
    }

    if (
      existing.exerciseContentId !== expectedExerciseId ||
      (existing.requestHash !== null && existing.requestHash !== expectedRequestHash)
    ) {
      throw new ApiDomainError({
        code: 'IDEMPOTENCY_CONFLICT',
        message: 'Chave de idempotência já utilizada para outra alternativa ou exercício.',
        statusCode: 409,
      });
    }

    const { guideContext, nextExerciseSlug } = await this.resolveGuideContextForExercise(
      this.prisma,
      existing.exerciseContentId,
    );

    return {
      idempotentReplay: true,
      attemptId: existing.id,
      exerciseId: existing.exerciseContentId,
      exerciseSlug: existing.exerciseContent.slug,
      revisionId: existing.exerciseRevisionId,
      correct: existing.isCorrect,
      firstAttempt: existing.attemptOrder === 1,
      attemptOrder: existing.attemptOrder,
      feedback: existing.feedbackSnapshot,
      explanation: existing.feedbackSnapshot,
      hint: existing.isCorrect ? null : (existing.exerciseRevision.hintText ?? null),
      progress: existing.guideProgressSnapshot,
      completed: true,
      nextAction: this.buildNextAction({
        guideContext,
        nextExerciseSlug,
        progress: existing.guideProgressSnapshot,
      }),
    };
  }

  async submitAttempt(input: SubmitAttemptCommandInput): Promise<AttemptResult> {
    const contentMeta = await this.prisma.content.findFirst({
      where: {
        kind: ContentKind.EXERCISE,
        OR: [{ id: input.idOrSlug }, { slug: input.idOrSlug }],
      },
      select: {
        id: true,
        slug: true,
        topicId: true,
        status: true,
        publishedRevisionId: true,
      },
    });

    if (!contentMeta) {
      throw new ApiDomainError({
        code: 'EXERCISE_NOT_FOUND',
        message: 'Exercício não encontrado.',
        statusCode: 404,
      });
    }

    // 1. Consulta idempotência ANTES de rejeitar revisão vencida (reenvio válido continua reproduzível)
    const preReplay = await this.loadExistingIdempotentAttempt(
      input.actor.actorId,
      input.idempotencyKey,
      input.requestHash,
      contentMeta.id,
    );
    if (preReplay) {
      return preReplay;
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const txContent = await tx.content.findUnique({
          where: { id: contentMeta.id },
          select: {
            id: true,
            slug: true,
            topicId: true,
            status: true,
            publishedRevisionId: true,
          },
        });

        if (
          !txContent ||
          txContent.status !== ContentStatus.PUBLISHED ||
          !txContent.publishedRevisionId
        ) {
          throw new ApiDomainError({
            code: 'EXERCISE_NOT_FOUND',
            message: 'Exercício não está publicado.',
            statusCode: 404,
          });
        }

        // Verifica se a revisão enviada é a revisão pública vigente
        if (input.revisionId !== txContent.publishedRevisionId) {
          const belongsToExercise = await tx.contentRevision.findUnique({
            where: {
              contentId_id: {
                contentId: txContent.id,
                id: input.revisionId,
              },
            },
            select: { id: true },
          });

          if (belongsToExercise) {
            throw new ApiDomainError({
              code: 'REVISION_EXPIRED',
              message:
                'Esta questão foi atualizada pelo time editorial. Carregue a versão atual antes de responder.',
              statusCode: 409,
              details: [
                {
                  field: 'revisionId',
                  message: `Versão atual disponível: ${txContent.publishedRevisionId}`,
                },
              ],
            });
          }

          throw new ApiDomainError({
            code: 'INVALID_REVISION',
            message: 'A revisão informada não pertence a este exercício.',
            statusCode: 422,
            details: [{ field: 'revisionId', message: 'Revisão inválida para este exercício.' }],
          });
        }

        const exerciseRevision = await tx.exerciseRevision.findUnique({
          where: { revisionId: txContent.publishedRevisionId },
          select: {
            revisionId: true,
            optionsJson: true,
            hintText: true,
            answerKey: {
              select: {
                correctOptionId: true,
                explanationMarkdown: true,
              },
            },
          },
        });

        if (!exerciseRevision?.answerKey) {
          throw new ApiDomainError({
            code: 'EXERCISE_NOT_READY',
            message: 'Gabarito do exercício indisponível para correção.',
            statusCode: 503,
          });
        }

        const validOptions = parseOptionsJson(exerciseRevision.optionsJson);
        const optionExists = validOptions.some((opt) => opt.id === input.optionId);
        if (!optionExists) {
          throw new ApiDomainError({
            code: 'INVALID_OPTION',
            message: 'A alternativa informada não pertence à revisão atual deste exercício.',
            statusCode: 422,
            details: [
              { field: 'optionId', message: 'Escolha uma alternativa válida do exercício.' },
            ],
          });
        }

        // Garante que existe registro de início mesmo se chamado diretamente via API
        await tx.exerciseStart.upsert({
          where: {
            actorId_exerciseContentId_exerciseRevisionId: {
              actorId: input.actor.actorId,
              exerciseContentId: txContent.id,
              exerciseRevisionId: exerciseRevision.revisionId,
            },
          },
          create: {
            id: `est_${crypto.randomUUID().replace(/-/g, '')}`,
            actorId: input.actor.actorId,
            exerciseContentId: txContent.id,
            exerciseRevisionId: exerciseRevision.revisionId,
          },
          update: {},
        });

        const priorCount = await tx.attempt.count({
          where: {
            actorId: input.actor.actorId,
            exerciseContentId: txContent.id,
          },
        });
        const attemptOrder = priorCount + 1;
        const isCorrect = input.optionId === exerciseRevision.answerKey.correctOptionId;
        const feedback = exerciseRevision.answerKey.explanationMarkdown;
        const attemptId = `att_${crypto.randomUUID().replace(/-/g, '')}`;

        await tx.attempt.create({
          data: {
            id: attemptId,
            actorId: input.actor.actorId,
            exerciseContentId: txContent.id,
            exerciseRevisionId: exerciseRevision.revisionId,
            idempotencyKey: input.idempotencyKey,
            selectedOptionId: input.optionId,
            isCorrect,
            feedbackSnapshot: feedback,
            attemptOrder,
            requestHash: input.requestHash,
            guideProgressSnapshot: 0,
          },
        });

        const { guideContext, guideRevisionId, nextExerciseSlug, orderedExerciseIds } =
          await this.resolveGuideContextForExercise(tx, txContent.id);

        // Registra primeira conclusão única preservando o resultado da primeira tentativa.
        // ON CONFLICT DO NOTHING impede duas primeiras conclusões concorrentes no PostgreSQL.
        const completionId = `cmp_${crypto.randomUUID().replace(/-/g, '')}`;
        await tx.$executeRaw`
          INSERT INTO "exercise_completions" (
            "id", "actor_id", "exercise_content_id", "guide_id",
            "first_attempt_id", "first_exercise_revision_id", "first_attempt_correct"
          )
          VALUES (
            ${completionId}, ${input.actor.actorId}, ${txContent.id}, ${guideContext?.guideId ?? null},
            ${attemptId}, ${exerciseRevision.revisionId}, ${isCorrect}
          )
          ON CONFLICT ("actor_id", "exercise_content_id") DO NOTHING
        `;

        const completedCount = await tx.exerciseCompletion.count({
          where: {
            actorId: input.actor.actorId,
            exerciseContentId: { in: orderedExerciseIds },
          },
        });
        const totalCount = orderedExerciseIds.length;
        const progress = computeGuideProgressPercent(completedCount, totalCount);

        await tx.attempt.update({
          where: { id: attemptId },
          data: { guideProgressSnapshot: progress },
        });

        if (guideContext) {
          const status =
            completedCount >= totalCount
              ? ProgressStatus.COMPLETED
              : completedCount > 0
                ? ProgressStatus.IN_PROGRESS
                : ProgressStatus.NOT_STARTED;

          await tx.userProgress.upsert({
            where: {
              actorId_guideId: {
                actorId: input.actor.actorId,
                guideId: guideContext.guideId,
              },
            },
            create: {
              id: `prg_${crypto.randomUUID().replace(/-/g, '')}`,
              actorId: input.actor.actorId,
              guideId: guideContext.guideId,
              lastExerciseRevisionId: exerciseRevision.revisionId,
              completedCount,
              totalCount,
              status,
            },
            update: {
              lastExerciseRevisionId: exerciseRevision.revisionId,
              completedCount,
              totalCount,
              status,
            },
          });
        }

        // Eventos analíticos duráveis em transação (com deduplicação)
        await tx.learningEvent.create({
          data: {
            id: `evt_${crypto.randomUUID().replace(/-/g, '')}`,
            eventType: 'attempt_submitted',
            dedupKey: `attempt:${attemptId}`,
            actorId: input.actor.actorId,
            guideId: guideContext?.guideId ?? null,
            guideRevisionId,
            guidePosition: guideContext?.position ?? null,
            topicId: txContent.topicId,
            exerciseContentId: txContent.id,
            exerciseRevisionId: exerciseRevision.revisionId,
            attemptId,
            isCorrect,
          },
        });

        const completionDedupKey = `completion:${input.actor.actorId}:${txContent.id}`;
        await tx.$executeRaw`
          INSERT INTO "learning_events" (
            "id", "event_type", "dedup_key", "actor_id", "guide_id", "guide_revision_id", "guide_position", "topic_id",
            "exercise_content_id", "exercise_revision_id", "attempt_id", "is_correct"
          )
          VALUES (
            ${`evt_${crypto.randomUUID().replace(/-/g, '')}`},
            'exercise_completed',
            ${completionDedupKey},
            ${input.actor.actorId},
            ${guideContext?.guideId ?? null},
            ${guideRevisionId},
            ${guideContext?.position ?? null},
            ${txContent.topicId},
            ${txContent.id},
            ${exerciseRevision.revisionId},
            ${attemptId},
            ${isCorrect}
          )
          ON CONFLICT ("dedup_key") DO NOTHING
        `;

        return {
          idempotentReplay: false,
          attemptId,
          exerciseId: txContent.id,
          exerciseSlug: txContent.slug,
          revisionId: exerciseRevision.revisionId,
          correct: isCorrect,
          firstAttempt: attemptOrder === 1,
          attemptOrder,
          feedback,
          explanation: feedback,
          hint: isCorrect ? null : (exerciseRevision.hintText ?? null),
          progress,
          completed: true,
          nextAction: this.buildNextAction({
            guideContext,
            nextExerciseSlug,
            progress,
          }),
        };
      });
    } catch (error) {
      // Concorrência (T1): se outra requisição simultânea com a mesma idempotencyKey acabou de gravar,
      // lê o resultado persistido e devolve 200 (ou 409 se o corpo divergir).
      if (isUniqueViolation(error)) {
        const concurrentReplay = await this.loadExistingIdempotentAttempt(
          input.actor.actorId,
          input.idempotencyKey,
          input.requestHash,
          contentMeta.id,
        );
        if (concurrentReplay) {
          return concurrentReplay;
        }
      }
      throw error;
    }
  }
}
