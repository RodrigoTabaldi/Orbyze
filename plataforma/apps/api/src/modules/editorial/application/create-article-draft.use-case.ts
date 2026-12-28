import { ApiDomainError } from '../../../common/api-error.js';
import type { ArticleDraftWriter, CreatedArticleDraft } from './article-draft-writer.port.js';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface CreateArticleDraftCommand {
  readonly title: unknown;
  readonly slug: unknown;
  readonly summary?: unknown;
  readonly topic?: unknown;
  readonly authorId: string;
  readonly authorName: string;
}

export class CreateArticleDraft {
  constructor(private readonly writer: ArticleDraftWriter) {}

  async execute(command: CreateArticleDraftCommand): Promise<CreatedArticleDraft> {
    const errors: Array<{ field: string; message: string }> = [];

    const title = typeof command.title === 'string' ? command.title.trim() : '';
    if (title.length < 3 || title.length > 160) {
      errors.push({
        field: 'title',
        message: 'Informe um título entre 3 e 160 caracteres.',
      });
    }

    const slug = typeof command.slug === 'string' ? command.slug.trim().toLowerCase() : '';
    if (slug.length < 2 || slug.length > 96 || !SLUG_PATTERN.test(slug)) {
      errors.push({
        field: 'slug',
        message: 'Informe um slug válido usando apenas letras minúsculas, números e hífens.',
      });
    }

    let summary: string | null = null;
    if (command.summary !== undefined && command.summary !== null) {
      if (typeof command.summary !== 'string') {
        errors.push({ field: 'summary', message: 'Resumo deve ser um texto.' });
      } else {
        const trimmed = command.summary.trim();
        if (trimmed.length > 400) {
          errors.push({
            field: 'summary',
            message: 'Resumo deve ter no máximo 400 caracteres.',
          });
        } else if (trimmed.length > 0) {
          summary = trimmed;
        }
      }
    }

    let topicSlug: string | null = null;
    if (command.topic !== undefined && command.topic !== null) {
      if (typeof command.topic !== 'string') {
        errors.push({ field: 'topic', message: 'Tema deve ser um slug válido.' });
      } else {
        const normalized = command.topic.trim().toLowerCase();
        if (normalized.length > 0) {
          if (normalized.length > 64 || !SLUG_PATTERN.test(normalized)) {
            errors.push({
              field: 'topic',
              message: 'Tema deve usar apenas letras minúsculas, números e hífens.',
            });
          } else {
            topicSlug = normalized;
          }
        }
      }
    }

    if (errors.length > 0) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Dados inválidos para criação de rascunho de artigo.',
        statusCode: 400,
        details: errors,
      });
    }

    return this.writer.createDraft({
      title,
      slug,
      summary,
      topicSlug,
      authorId: command.authorId,
      authorName: command.authorName,
    });
  }
}
