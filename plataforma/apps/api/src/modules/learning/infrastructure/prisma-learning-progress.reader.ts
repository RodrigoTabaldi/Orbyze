import { Inject, Injectable } from '@nestjs/common';
import { ActorKind } from '@prisma/client';
import { PrismaReadService } from '../../../database/prisma.service.js';
import type {
  LearningProgressReader,
  ResolvedLearningActor,
} from '../application/guide-reader.port.js';
import type { ActorAttemptSnapshot } from '../domain/guide.entity.js';

@Injectable()
export class PrismaLearningProgressReader implements LearningProgressReader {
  constructor(@Inject(PrismaReadService) private readonly prisma: PrismaReadService) {}

  async resolveActor(input: {
    userId: string | null;
    visitorTokenHash: string | null;
  }): Promise<ResolvedLearningActor | null> {
    if (input.userId) {
      const accountActor = await this.prisma.actor.findUnique({
        where: { userId: input.userId },
        select: { id: true, kind: true },
      });
      if (accountActor) {
        return {
          actorId: accountActor.id,
          actorKind: accountActor.kind === ActorKind.ACCOUNT ? 'account' : 'visitor',
        };
      }
    }

    if (input.visitorTokenHash) {
      const visitorActor = await this.prisma.actor.findUnique({
        where: { visitorTokenHash: input.visitorTokenHash },
        select: { id: true, kind: true },
      });
      if (visitorActor) {
        return {
          actorId: visitorActor.id,
          actorKind: visitorActor.kind === ActorKind.ACCOUNT ? 'account' : 'visitor',
        };
      }
    }

    return null;
  }

  async listAttemptsForExercises(
    actorId: string,
    exerciseContentIds: readonly string[],
  ): Promise<ReadonlyMap<string, readonly ActorAttemptSnapshot[]>> {
    const result = new Map<string, ActorAttemptSnapshot[]>();
    if (exerciseContentIds.length === 0) {
      return result;
    }

    const attempts = await this.prisma.attempt.findMany({
      where: {
        actorId,
        exerciseContentId: { in: [...exerciseContentIds] },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        exerciseContentId: true,
        isCorrect: true,
        feedbackSnapshot: true,
        createdAt: true,
      },
    });

    for (const row of attempts) {
      const list = result.get(row.exerciseContentId) ?? [];
      list.push({
        exerciseContentId: row.exerciseContentId,
        isCorrect: row.isCorrect,
        feedbackSnapshot: row.feedbackSnapshot,
        createdAt: row.createdAt.toISOString(),
      });
      result.set(row.exerciseContentId, list);
    }

    return result;
  }
}
