import { ApiDomainError } from '../../../common/api-error.js';
import type { GuideDetail } from '../domain/guide.entity.js';
import type { GuideReader } from './guide-reader.port.js';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class GetPublishedGuideBySlug {
  constructor(private readonly reader: GuideReader) {}

  async execute(rawSlug: string): Promise<GuideDetail> {
    const slug = rawSlug.trim().toLowerCase();
    if (!slug || slug.length > 160 || !SLUG_PATTERN.test(slug)) {
      throw new ApiDomainError({
        code: 'GUIDE_NOT_FOUND',
        message: 'Guia não encontrado ou ainda não publicado.',
        statusCode: 404,
      });
    }

    const guide = await this.reader.findPublishedDetailBySlug(slug);
    if (!guide) {
      throw new ApiDomainError({
        code: 'GUIDE_NOT_FOUND',
        message: 'Guia não encontrado ou ainda não publicado.',
        statusCode: 404,
      });
    }

    return guide;
  }
}
