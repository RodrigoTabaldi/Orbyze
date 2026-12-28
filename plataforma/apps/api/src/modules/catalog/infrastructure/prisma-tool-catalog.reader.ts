import { Inject, Injectable } from '@nestjs/common';
import { ContentKind, ContentStatus, type Prisma } from '@prisma/client';
import { PrismaReadService } from '../../../database/prisma.service.js';
import type { ToolCatalogReader } from '../application/tool-catalog-reader.port.js';
import { parseTriState, type ToolDetailEntity, type ToolTriState } from '../domain/tool.entity.js';

const PUBLISHED_TOOL_SELECT = {
  id: true,
  slug: true,
  topic: { select: { slug: true } },
  publishedAt: true,
  publishedRevision: {
    select: {
      id: true,
      title: true,
      summary: true,
      articleDetail: { select: { bodyMarkdown: true } },
      toolDetail: true,
    },
  },
} satisfies Prisma.ContentSelect;

type PublishedToolRow = Prisma.ContentGetPayload<{
  select: typeof PUBLISHED_TOOL_SELECT;
}>;

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function mapToolRow(row: PublishedToolRow): ToolDetailEntity | null {
  const rev = row.publishedRevision;
  const detail = rev?.toolDetail;
  if (!rev || !detail) {
    return null;
  }

  const limitsRaw = asObject(detail.limitsJson);
  const pricingRaw = asObject(detail.pricingDetailsJson);

  const limits: Record<string, string> = {};
  for (const [k, v] of Object.entries(limitsRaw)) {
    if (typeof v === 'string' && v.trim().length > 0) {
      limits[k] = v;
    }
  }

  const pricingDetails: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(pricingRaw)) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null) {
      pricingDetails[k] = v;
    }
  }

  const freeTier: ToolTriState =
    pricingRaw.freeTier !== undefined
      ? parseTriState(pricingRaw.freeTier, 'unknown')
      : detail.pricingModel === 'gratuito' || detail.pricingModel === 'freemium'
        ? 'yes'
        : detail.pricingModel === 'pago' || detail.pricingModel === 'pago-por-uso'
          ? 'no'
          : 'unknown';

  const interfacePortuguese: ToolTriState =
    limitsRaw.interfacePortuguese !== undefined
      ? parseTriState(limitsRaw.interfacePortuguese, 'unknown')
      : detail.supportsPortuguese
        ? 'yes'
        : 'no';

  const inputPortuguese: ToolTriState =
    limitsRaw.inputPortuguese !== undefined
      ? parseTriState(limitsRaw.inputPortuguese, 'unknown')
      : detail.supportsPortuguese
        ? 'yes'
        : 'no';

  const exportFormats = asStringArray(limitsRaw.exportFormats);
  const hasExportText =
    typeof limitsRaw.exportacao === 'string' && limitsRaw.exportacao.trim().length > 0;
  const exportAvailable: ToolTriState =
    limitsRaw.exportAvailable !== undefined
      ? parseTriState(limitsRaw.exportAvailable, 'unknown')
      : exportFormats.length > 0 || hasExportText
        ? 'yes'
        : 'unknown';

  const useCases = asStringArray(limitsRaw.useCases);
  const knownLimitations = asStringArray(limitsRaw.knownLimitations);
  const example = typeof limitsRaw.example === 'string' ? limitsRaw.example : null;

  return {
    id: row.id,
    slug: row.slug,
    name: rev.title,
    summary: rev.summary,
    topic: row.topic?.slug ?? null,
    vendor: detail.vendor,
    websiteUrl: detail.websiteUrl,
    pricingModel: detail.pricingModel,
    freeTier,
    interfacePortuguese,
    inputPortuguese,
    availableInBrazil: detail.availableInBrazil ? 'yes' : 'no',
    openSource: detail.openSource ? 'yes' : 'no',
    localExecution: detail.localExecution ? 'yes' : 'no',
    apiAvailable: detail.hasApi ? 'yes' : 'no',
    exportAvailable,
    exportFormats:
      exportFormats.length > 0
        ? exportFormats
        : hasExportText
          ? [String(limitsRaw.exportacao)]
          : [],
    tasks: asStringArray(detail.tasksJson),
    useCases,
    limits,
    knownLimitations:
      knownLimitations.length > 0 ? knownLimitations : Object.values(limits).slice(0, 2),
    example,
    pricingDetails,
    bodyMarkdown: rev.summary ?? '',
    lastVerifiedAt: detail.lastVerifiedAt.toISOString(),
    isFictional: detail.isFictional,
    editorialOriginNote: detail.isFictional
      ? 'Ficha de demonstração fictícia curada pela equipe editorial da Orbyze.'
      : 'Ficha editorial verificada na fonte oficial na data indicada.',
  };
}

@Injectable()
export class PrismaToolCatalogReader implements ToolCatalogReader {
  constructor(
    @Inject(PrismaReadService)
    private readonly prisma: PrismaReadService,
  ) {}

  async listAllPublished(): Promise<ToolDetailEntity[]> {
    const rows = await this.prisma.content.findMany({
      where: {
        kind: ContentKind.TOOL,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
      },
      select: PUBLISHED_TOOL_SELECT,
      orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
    });

    return rows.map(mapToolRow).filter((item): item is ToolDetailEntity => item !== null);
  }

  async findPublishedBySlug(slug: string): Promise<ToolDetailEntity | null> {
    const row = await this.prisma.content.findFirst({
      where: {
        kind: ContentKind.TOOL,
        slug,
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
      },
      select: PUBLISHED_TOOL_SELECT,
    });
    return row ? mapToolRow(row) : null;
  }

  async findPublishedBySlugs(slugs: readonly string[]): Promise<ToolDetailEntity[]> {
    if (slugs.length === 0) {
      return [];
    }
    const rows = await this.prisma.content.findMany({
      where: {
        kind: ContentKind.TOOL,
        slug: { in: [...slugs] },
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: { not: null },
      },
      select: PUBLISHED_TOOL_SELECT,
    });
    return rows.map(mapToolRow).filter((item): item is ToolDetailEntity => item !== null);
  }
}
