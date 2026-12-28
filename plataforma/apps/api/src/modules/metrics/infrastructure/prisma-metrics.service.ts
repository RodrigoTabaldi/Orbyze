import { Inject, Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaReadService } from '../../../database/prisma.service.js';
import {
  pilotRates,
  publicTopics,
  weeklyPeople,
  type PilotInput,
} from '../domain/pilot-calculations.js';

const DAY = 86_400_000;
export const METRICS_TIME_ZONE = Symbol('METRICS_TIME_ZONE');

function localParts(date: Date, zone: string): Record<string, number> {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(
    parts.filter((p) => p.type !== 'literal').map((p) => [p.type, Number(p.value)]),
  );
}
function midnightUtc(localDate: Date, zone: string): Date {
  const target = localDate.getTime();
  let guess = target;
  for (let i = 0; i < 4; i++) {
    const p = localParts(new Date(guess), zone);
    const represented = Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
    guess += target - represented;
  }
  return new Date(guess);
}
export function pilotWeeks(now: Date, zone: string): { start: Date; end: Date }[] {
  const p = localParts(now, zone);
  const today = new Date(Date.UTC(p.year!, p.month! - 1, p.day!));
  const monday = today.getTime() - ((today.getUTCDay() + 6) % 7) * DAY;
  return Array.from({ length: 4 }, (_, index) => ({
    start: midnightUtc(new Date(monday - (3 - index) * 7 * DAY), zone),
    end: index === 3 ? now : midnightUtc(new Date(monday - (2 - index) * 7 * DAY), zone),
  }));
}

@Injectable()
export class PrismaMetricsService {
  constructor(
    @Inject(PrismaReadService) private readonly prisma: PrismaReadService,
    @Inject(METRICS_TIME_ZONE) private readonly timeZone: string,
  ) {
    new Intl.DateTimeFormat('en', { timeZone });
  }

  private async load(now: Date): Promise<{ input: PilotInput; topics: Map<string, string> }> {
    const [starts, attempts, imports, links, exclusions, staff, topics] =
      await this.prisma.$transaction(
        async (tx) =>
          Promise.all([
            tx.learningEvent.findMany({
              where: {
                eventType: 'exercise_started',
                occurredAt: { lt: now },
                guideId: { not: null },
              },
              select: {
                id: true,
                actorId: true,
                guideId: true,
                exerciseContentId: true,
                exerciseRevisionId: true,
                occurredAt: true,
              },
            }),
            tx.attempt.findMany({
              where: { createdAt: { lt: now } },
              select: {
                id: true,
                actorId: true,
                exerciseContentId: true,
                exerciseRevisionId: true,
                createdAt: true,
                isCorrect: true,
                exerciseContent: { select: { topicId: true } },
                learningEvents: {
                  where: { eventType: 'attempt_submitted' },
                  select: { guideId: true, guidePosition: true, topicId: true },
                  take: 1,
                },
              },
            }),
            tx.visitorImport.findMany({ select: { sourceActorId: true, targetActorId: true } }),
            tx.guideExercise.findMany({
              select: {
                exerciseContentId: true,
                exerciseRevisionId: true,
                position: true,
                guideRevision: {
                  select: {
                    revision: { select: { contentId: true, createdAt: true, number: true } },
                  },
                },
              },
            }),
            tx.$queryRaw<{ actor_id: string }[]>`SELECT actor_id FROM metrics_actor_exclusions`,
            tx.actor.findMany({
              where: {
                user: {
                  is: {
                    OR: [
                      { role: { in: [UserRole.EDITOR, UserRole.ADMIN] } },
                      { roles: { some: { role: { in: [UserRole.EDITOR, UserRole.ADMIN] } } } },
                    ],
                  },
                },
              },
              select: { id: true },
            }),
            tx.topic.findMany({ select: { id: true, name: true } }),
          ]),
        { isolationLevel: 'RepeatableRead' },
      );
    const importMap = Object.fromEntries(
      imports.map((row) => [row.sourceActorId, row.targetActorId]),
    );
    const resolve = (id: string) => {
      const seen = new Set<string>();
      while (importMap[id]) {
        if (seen.has(id)) throw new Error('Ciclo de importação');
        seen.add(id);
        id = importMap[id]!;
      }
      return id;
    };
    const excluded = new Set(
      [...exclusions.map((row) => row.actor_id), ...staff.map((row) => row.id)].map(resolve),
    );
    const eligible = (id: string) => !excluded.has(resolve(id));
    const findLink = (exerciseId: string, revisionId: string, guideId: string | null, at: Date) =>
      links
        .filter(
          (link) =>
            link.exerciseContentId === exerciseId &&
            link.exerciseRevisionId === revisionId &&
            (!guideId || link.guideRevision.revision.contentId === guideId) &&
            link.guideRevision.revision.createdAt <= at,
        )
        .sort(
          (a, b) =>
            b.guideRevision.revision.createdAt.getTime() -
              a.guideRevision.revision.createdAt.getTime() ||
            b.guideRevision.revision.number - a.guideRevision.revision.number,
        )[0];
    const normalizedStarts = starts
      .filter((row) => eligible(row.actorId))
      .map((row) => ({
        id: row.id,
        actorId: row.actorId,
        guideId: row.guideId!,
        exerciseId: row.exerciseContentId,
        at: row.occurredAt,
      }));
    const normalizedAttempts = attempts
      .filter((row) => eligible(row.actorId))
      .map((row) => {
        const event = row.learningEvents[0];
        const link = findLink(
          row.exerciseContentId,
          row.exerciseRevisionId,
          event?.guideId ?? null,
          row.createdAt,
        );
        return {
          id: row.id,
          actorId: row.actorId,
          guideId: event?.guideId ?? link?.guideRevision.revision.contentId ?? '',
          exerciseId: row.exerciseContentId,
          position: event?.guidePosition ?? link?.position ?? 0,
          topicId: event?.topicId ?? row.exerciseContent.topicId,
          correct: row.isCorrect,
          at: row.createdAt,
        };
      });
    return {
      input: { starts: normalizedStarts, attempts: normalizedAttempts, imports: importMap },
      topics: new Map(topics.map((topic) => [topic.id, topic.name])),
    };
  }

  async publicReport(now = new Date()) {
    const { input, topics } = await this.load(now);
    return {
      periodStart: new Date(now.getTime() - 30 * DAY).toISOString(),
      periodEnd: now.toISOString(),
      updatedAt: now.toISOString(),
      timeZone: this.timeZone,
      source: 'Tentativas válidas do Orbyze Labs',
      topics: publicTopics(input, now).map((row) => ({
        name: topics.get(row.topicId) ?? 'Tema',
        people: row.people,
      })),
    };
  }

  async privateReport(now = new Date()) {
    const { input } = await this.load(now);
    const weeks = pilotWeeks(now, this.timeZone);
    const weekly = weeks.map(({ start, end }) => ({
      start: start.toISOString(),
      end: end.toISOString(),
      people: weeklyPeople(input, now, start, end),
    }));
    return {
      periodStart: weeks[0]!.start.toISOString(),
      periodEnd: now.toISOString(),
      updatedAt: now.toISOString(),
      timeZone: this.timeZone,
      weekly,
      rates: pilotRates(input, now, weeks[0]!.start, now),
    };
  }
}
