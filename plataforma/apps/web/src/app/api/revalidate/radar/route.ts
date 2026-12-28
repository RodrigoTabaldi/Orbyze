import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Invalidação sob demanda das rotas públicas do Orbyze Radar (/radar, /radar/[slug] e /).
 * Chamada quando um editor publica, substitui ou arquiva um artigo.
 */
export async function POST(request: NextRequest) {
  const configuredSecret = process.env.ORBYZE_REVALIDATE_SECRET?.trim();
  if (configuredSecret) {
    const provided = request.headers.get('x-orbyze-revalidate-token')?.trim();
    if (provided !== configuredSecret) {
      return NextResponse.json(
        { code: 'UNAUTHORIZED', message: 'Token de revalidação inválido.' },
        { status: 401 },
      );
    }
  } else if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { code: 'REVALIDATION_DISABLED', message: 'ORBYZE_REVALIDATE_SECRET não configurado.' },
      { status: 503 },
    );
  }

  let slug: string | null = null;
  try {
    const body = (await request.json()) as { slug?: unknown };
    if (typeof body?.slug === 'string' && /^[a-z0-9-]+$/.test(body.slug.trim())) {
      slug = body.slug.trim();
    }
  } catch {
    // Corpo vazio é aceito para revalidar apenas a listagem.
  }

  revalidatePath('/');
  revalidatePath('/radar');
  if (slug) {
    revalidatePath(`/radar/${slug}`);
  }

  return NextResponse.json({
    revalidated: true,
    paths: slug ? ['/', '/radar', `/radar/${slug}`] : ['/', '/radar'],
    timestampUtc: new Date().toISOString(),
  });
}
