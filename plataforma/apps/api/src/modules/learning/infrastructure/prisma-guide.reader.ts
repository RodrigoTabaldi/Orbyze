import { Inject, Injectable } from '@nestjs/common';
import { ContentKind, ContentStatus } from '@prisma/client';
import { PrismaReadService } from '../../../database/prisma.service.js';
import type { GuideReader } from '../application/guide-reader.port.js';
import type {
  GuideConceptLink,
  GuideDetail,
  GuideExerciseOption,
  GuideExercisePublicRef,
  GuideLesson,
  GuideReference,
  GuideRelatedLink,
  GuideSummary,
  GuideWorkedExample,
} from '../domain/guide.entity.js';

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function parseWorkedExample(value: unknown): GuideWorkedExample | null {
  const rec = asRecord(value);
  if (
    typeof rec.scenario === 'string' &&
    typeof rec.sourceText === 'string' &&
    typeof rec.aiDraft === 'string' &&
    typeof rec.verifiedOutput === 'string' &&
    typeof rec.whyItWorks === 'string'
  ) {
    return {
      scenario: rec.scenario,
      sourceText: rec.sourceText,
      aiDraft: rec.aiDraft,
      verifiedOutput: rec.verifiedOutput,
      whyItWorks: rec.whyItWorks,
    };
  }
  return null;
}

function parseExerciseOptions(value: unknown): GuideExerciseOption[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => asRecord(item))
    .filter((item) => typeof item.id === 'string' && typeof item.label === 'string')
    .map((item) => ({
      id: item.id as string,
      label: item.label as string,
    }));
}

@Injectable()
export class PrismaGuideReader implements GuideReader {
  constructor(@Inject(PrismaReadService) private readonly prisma: PrismaReadService) {}

  async findPublishedBySlug(slug: string): Promise<GuideReference | null> {
    const content = await this.prisma.content.findUnique({
      where: { kind_slug: { kind: ContentKind.GUIDE, slug } },
      select: {
        id: true,
        slug: true,
        status: true,
        publishedRevision: {
          select: { title: true },
        },
      },
    });

    if (!content || content.status !== ContentStatus.PUBLISHED || !content.publishedRevision) {
      return null;
    }

    return {
      id: content.id,
      slug: content.slug,
      title: content.publishedRevision.title,
    };
  }

