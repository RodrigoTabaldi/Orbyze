import crypto from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { EditorialContentKind } from '../domain/editorial-state-machine.js';
import type { WebRevalidationPort } from '../application/editorial-admin.port.js';

export function deriveRevalidationToken(authSecret: string): string {
  return crypto
    .createHmac('sha256', authSecret)
    .update('orbyze:internal:revalidate:v1')
    .digest('hex');
}

export function buildAffectedPathsForContent(kind: EditorialContentKind, slug: string): string[] {
  const paths = new Set<string>(['/', '/dev/artigos']);
  switch (kind) {
    case 'ARTICLE':
      paths.add('/radar');
      paths.add(`/radar/${slug}`);
      break;
    case 'CONCEPT':
      paths.add('/atlas');
      paths.add(`/atlas/${slug}`);
      break;
    case 'GUIDE':
      paths.add('/academy');
      paths.add(`/academy/${slug}`);
      break;
    case 'EXERCISE':
      paths.add('/labs');
      paths.add(`/labs/${slug}`);
      paths.add('/academy');
      break;
    case 'TOOL':
      paths.add('/tools');
      paths.add(`/tools/${slug}`);
      break;
  }
  return [...paths];
}

@Injectable()
export class HttpWebRevalidationAdapter implements WebRevalidationPort {
  private readonly webBaseUrl: string;
  private readonly token: string;
  private readonly enabled: boolean;

  constructor(options: { webBaseUrl: string; authSecret: string; enabled: boolean }) {
    this.webBaseUrl = options.webBaseUrl.replace(/\/+$/, '');
    this.token = deriveRevalidationToken(options.authSecret);
    this.enabled = options.enabled;
  }

  async revalidateContent(input: {
    readonly eventId: string;
    readonly eventType: 'ContentPublished' | 'ContentArchived';
    readonly contentId: string;
    readonly kind: EditorialContentKind;
    readonly slug: string;
  }): Promise<void> {
    if (!this.enabled) {
      return;
    }

    const paths = buildAffectedPathsForContent(input.kind, input.slug);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);

    try {
      const response = await fetch(`${this.webBaseUrl}/api/internal/revalidate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-orbyze-revalidate-token': this.token,
        },
        body: JSON.stringify({
          eventId: input.eventId,
          eventType: input.eventType,
          contentId: input.contentId,
          paths,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Revalidação web respondeu com HTTP ${response.status}.`);
      }
    } finally {
      clearTimeout(timer);
    }
  }
}

export class NoopWebRevalidationAdapter implements WebRevalidationPort {
  async revalidateContent(): Promise<void> {
    // No-op para geração OpenAPI e testes unitários sem servidor web.
  }
}
