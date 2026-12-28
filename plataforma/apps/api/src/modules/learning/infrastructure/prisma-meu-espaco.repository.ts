import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ActorKind, ContentKind, ContentStatus, Prisma, ProgressStatus } from '@prisma/client';
import { ApiDomainError } from '../../../common/api-error.js';
import type { ApiEnv } from '../../../config/env.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { maskEmail } from '../../identity/domain/security-helpers.js';
import type { MeuEspacoRepository } from '../application/meu-espaco.port.js';
import {
  hashPreviewToken,
  IMPORT_PREVIEW_TOKEN_TTL_SECONDS,
  reconcileChronologicalAttempts,
  signImportPreviewToken,
  verifyImportPreviewToken,
  type ExpiredVisitorCleanupResult,
  type ImportExecutionResult,
  type ImportPreviewGuideItem,
  type ImportPreviewResult,
  type MeuEspacoDashboard,
  type MeuEspacoGuideCard,
  type MeuEspacoNextActivity,
} from '../domain/meu-espaco.entity.js';
import { LEARNING_ENV_TOKEN } from './visitor-cookie.service.js';

type TxClient = Prisma.TransactionClient;

interface GuideMeta {
  id: string;
  slug: string;
  title: string;
  status: ContentStatus;
  exercises: Array<{
    exerciseContentId: string;
    exerciseSlug: string;
    exerciseTitle: string;
    exerciseRevisionId: string;
    position: number;
  }>;
}

const DEFAULT_RETENTION_DAYS = 30;