  async listPublished(): Promise<GuideSummary[]> {
    const rows = await this.prisma.content.findMany({
      where: {
        kind: ContentKind.GUIDE,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
      },
      orderBy: [{ publishedAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        slug: true,
        publishedAt: true,
        topic: { select: { slug: true } },
        publishedRevision: {
          select: {
            id: true,
            number: true,
            title: true,
            summary: true,
            reviewedAt: true,
            data: true,
            guideDetail: {
              select: {
                objective: true,
                level: true,
                deliverable: true,
                estimatedMinutes: true,
                _count: {
                  select: {
                    lessons: true,
                    exercises: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const conceptSlugsSet = new Set<string>();
    const relatedGuideSlugsSet = new Set<string>();
    for (const row of rows) {
      const data = asRecord(row.publishedRevision?.data);
      for (const s of asStringArray(data.linkedConceptSlugs)) {
        conceptSlugsSet.add(s);
      }
      if (typeof data.relatedGuideSlug === 'string' && data.relatedGuideSlug.trim()) {
        relatedGuideSlugsSet.add(data.relatedGuideSlug.trim());
      }
    }

    const [conceptsBySlug, guidesBySlug] = await Promise.all([
      this.loadPublishedConceptLinks([...conceptSlugsSet]),
      this.loadPublishedGuideLinks([...relatedGuideSlugsSet]),
    ]);

    const result: GuideSummary[] = [];
    for (const row of rows) {
      const rev = row.publishedRevision;
      const detail = rev?.guideDetail;
      if (!rev || !detail) {
        continue;
      }
      const data = asRecord(rev.data);
      const linkedConcepts = asStringArray(data.linkedConceptSlugs)
        .map((s) => conceptsBySlug.get(s))
        .filter((c): c is GuideConceptLink => Boolean(c));
      const relatedSlug =
        typeof data.relatedGuideSlug === 'string' ? data.relatedGuideSlug.trim() : '';

      result.push({
        id: row.id,
        slug: row.slug,
        title: rev.title,
        summary: rev.summary,
        topic: row.topic?.slug ?? null,
        objective: detail.objective,
        audience:
          typeof data.audience === 'string' && data.audience.trim() ? data.audience : detail.level,
        prerequisite:
          typeof data.prerequisite === 'string' && data.prerequisite.trim()
            ? data.prerequisite
            : 'Leitura livre, sem pré-requisito obrigatório.',
        level: detail.level,
        deliverable: detail.deliverable,
        estimatedMinutes: detail.estimatedMinutes,
        revisionId: rev.id,
        revisionNumber: rev.number,
        publishedAt: (row.publishedAt ?? new Date()).toISOString(),
        reviewedAt: rev.reviewedAt ? rev.reviewedAt.toISOString() : null,
        lessonCount: detail._count.lessons,
        exerciseCount: detail._count.exercises,
        concepts: linkedConcepts,
        relatedGuide: relatedSlug ? (guidesBySlug.get(relatedSlug) ?? null) : null,
      });
    }

    return result;
  }

  async findPublishedDetailBySlug(slug: string): Promise<GuideDetail | null> {
    const row = await this.prisma.content.findUnique({
      where: { kind_slug: { kind: ContentKind.GUIDE, slug } },
      select: {
        id: true,
        slug: true,
        status: true,
        publishedAt: true,
        topic: { select: { slug: true } },
        publishedRevision: {
          select: {
            id: true,
            number: true,
            title: true,
            summary: true,
            reviewedAt: true,
            data: true,
            guideDetail: {
              select: {
                objective: true,
                level: true,
                deliverable: true,
                estimatedMinutes: true,
                lessons: {
                  orderBy: { position: 'asc' },
                  select: {
                    id: true,
                    position: true,
                    kind: true,
                    title: true,
                    bodyMarkdown: true,
                    workedExampleJson: true,
                    destinationContent: {
                      select: {
                        slug: true,
                        kind: true,
                        status: true,
                      },
                    },
                  },
                },
                exercises: {
                  orderBy: { position: 'asc' },
                  select: {
                    position: true,
                    exerciseContent: {
                      select: {
                        id: true,
                        slug: true,
                        status: true,
                        publishedRevision: {
                          select: {
                            id: true,
                            title: true,
                            summary: true,
                            exerciseDetail: {
                              // Projeção estritamente pública: NUNCA seleciona answerKey
                              select: {
                                revisionId: true,
                                promptMarkdown: true,
                                sourceExcerpt: true,
                                optionsJson: true,
                                hintText: true,
                                difficulty: true,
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
        },
      },
    });

    if (!row || row.status !== ContentStatus.PUBLISHED) {
      return null;
    }

    const rev = row.publishedRevision;
    const detail = rev?.guideDetail;
    if (!rev || !detail) {
      return null;
    }

    const data = asRecord(rev.data);
    const conceptSlugs = asStringArray(data.linkedConceptSlugs);
    const relatedSlug =
      typeof data.relatedGuideSlug === 'string' ? data.relatedGuideSlug.trim() : '';

    const [conceptsBySlug, guidesBySlug] = await Promise.all([
      this.loadPublishedConceptLinks(conceptSlugs),
      this.loadPublishedGuideLinks(relatedSlug ? [relatedSlug] : []),
    ]);

    const lessons: GuideLesson[] = detail.lessons.map((lesson) => ({
      id: lesson.id,
      position: lesson.position,
      kind: lesson.kind,
      title: lesson.title,
      bodyMarkdown: lesson.bodyMarkdown,
      workedExample: parseWorkedExample(lesson.workedExampleJson),
      destinationExerciseSlug:
        lesson.destinationContent &&
        lesson.destinationContent.kind === ContentKind.EXERCISE &&
        lesson.destinationContent.status === ContentStatus.PUBLISHED
          ? lesson.destinationContent.slug
          : null,
    }));

    const exercises: GuideExercisePublicRef[] = [];
    for (const link of detail.exercises) {
      const exContent = link.exerciseContent;
      if (exContent.status !== ContentStatus.PUBLISHED) {
        continue;
      }
      const exRev = exContent.publishedRevision;
      const exDetail = exRev?.exerciseDetail;
      if (!exRev || !exDetail) {
        continue;
      }
      exercises.push({
        id: exContent.id,
        revisionId: exDetail.revisionId,
        slug: exContent.slug,
        position: link.position,
        title: exRev.title,
        summary: exRev.summary,
        promptMarkdown: exDetail.promptMarkdown,
        sourceExcerpt: exDetail.sourceExcerpt,
        options: parseExerciseOptions(exDetail.optionsJson),
        hintText: exDetail.hintText,
        difficulty: exDetail.difficulty,
      });
    }

    return {
      id: row.id,
      slug: row.slug,
      title: rev.title,
      summary: rev.summary,
      topic: row.topic?.slug ?? null,
      objective: detail.objective,
      audience:
        typeof data.audience === 'string' && data.audience.trim() ? data.audience : detail.level,
      prerequisite:
        typeof data.prerequisite === 'string' && data.prerequisite.trim()
          ? data.prerequisite
          : 'Leitura livre, sem pré-requisito obrigatório.',
      level: detail.level,
      deliverable: detail.deliverable,
      estimatedMinutes: detail.estimatedMinutes,
      revisionId: rev.id,
      revisionNumber: rev.number,
      publishedAt: (row.publishedAt ?? new Date()).toISOString(),
      reviewedAt: rev.reviewedAt ? rev.reviewedAt.toISOString() : null,
      lessonCount: lessons.length,
      exerciseCount: exercises.length,
      concepts: conceptSlugs
        .map((s) => conceptsBySlug.get(s))
        .filter((c): c is GuideConceptLink => Boolean(c)),
      relatedGuide: relatedSlug ? (guidesBySlug.get(relatedSlug) ?? null) : null,
      lessons,
      exercises,
    };
  }

  private async loadPublishedConceptLinks(
    slugs: readonly string[],
  ): Promise<Map<string, GuideConceptLink>> {
    const map = new Map<string, GuideConceptLink>();
    if (slugs.length === 0) {
      return map;
    }

    const rows = await this.prisma.content.findMany({
      where: {
        kind: ContentKind.CONCEPT,
        status: ContentStatus.PUBLISHED,
        slug: { in: [...slugs] },
        publishedRevisionId: { not: null },
      },
      select: {
        slug: true,
        publishedRevision: {
          select: {
            title: true,
            summary: true,
          },
        },
      },
    });

    for (const row of rows) {
      if (row.publishedRevision) {
        map.set(row.slug, {
          slug: row.slug,
          title: row.publishedRevision.title,
          summary: row.publishedRevision.summary,
        });
      }
    }
    return map;
  }

  private async loadPublishedGuideLinks(
    slugs: readonly string[],
  ): Promise<Map<string, GuideRelatedLink>> {
    const map = new Map<string, GuideRelatedLink>();
    if (slugs.length === 0) {
      return map;
    }

    const rows = await this.prisma.content.findMany({
      where: {
        kind: ContentKind.GUIDE,
        status: ContentStatus.PUBLISHED,
        slug: { in: [...slugs] },
        publishedRevisionId: { not: null },
      },
      select: {
        slug: true,
        publishedRevision: {
          select: {
            title: true,
            summary: true,
          },
        },
      },
    });

    for (const row of rows) {
      if (row.publishedRevision) {
        map.set(row.slug, {
          slug: row.slug,
          title: row.publishedRevision.title,
          summary: row.publishedRevision.summary,
        });
      }
    }
    return map;
  }
}
