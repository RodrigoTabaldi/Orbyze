import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';

const DEFAULT_DEV_AUTH_SECRET = 'orbyze_dev_only_secret_change_in_production_minimum_32_chars';

function deriveRevalidationToken(authSecret: string): string {
  return crypto
    .createHmac('sha256', authSecret)
    .update('orbyze:internal:revalidate:v1')
    .digest('hex');
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Rota interna consumida pelo consumidor editorial da API (`HttpWebRevalidationAdapter`)
 * ao processar eventos `ContentPublished` e `ContentArchived`.
 */
export async function POST(request: NextRequest) {
  const configuredSecret =
    process.env.AUTH_SECRET?.trim() ||
    (process.env.NODE_ENV === 'production' ? '' : DEFAULT_DEV_AUTH_SECRET);

  if (!configuredSecret) {
    return NextResponse.json(
      { code: 'REVALIDATION_DISABLED', message: 'AUTH_SECRET não configurado.' },
      { status: 503 },
    );
  }

  const providedToken = request.headers.get('x-orbyze-revalidate-token')?.trim() ?? '';
  const expectedToken = deriveRevalidationToken(configuredSecret);
  if (!providedToken || !constantTimeEquals(providedToken, expectedToken)) {
    return NextResponse.json(
      { code: 'UNAUTHORIZED', message: 'Token interno de revalidação inválido.' },
      { status: 401 },
    );
  }

  let body: { eventId?: unknown; eventType?: unknown; contentId?: unknown; paths?: unknown };
  try {
    body = (await request.json()) as {
      eventId?: unknown;
      eventType?: unknown;
      contentId?: unknown;
      paths?: unknown;
    };
  } catch {
    return NextResponse.json(
      { code: 'INVALID_BODY', message: 'Corpo JSON inválido.' },
      { status: 400 },
    );
  }

  const candidatePaths = Array.isArray(body.paths) ? body.paths : ['/'];
  const validPaths = [
    ...new Set(
      candidatePaths.filter(
        (item): item is string => typeof item === 'string' && /^\/[a-zA-Z0-9/_-]*$/.test(item),
      ),
    ),
  ];

  for (const path of validPaths) {
    revalidatePath(path);
  }

  return NextResponse.json({
    revalidated: true,
    paths: validPaths,
    eventId: typeof body.eventId === 'string' ? body.eventId : null,
    timestampUtc: new Date().toISOString(),
  });
}
