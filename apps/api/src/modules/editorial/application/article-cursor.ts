import { z } from 'zod';
import { ApiDomainError } from '../../../common/api-error.js';
import { ARTICLE_TYPES, type ArticleType } from '../domain/article.entity.js';

export const ARTICLE_CURSOR_VERSION = 2;

const articleCursorPayloadSchema = z
  .object({
    v: z.literal(ARTICLE_CURSOR_VERSION),
    topic: z.string().min(1).max(64).nullable(),
    type: z.enum(ARTICLE_TYPES).nullable(),
    publishedAt: z.string().datetime({ offset: true }),
    id: z.string().min(1).max(128),
  })
  .strict();

export type ArticleCursorPayload = z.infer<typeof articleCursorPayloadSchema>;

export function encodeArticleCursor(payload: Omit<ArticleCursorPayload, 'v'>): string {
  const canonical: ArticleCursorPayload = {
    v: ARTICLE_CURSOR_VERSION,
    topic: payload.topic,
    type: payload.type,
    publishedAt: new Date(payload.publishedAt).toISOString(),
    id: payload.id,
  };
  return Buffer.from(JSON.stringify(canonical), 'utf8').toString('base64url');
}

export function decodeArticleCursor(
  rawCursor: string,
  expectedFilters: { topic: string | null; type: ArticleType | null },
): ArticleCursorPayload {
  const trimmed = rawCursor.trim();
  if (!trimmed || trimmed.length > 512) {
    throw new ApiDomainError({
      code: 'INVALID_CURSOR',
      message: 'Cursor de paginação inválido ou expirado.',
      statusCode: 400,
      details: [{ field: 'cursor', message: 'Informe um cursor retornado pela última consulta.' }],
    });
  }

  let parsedJson: unknown;
  try {
    const decoded = Buffer.from(trimmed, 'base64url').toString('utf8');
    if (Buffer.from(decoded, 'utf8').toString('base64url') !== trimmed) {
      throw new Error('Non-canonical base64url');
    }
    parsedJson = JSON.parse(decoded);
  } catch {
    throw new ApiDomainError({
      code: 'INVALID_CURSOR',
      message: 'Cursor de paginação malformado.',
      statusCode: 400,
      details: [{ field: 'cursor', message: 'O cursor informado não pôde ser decodificado.' }],
    });
  }

  const parsed = articleCursorPayloadSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new ApiDomainError({
      code: 'INVALID_CURSOR',
      message: 'Cursor de paginação inválido ou incompatível com a versão atual.',
      statusCode: 400,
      details: [{ field: 'cursor', message: 'Estrutura do cursor inválida.' }],
    });
  }

  if (parsed.data.topic !== expectedFilters.topic || parsed.data.type !== expectedFilters.type) {
    throw new ApiDomainError({
      code: 'INVALID_CURSOR',
      message: 'O cursor não corresponde aos filtros de tema ou tipo da consulta atual.',
      statusCode: 400,
      details: [
        {
          field: 'cursor',
          message: 'Reinicie a paginação ao alterar os parâmetros topic ou type.',
        },
      ],
    });
  }

  const timestamp = Date.parse(parsed.data.publishedAt);
  if (Number.isNaN(timestamp)) {
    throw new ApiDomainError({
      code: 'INVALID_CURSOR',
      message: 'Data do cursor inválida.',
      statusCode: 400,
      details: [{ field: 'cursor', message: 'Timestamp do cursor inválido.' }],
    });
  }

  return parsed.data;
}