@Injectable()
export class PrismaMeuEspacoRepository implements MeuEspacoRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(LEARNING_ENV_TOKEN)
    private readonly env: ApiEnv,
  ) {}

  private getRetentionDays(): number {
    return this.env.VISITOR_RETENTION_DAYS ?? DEFAULT_RETENTION_DAYS;
  }

  private async computeSourceDataVersion(
    db: PrismaService | TxClient,
    actorId: string,
  ): Promise<string> {
    const [attemptAgg, startAgg, eventAgg] = await Promise.all([
      db.attempt.aggregate({
        where: { actorId },
        _count: { _all: true },
        _max: { createdAt: true },
      }),
      db.exerciseStart.aggregate({
        where: { actorId },
        _count: { _all: true },
        _max: { startedAt: true },
      }),
      db.learningEvent.aggregate({
        where: { actorId },
        _count: { _all: true },
        _max: { occurredAt: true },
      }),
    ]);

    const raw = [
      attemptAgg._count._all,
      attemptAgg._max.createdAt?.toISOString() ?? 'none',
      startAgg._count._all,
      startAgg._max.startedAt?.toISOString() ?? 'none',
      eventAgg._count._all,
      eventAgg._max.occurredAt?.toISOString() ?? 'none',
    ].join('|');

    return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24);
  }

  private async loadGuideMetas(
    db: PrismaService | TxClient,
    includeArchivedIds: Set<string>,
  ): Promise<GuideMeta[]> {
    const guides = await db.content.findMany({
      where: {
        kind: ContentKind.GUIDE,
        OR: [
          { status: ContentStatus.PUBLISHED },
          ...(includeArchivedIds.size > 0
            ? [{ id: { in: [...includeArchivedIds] }, status: ContentStatus.ARCHIVED }]
            : []),
        ],
      },
      include: {
        publishedRevision: {
          include: {
            guideDetail: {
              include: {
                exercises: {
                  orderBy: { position: 'asc' },
                  include: {
                    exerciseContent: {
                      select: {
                        id: true,
                        slug: true,
                        publishedRevision: { select: { title: true } },
                      },
                    },
                    exerciseRevision: {
                      include: {
                        revision: { select: { title: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        revisions: {
          orderBy: { number: 'desc' },
          take: 1,
          include: {
            guideDetail: {
              include: {
                exercises: {
                  orderBy: { position: 'asc' },
                  include: {
                    exerciseContent: {
                      select: {
                        id: true,
                        slug: true,
                        publishedRevision: { select: { title: true } },
                      },
                    },
                    exerciseRevision: {
                      include: {
                        revision: { select: { title: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ publishedAt: 'asc' }, { createdAt: 'asc' }],
    });

    const result: GuideMeta[] = [];
    for (const guide of guides) {
      const rev = guide.publishedRevision ?? guide.revisions[0] ?? null;
      if (!rev) {
        continue;
      }
      const exercises = (rev.guideDetail?.exercises ?? []).map((ge) => ({
        exerciseContentId: ge.exerciseContentId,
        exerciseSlug: ge.exerciseContent.slug,
        exerciseTitle:
          ge.exerciseContent.publishedRevision?.title ?? ge.exerciseRevision.revision.title,
        exerciseRevisionId: ge.exerciseRevisionId,
        position: ge.position,
      }));
      result.push({
        id: guide.id,
        slug: guide.slug,
        title: rev.title,
        status: guide.status,
        exercises,
      });
    }
    return result;
  }

  async getImportPreview(params: {
    userId: string;
    userEmail: string;
    sourceVisitorActorId: string | null;
  }): Promise<ImportPreviewResult> {
    const retentionDays = this.getRetentionDays();
    const targetAccountMasked = maskEmail(params.userEmail);

    if (!params.sourceVisitorActorId) {
      return {
        eligible: false,
        uniqueExercises: 0,
        totalAttempts: 0,
        guides: [],
        targetAccountMasked,
        retentionDays,
        expiresAt: null,
        previewToken: null,
      };
    }

    const now = new Date();
    const sourceActor = await this.prisma.actor.findUnique({
      where: { id: params.sourceVisitorActorId },
      include: { importedFromSource: { select: { id: true } } },
    });

    if (
      !sourceActor ||
      sourceActor.kind !== ActorKind.VISITOR ||
      (sourceActor.expiresAt && sourceActor.expiresAt <= now) ||
      sourceActor.importedFromSource
    ) {
      return {
        eligible: false,
        uniqueExercises: 0,
        totalAttempts: 0,
        guides: [],
        targetAccountMasked,
        retentionDays,
        expiresAt: null,
        previewToken: null,
      };
    }

    const [attempts, starts] = await Promise.all([
      this.prisma.attempt.findMany({
        where: { actorId: sourceActor.id },
        select: { id: true, exerciseContentId: true },
      }),
      this.prisma.exerciseStart.findMany({
        where: { actorId: sourceActor.id },
        select: { exerciseContentId: true },
      }),
    ]);

    const uniqueExerciseIds = new Set<string>();
    const attemptsByExercise = new Map<string, number>();
    for (const att of attempts) {
      uniqueExerciseIds.add(att.exerciseContentId);
      attemptsByExercise.set(
        att.exerciseContentId,
        (attemptsByExercise.get(att.exerciseContentId) ?? 0) + 1,
      );
    }
    for (const st of starts) {
      uniqueExerciseIds.add(st.exerciseContentId);
    }

    if (attempts.length === 0 && uniqueExerciseIds.size === 0) {
      return {
        eligible: false,
        uniqueExercises: 0,
        totalAttempts: 0,
        guides: [],
        targetAccountMasked,
        retentionDays,
        expiresAt: sourceActor.expiresAt?.toISOString() ?? null,
        previewToken: null,
      };
    }

    // Mapeia exercícios para os guias (incluindo arquivados que contenham esses exercícios)
    const guideLinks = await this.prisma.guideExercise.findMany({
      where: { exerciseContentId: { in: [...uniqueExerciseIds] } },
      include: {
        guideRevision: {
          include: {
            revision: {
              include: {
                content: {
                  select: { id: true, slug: true, status: true },
                },
              },
            },
          },
        },
      },
    });

    const guideMap = new Map<
      string,
      { guideId: string; guideSlug: string; guideTitle: string; exerciseIds: Set<string> }
    >();
    for (const link of guideLinks) {
      const content = link.guideRevision.revision.content;
      if (content.status === ContentStatus.DRAFT) {
        continue;
      }
      const existing = guideMap.get(content.id) ?? {
        guideId: content.id,
        guideSlug: content.slug,
        guideTitle: link.guideRevision.revision.title,
        exerciseIds: new Set<string>(),
      };
      existing.exerciseIds.add(link.exerciseContentId);
      guideMap.set(content.id, existing);
    }

    const guides: ImportPreviewGuideItem[] = [...guideMap.values()].map((g) => {
      let attemptCount = 0;
      for (const exId of g.exerciseIds) {
        attemptCount += attemptsByExercise.get(exId) ?? 0;
      }
      return {
        guideId: g.guideId,
        guideSlug: g.guideSlug,
        guideTitle: g.guideTitle,
        uniqueExercises: g.exerciseIds.size,
        attemptCount,
      };
    });

    const dataVersion = await this.computeSourceDataVersion(this.prisma, sourceActor.id);
    const previewToken = signImportPreviewToken(
      {
        v: 1,
        uid: params.userId,
        sid: sourceActor.id,
        dv: dataVersion,
        exp: Date.now() + IMPORT_PREVIEW_TOKEN_TTL_SECONDS * 1000,
      },
      this.env.AUTH_SECRET,
    );

    return {
      eligible: true,
      uniqueExercises: uniqueExerciseIds.size,
      totalAttempts: attempts.length,
      guides,
      targetAccountMasked,
      retentionDays,
      expiresAt: sourceActor.expiresAt?.toISOString() ?? null,
      previewToken,
    };
  }

  async executeImport(params: {
    userId: string;
    sourceVisitorActorId: string | null;
    confirm: boolean;
    previewToken: string | null;
    simulateAfterLinkError?: boolean;
  }): Promise<ImportExecutionResult> {
    if (!params.confirm) {
      // "Agora não": não importa, não apaga dados do visitante e não mistura na conta
      const targetActor = await this.prisma.actor.findUnique({
        where: { userId: params.userId },
        select: { id: true },
      });
      const [totalTargetAttempts, totalDistinctCompletions] = targetActor
        ? await Promise.all([
            this.prisma.attempt.count({ where: { actorId: targetActor.id } }),
            this.prisma.exerciseCompletion.count({ where: { actorId: targetActor.id } }),
          ])
        : [0, 0];

      return {
        imported: false,
        idempotentReplay: false,
        importedAttempts: 0,
        totalTargetAttempts,
        newCompletions: 0,
        totalDistinctCompletions,
        guideProgress: 0,
        primaryGuideSlug: null,
      };
    }

    if (!params.previewToken) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Token de prévia obrigatório para confirmar a importação.',
        statusCode: 400,
      });
    }

    const verified = verifyImportPreviewToken(params.previewToken, this.env.AUTH_SECRET);
    if (!verified.ok) {
      throw new ApiDomainError({
        code: verified.reason === 'EXPIRED' ? 'PREVIEW_TOKEN_EXPIRED' : 'INVALID_PREVIEW_TOKEN',
        message:
          verified.reason === 'EXPIRED'
            ? 'A prévia de importação expirou. Atualize a página para gerar uma nova.'
            : 'Token de prévia inválido.',
        statusCode: verified.reason === 'EXPIRED' ? 409 : 400,
      });
    }

    if (verified.payload.uid !== params.userId) {
      throw new ApiDomainError({
        code: 'FORBIDDEN',
        message: 'Este token de prévia pertence a outra conta.',
        statusCode: 403,
      });
    }

    const tokenHash = hashPreviewToken(params.previewToken);
    const sourceActorId = verified.payload.sid;
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      // 1. Garante Actor(kind: ACCOUNT) para o usuário autenticado
      const targetActor = await tx.actor.upsert({
        where: { userId: params.userId },
        create: {
          id: `act_acc_${crypto.randomUUID().replace(/-/g, '')}`,
          kind: ActorKind.ACCOUNT,
          userId: params.userId,
          lastActiveAt: now,
        },
        update: { lastActiveAt: now },
        select: { id: true },
      });

      // 2. Replay idempotente pelo previewTokenHash (funciona mesmo após rotação do cookie)
      const replayByToken = await tx.visitorImport.findUnique({
        where: { previewTokenHash: tokenHash },
      });
      if (replayByToken) {
        if (replayByToken.targetActorId !== targetActor.id) {
          throw new ApiDomainError({
            code: 'VISITOR_ALREADY_IMPORTED',
            message: 'Este progresso de visitante já foi importado em outra conta.',
            statusCode: 409,
          });
        }
        const receipt = replayByToken.receiptJson as unknown as ImportExecutionResult | null;
        if (receipt) {
          return { ...receipt, idempotentReplay: true };
        }
      }

      // 3. Trava o Actor visitante com SELECT ... FOR UPDATE para evitar corrida entre 2 contas
      const lockedRows = await tx.$queryRaw<
        Array<{ id: string; kind: string; expires_at: Date | null }>
      >`SELECT id, kind::text AS kind, expires_at FROM actors WHERE id = ${sourceActorId} FOR UPDATE`;

      const lockedSource = lockedRows[0];
      if (!lockedSource || lockedSource.kind !== 'VISITOR') {
        throw new ApiDomainError({
          code: 'VISITOR_NOT_FOUND',
          message: 'Sessão de visitante não encontrada para importação.',
          statusCode: 404,
        });
      }
      if (lockedSource.expires_at && lockedSource.expires_at <= now) {
        throw new ApiDomainError({
          code: 'VISITOR_EXPIRED',
          message: 'O progresso temporário deste visitante expirou.',
          statusCode: 409,
        });
      }

      // 4. Verifica se já foi importado por outra conta
      const existingImport = await tx.visitorImport.findUnique({
        where: { sourceActorId },
      });
      if (existingImport) {
        if (existingImport.targetActorId === targetActor.id && existingImport.receiptJson) {
          const receipt = existingImport.receiptJson as unknown as ImportExecutionResult;
          return { ...receipt, idempotentReplay: true };
        }
        throw new ApiDomainError({
          code: 'VISITOR_ALREADY_IMPORTED',
          message: 'Este progresso de visitante já foi importado em outra conta.',
          statusCode: 409,
        });
      }

      // 5. Verifica se os dados do visitante não mudaram desde a prévia
      const currentVersion = await this.computeSourceDataVersion(tx, sourceActorId);
      if (currentVersion !== verified.payload.dv) {
        throw new ApiDomainError({
          code: 'PREVIEW_STALE',
          message: 'Novas atividades foram registradas após a prévia. Gere uma nova prévia.',
          statusCode: 409,
        });
      }

      // 6. Cria vínculo VisitorImport dentro da transação
      const visitorImportId = `imp_${crypto.randomUUID().replace(/-/g, '')}`;
      await tx.visitorImport.create({
        data: {
          id: visitorImportId,
          sourceActorId,
          targetActorId: targetActor.id,
          confirmedAt: now,
          previewTokenHash: tokenHash,
          sourceSnapshotVersion: currentVersion,
        },
      });

      // Gancho controlado de teste (T2): simula falha após criar vínculo para validar rollback completo
      if (params.simulateAfterLinkError) {
        throw new Error('SIMULATED_IMPORT_FAILURE_AFTER_LINK');
      }

      // 7. Reatribui tentativas preservando createdAt original e gravando originalActorId
      const [sourceAttempts, existingTargetCompletions] = await Promise.all([
        tx.attempt.findMany({
          where: { actorId: sourceActorId },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        }),
        tx.exerciseCompletion.findMany({
          where: { actorId: targetActor.id },
          select: { exerciseContentId: true },
        }),
      ]);
      const previousCompletionSet = new Set(
        existingTargetCompletions.map((c) => c.exerciseContentId),
      );

      const impactedExerciseIds = new Set<string>();
      const existingTargetIdemKeys = new Set(
        (
          await tx.attempt.findMany({
            where: { actorId: targetActor.id },
            select: { idempotencyKey: true },
          })
        ).map((a) => a.idempotencyKey),
      );

      for (const att of sourceAttempts) {
        impactedExerciseIds.add(att.exerciseContentId);
        const safeIdempotencyKey = existingTargetIdemKeys.has(att.idempotencyKey)
          ? `${att.idempotencyKey}:imp:${att.id}`
          : att.idempotencyKey;
        existingTargetIdemKeys.add(safeIdempotencyKey);

        await tx.attempt.update({
          where: { id: att.id },
          data: {
            actorId: targetActor.id,
            originalActorId: att.originalActorId ?? sourceActorId,
            idempotencyKey: safeIdempotencyKey,
          },
        });
      }

      // 8. Mescla ExerciseStart sem duplicar (actorId, exerciseContentId, exerciseRevisionId)
      const sourceStarts = await tx.exerciseStart.findMany({
        where: { actorId: sourceActorId },
      });
      for (const st of sourceStarts) {
        impactedExerciseIds.add(st.exerciseContentId);
        const existingTargetStart = await tx.exerciseStart.findUnique({
          where: {
            actorId_exerciseContentId_exerciseRevisionId: {
              actorId: targetActor.id,
              exerciseContentId: st.exerciseContentId,
              exerciseRevisionId: st.exerciseRevisionId,
            },
          },
          select: { id: true, startedAt: true },
        });
        if (existingTargetStart) {
          if (st.startedAt < existingTargetStart.startedAt) {
            await tx.exerciseStart.update({
              where: { id: existingTargetStart.id },
              data: { startedAt: st.startedAt },
            });
          }
          await tx.exerciseStart.delete({ where: { id: st.id } });
        } else {
          await tx.exerciseStart.update({
            where: { id: st.id },
            data: { actorId: targetActor.id },
          });
        }
      }

      // 9. Limpa ExerciseCompletion antigos do visitante (serão recalculados cronologicamente no destino)
      await tx.exerciseCompletion.deleteMany({
        where: { actorId: sourceActorId },
      });

      // 10. Mescla e deduplica LearningEvent
      const sourceEvents = await tx.learningEvent.findMany({
        where: { actorId: sourceActorId },
        orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
      });
      const existingTargetEvents = await tx.learningEvent.findMany({
        where: { actorId: targetActor.id },
        select: {
          id: true,
          eventType: true,
          exerciseContentId: true,
          exerciseRevisionId: true,
          attemptId: true,
          occurredAt: true,
        },
      });

      const targetCompletedExercises = new Set(
        existingTargetEvents
          .filter((e) => e.eventType.toLowerCase() === 'exercise_completed')
          .map((e) => e.exerciseContentId),
      );
      const targetStartedPairs = new Set(
        existingTargetEvents
          .filter((e) => e.eventType.toLowerCase() === 'exercise_started')
          .map((e) => `${e.exerciseContentId}:${e.exerciseRevisionId}`),
      );
      const targetAttemptEventIds = new Set(
        existingTargetEvents
          .filter(
            (e) =>
              (e.eventType.toLowerCase() === 'attempt_submitted' ||
                e.eventType.toLowerCase() === 'exercise_attempt_submitted') &&
              e.attemptId,
          )
          .map((e) => e.attemptId!),
      );

      for (const ev of sourceEvents) {
        let shouldDeleteDuplicate = false;
        const normalizedType = ev.eventType.toLowerCase();
        if (normalizedType === 'exercise_completed') {
          if (targetCompletedExercises.has(ev.exerciseContentId)) {
            shouldDeleteDuplicate = true;
          } else {
            targetCompletedExercises.add(ev.exerciseContentId);
          }
        } else if (normalizedType === 'exercise_started') {
          const pair = `${ev.exerciseContentId}:${ev.exerciseRevisionId}`;
          if (targetStartedPairs.has(pair)) {
            const target = existingTargetEvents.find(
              (item) =>
                item.eventType.toLowerCase() === 'exercise_started' &&
                item.exerciseContentId === ev.exerciseContentId &&
                item.exerciseRevisionId === ev.exerciseRevisionId,
            );
            if (
              target &&
              (ev.occurredAt < target.occurredAt ||
                (ev.occurredAt.getTime() === target.occurredAt.getTime() && ev.id < target.id))
            ) {
              await tx.learningEvent.update({
                where: { id: target.id },
                data: {
                  occurredAt: ev.occurredAt,
                  originalActorId: ev.originalActorId ?? sourceActorId,
                  guideId: ev.guideId,
                  guideRevisionId: ev.guideRevisionId,
                  guidePosition: ev.guidePosition,
                  topicId: ev.topicId,
                },
              });
              target.occurredAt = ev.occurredAt;
            }
            shouldDeleteDuplicate = true;
          } else {
            targetStartedPairs.add(pair);
          }
        } else if (
          (normalizedType === 'attempt_submitted' ||
            normalizedType === 'exercise_attempt_submitted') &&
          ev.attemptId
        ) {
          if (targetAttemptEventIds.has(ev.attemptId)) {
            shouldDeleteDuplicate = true;
          } else {
            targetAttemptEventIds.add(ev.attemptId);
          }
        }

        if (shouldDeleteDuplicate) {
          await tx.learningEvent.delete({ where: { id: ev.id } });
        } else {
          await tx.learningEvent.update({
            where: { id: ev.id },
            data: {
              actorId: targetActor.id,
              originalActorId: ev.originalActorId ?? sourceActorId,
            },
          });
        }
      }

      // 11. Reconcilia tentativa cronológica e ExerciseCompletion para todos os exercícios impactados
      if (impactedExerciseIds.size > 0) {
        const allTargetAttemptsForImpacted = await tx.attempt.findMany({
          where: {
            actorId: targetActor.id,
            exerciseContentId: { in: [...impactedExerciseIds] },
          },
          select: {
            id: true,
            exerciseContentId: true,
            exerciseRevisionId: true,
            isCorrect: true,
            createdAt: true,
          },
        });

        const reconciledMap = reconcileChronologicalAttempts(allTargetAttemptsForImpacted);

        // Descobre guideId principal de cada exercício
        const exGuideLinks = await tx.guideExercise.findMany({
          where: { exerciseContentId: { in: [...impactedExerciseIds] } },
          include: {
            guideRevision: {
              include: {
                revision: { select: { contentId: true } },
              },
            },
          },
        });
        const exerciseToGuideId = new Map<string, string>();
        for (const link of exGuideLinks) {
          if (!exerciseToGuideId.has(link.exerciseContentId)) {
            exerciseToGuideId.set(link.exerciseContentId, link.guideRevision.revision.contentId);
          }
        }

        for (const [exerciseContentId, summary] of reconciledMap.entries()) {
          // Atualiza attemptOrder em ordem cronológica (createdAt ASC, id ASC)
          for (let i = 0; i < summary.orderedAttemptIds.length; i += 1) {
            await tx.attempt.update({
              where: { id: summary.orderedAttemptIds[i]! },
              data: { attemptOrder: i + 1 },
            });
          }

          const firstAttempt = allTargetAttemptsForImpacted.find(
            (a) => a.id === summary.firstAttemptId,
          )!;
          const resolvedGuideId = exerciseToGuideId.get(exerciseContentId) ?? null;

          await tx.exerciseCompletion.upsert({
            where: {
              actorId_exerciseContentId: {
                actorId: targetActor.id,
                exerciseContentId,
              },
            },
            create: {
              id: `cmp_${crypto.randomUUID().replace(/-/g, '')}`,
              actorId: targetActor.id,
              exerciseContentId,
              guideId: resolvedGuideId,
              firstAttemptId: summary.firstAttemptId,
              firstExerciseRevisionId: summary.firstExerciseRevisionId,
              firstAttemptCorrect: summary.firstAttemptCorrect,
              completedAt: firstAttempt.createdAt,
            },
            update: {
              guideId: resolvedGuideId,
              firstAttemptId: summary.firstAttemptId,
              firstExerciseRevisionId: summary.firstExerciseRevisionId,
              firstAttemptCorrect: summary.firstAttemptCorrect,
              completedAt: firstAttempt.createdAt,
            },
          });
        }
      }

      // 12. Recalcula UserProgress de todos os guias impactados (inclusive arquivados)
      const impactedGuideLinks = await tx.guideExercise.findMany({
        where: { exerciseContentId: { in: [...impactedExerciseIds] } },
        include: {
          guideRevision: {
            include: {
              revision: { select: { contentId: true } },
            },
          },
        },
      });
      const impactedGuideIds = new Set(
        impactedGuideLinks.map((l) => l.guideRevision.revision.contentId),
      );
      const guideMetas = await this.loadGuideMetas(tx, impactedGuideIds);

      const allTargetCompletions = await tx.exerciseCompletion.findMany({
        where: { actorId: targetActor.id },
        select: { exerciseContentId: true, firstExerciseRevisionId: true, completedAt: true },
      });
      const completedExerciseSet = new Set(allTargetCompletions.map((c) => c.exerciseContentId));

      let primaryGuideSlug: string | null = null;
      let primaryGuideProgress = 0;

      for (const guide of guideMetas) {
        if (!impactedGuideIds.has(guide.id)) {
          continue;
        }
        const totalCount = guide.exercises.length;
        const completedCount = guide.exercises.filter((ex) =>
          completedExerciseSet.has(ex.exerciseContentId),
        ).length;

        const status: ProgressStatus =
          totalCount > 0 && completedCount >= totalCount
            ? ProgressStatus.COMPLETED
            : completedCount > 0
              ? ProgressStatus.IN_PROGRESS
              : ProgressStatus.NOT_STARTED;

        const lastEx = guide.exercises.find((ex) => completedExerciseSet.has(ex.exerciseContentId));

        await tx.userProgress.upsert({
          where: {
            actorId_guideId: {
              actorId: targetActor.id,
              guideId: guide.id,
            },
          },
          create: {
            id: `prg_${crypto.randomUUID().replace(/-/g, '')}`,
            actorId: targetActor.id,
            guideId: guide.id,
            lastExerciseRevisionId: lastEx?.exerciseRevisionId ?? null,
            completedCount,
            totalCount,
            status,
          },
          update: {
            lastExerciseRevisionId: lastEx?.exerciseRevisionId ?? null,
            completedCount,
            totalCount,
            status,
          },
        });

        if (!primaryGuideSlug) {
          primaryGuideSlug = guide.slug;
          primaryGuideProgress =
            totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
        }
      }

      // Remove UserProgress antigo do visitante (histórico agora está na conta)
      await tx.userProgress.deleteMany({
        where: { actorId: sourceActorId },
      });

      const totalTargetAttempts = await tx.attempt.count({
        where: { actorId: targetActor.id },
      });
      const newCompletions = [...completedExerciseSet].filter(
        (id) => !previousCompletionSet.has(id),
      ).length;

      const receipt: ImportExecutionResult = {
        imported: true,
        idempotentReplay: false,
        importedAttempts: sourceAttempts.length,
        totalTargetAttempts,
        newCompletions,
        totalDistinctCompletions: completedExerciseSet.size,
        guideProgress: primaryGuideProgress,
        primaryGuideSlug,
      };

      await tx.visitorImport.update({
        where: { id: visitorImportId },
        data: { receiptJson: receipt as unknown as Prisma.InputJsonValue },
      });

      return receipt;
    });
  }

  async setGuideFavorite(userId: string, guideSlug: string, favorite: boolean): Promise<void> {
    const guide = await this.prisma.content.findUnique({
      where: {
        kind_slug: {
          kind: ContentKind.GUIDE,
          slug: guideSlug,
        },
      },
      select: { id: true, status: true },
    });

    if (!guide || guide.status === ContentStatus.DRAFT) {
      throw new ApiDomainError({
        code: 'GUIDE_NOT_FOUND',
        message: 'Guia não encontrado.',
        statusCode: 404,
      });
    }

    if (favorite) {
      await this.prisma.favorite.upsert({
        where: {
          userId_guideId: {
            userId,
            guideId: guide.id,
          },
        },
        create: {
          id: `fav_${crypto.randomUUID().replace(/-/g, '')}`,
          userId,
          guideId: guide.id,
        },
        update: {},
      });
      return;
    }

    await this.prisma.favorite.deleteMany({
      where: {
        userId,
        guideId: guide.id,
      },
    });
  }

  async getDashboard(params: {
    userId: string | null;
    userEmail: string | null;
    actorId: string | null;
    actorKind: 'account' | 'visitor' | 'anonymous';
    sourceVisitorActorId: string | null;
  }): Promise<MeuEspacoDashboard> {
    const retentionDays = this.getRetentionDays();

    const [favorites, completions, attempts, starts, progressRows] = await Promise.all([
      params.userId
        ? this.prisma.favorite.findMany({
            where: { userId: params.userId },
            select: { guideId: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
          })
        : Promise.resolve([]),
      params.actorId
        ? this.prisma.exerciseCompletion.findMany({
            where: { actorId: params.actorId },
            select: { exerciseContentId: true, completedAt: true },
          })
        : Promise.resolve([]),
      params.actorId
        ? this.prisma.attempt.findMany({
            where: { actorId: params.actorId },
            select: { exerciseContentId: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
          })
        : Promise.resolve([]),
      params.actorId
        ? this.prisma.exerciseStart.findMany({
            where: { actorId: params.actorId },
            select: { exerciseContentId: true, startedAt: true },
          })
        : Promise.resolve([]),
      params.actorId
        ? this.prisma.userProgress.findMany({
            where: { actorId: params.actorId },
            select: { guideId: true, updatedAt: true },
          })
        : Promise.resolve([]),
    ]);

    const favoriteMap = new Map(favorites.map((f) => [f.guideId, f.createdAt]));
    const completedExerciseIds = new Set(completions.map((c) => c.exerciseContentId));

    const exerciseLastActivity = new Map<string, Date>();
    for (const st of starts) {
      const prev = exerciseLastActivity.get(st.exerciseContentId);
      if (!prev || st.startedAt > prev) {
        exerciseLastActivity.set(st.exerciseContentId, st.startedAt);
      }
    }
    for (const att of attempts) {
      const prev = exerciseLastActivity.get(att.exerciseContentId);
      if (!prev || att.createdAt > prev) {
        exerciseLastActivity.set(att.exerciseContentId, att.createdAt);
      }
    }

    const archivedGuideIdsToInclude = new Set<string>([
      ...favorites.map((f) => f.guideId),
      ...progressRows.map((p) => p.guideId),
    ]);

    const guideMetas = await this.loadGuideMetas(this.prisma, archivedGuideIdsToInclude);
    const cards: MeuEspacoGuideCard[] = [];

    let totalCompletedExercises = 0;
    let totalExercises = 0;
    let globalLastActivity: Date | null = null;

    for (const guide of guideMetas) {
      const totalCount = guide.exercises.length;
      const completedCount = guide.exercises.filter((ex) =>
        completedExerciseIds.has(ex.exerciseContentId),
      ).length;
      const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

      let guideLastActivity: Date | null = null;
      for (const ex of guide.exercises) {
        const dt = exerciseLastActivity.get(ex.exerciseContentId);
        if (dt && (!guideLastActivity || dt > guideLastActivity)) {
          guideLastActivity = dt;
        }
      }
      if (!guideLastActivity) {
        const progRow = progressRows.find((p) => p.guideId === guide.id);
        if (progRow) {
          guideLastActivity = progRow.updatedAt;
        }
      }
      if (guideLastActivity && (!globalLastActivity || guideLastActivity > globalLastActivity)) {
        globalLastActivity = guideLastActivity;
      }

      const status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' =
        totalCount > 0 && completedCount >= totalCount
          ? 'COMPLETED'
          : completedCount > 0 || guideLastActivity !== null
            ? 'IN_PROGRESS'
            : 'NOT_STARTED';

      const nextPending = guide.exercises.find(
        (ex) => !completedExerciseIds.has(ex.exerciseContentId),
      );

      const actionLabel: 'Começar' | 'Continuar' | 'Revisar' =
        status === 'COMPLETED' ? 'Revisar' : status === 'IN_PROGRESS' ? 'Continuar' : 'Começar';

      const actionHref =
        status === 'COMPLETED' || !nextPending
          ? `/academy/${guide.slug}`
          : `/academy/${guide.slug}#exercicio-${nextPending.exerciseSlug}`;

      const isArchived = guide.status === ContentStatus.ARCHIVED;

      if (
        guide.status === ContentStatus.PUBLISHED ||
        completedCount > 0 ||
        favoriteMap.has(guide.id)
      ) {
        totalCompletedExercises += completedCount;
        totalExercises += totalCount;

        cards.push({
          guideId: guide.id,
          guideSlug: guide.slug,
          guideTitle: guide.title,
          guideStatus: isArchived ? 'ARCHIVED' : 'PUBLISHED',
          isFavorite: favoriteMap.has(guide.id),
          completedCount,
          totalCount,
          percent,
          status,
          lastActivityAt: guideLastActivity?.toISOString() ?? null,
          nextExerciseSlug: nextPending?.exerciseSlug ?? null,
          nextExerciseTitle: nextPending?.exerciseTitle ?? null,
          actionLabel,
          actionHref,
          archivedNotice: isArchived
            ? 'Este guia foi arquivado, mas seu histórico e progresso continuam preservados.'
            : null,
        });
      }
    }

    const continueGuides = cards
      .filter((c) => c.status === 'IN_PROGRESS')
      .sort((a, b) => (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? ''));

    const favoriteGuides = cards
      .filter((c) => c.isFavorite)
      .sort((a, b) => {
        const da = favoriteMap.get(a.guideId)?.getTime() ?? 0;
        const db = favoriteMap.get(b.guideId)?.getTime() ?? 0;
        return db - da;
      });

    const completedGuides = cards
      .filter((c) => c.status === 'COMPLETED')
      .sort((a, b) => (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? ''));

    const topContinue = continueGuides[0];
    const topFavoritePending = favoriteGuides.find((g) => g.status !== 'COMPLETED');
    const firstPublishedPending = cards.find(
      (g) => g.guideStatus === 'PUBLISHED' && g.status !== 'COMPLETED',
    );
    const chosenNext = topContinue ?? topFavoritePending ?? firstPublishedPending ?? null;

    const nextActivity: MeuEspacoNextActivity | null = chosenNext
      ? {
          guideSlug: chosenNext.guideSlug,
          guideTitle: chosenNext.guideTitle,
          exerciseSlug: chosenNext.nextExerciseSlug,
          exerciseTitle: chosenNext.nextExerciseTitle,
          label:
            chosenNext.status === 'IN_PROGRESS'
              ? `Continuar ${chosenNext.guideTitle}`
              : `Começar ${chosenNext.guideTitle}`,
          href: chosenNext.actionHref,
        }
      : null;

    const importPreview =
      params.userId && params.userEmail && params.sourceVisitorActorId
        ? await this.getImportPreview({
            userId: params.userId,
            userEmail: params.userEmail,
            sourceVisitorActorId: params.sourceVisitorActorId,
          })
        : null;

    return {
      actorKind: params.actorKind,
      retentionDays,
      lastActivityAt: globalLastActivity?.toISOString() ?? null,
      totals: {
        totalGuides: cards.length,
        completedGuides: completedGuides.length,
        inProgressGuides: continueGuides.length,
        favoriteGuides: favoriteGuides.length,
        completedExercises: totalCompletedExercises,
        totalExercises,
      },
      nextActivity,
      importPreview: importPreview?.eligible ? importPreview : null,
      continueGuides,
      favoriteGuides,
      completedGuides,
      allGuides: cards,
    };
  }

  async cleanupExpiredVisitors(now: Date = new Date()): Promise<ExpiredVisitorCleanupResult> {
    return this.prisma.$transaction(async (tx) => {
      const [disposableVisitors, importedSourceCount] = await Promise.all([
        tx.actor.findMany({
          where: {
            kind: ActorKind.VISITOR,
            expiresAt: { lt: now },
            importedFromSource: null,
          },
          select: { id: true },
        }),
        tx.actor.count({
          where: {
            kind: ActorKind.VISITOR,
            importedFromSource: { isNot: null },
          },
        }),
      ]);

      const disposableIds = disposableVisitors.map((v) => v.id);
      if (disposableIds.length === 0) {
        return {
          expiredDisposableActorsRemoved: 0,
          importedSourceActorsPreserved: importedSourceCount,
          attemptsRemoved: 0,
          eventsRemoved: 0,
        };
      }

      const deletedEvents = await tx.learningEvent.deleteMany({
        where: { actorId: { in: disposableIds } },
      });
      await tx.exerciseCompletion.deleteMany({
        where: { actorId: { in: disposableIds } },
      });
      await tx.exerciseStart.deleteMany({
        where: { actorId: { in: disposableIds } },
      });
      await tx.userProgress.deleteMany({
        where: { actorId: { in: disposableIds } },
      });
      const deletedAttempts = await tx.attempt.deleteMany({
        where: { actorId: { in: disposableIds } },
      });
      await tx.metricsActorExclusion.deleteMany({ where: { actorId: { in: disposableIds } } });
      const deletedActors = await tx.actor.deleteMany({
        where: { id: { in: disposableIds } },
      });

      return {
        expiredDisposableActorsRemoved: deletedActors.count,
        importedSourceActorsPreserved: importedSourceCount,
        attemptsRemoved: deletedAttempts.count,
        eventsRemoved: deletedEvents.count,
      };
    });
  }
}
