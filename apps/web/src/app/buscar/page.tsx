import type { Metadata } from 'next';
import { AppShell } from '@/components/orbyze/AppShell';
import { UnifiedSearchView } from '@/components/orbyze/UnifiedSearchView';
import { fetchUnifiedSearch } from '@/lib/api-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Buscar na Orbyze',
  description:
    'Busca unificada em artigos do Radar, conceitos do Atlas, guias da Academy e ferramentas publicadas.',
  alternates: {
    canonical: '/buscar',
  },
};

function normalizeType(raw?: string): 'all' | 'article' | 'concept' | 'guide' | 'tool' {
  if (raw === 'article' || raw === 'concept' || raw === 'guide' || raw === 'tool') {
    return raw;
  }
  return 'all';
}

export default async function BuscarPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; cursor?: string }>;
}) {
  const params = await searchParams;
  const q = (params.q ?? '').slice(0, 100);
  const type = normalizeType(params.type);
  const cursor = params.cursor ?? null;

  let initialData: {
    items: import('@orbyze/contracts').UnifiedSearchItem[];
    nextCursor: string | null;
  } = {
    items: [],
    nextCursor: null,
  };
  let initialError: string | null = null;

  if (q.trim().length > 0) {
    try {
      const { result } = await fetchUnifiedSearch({
        q: q.trim(),
        type,
        cursor: cursor ?? undefined,
      });
      if (result.ok) {
        initialData = result.data;
      } else {
        initialError = 'Não foi possível consultar a busca agora.';
      }
    } catch {
      initialError = 'Serviço de busca temporariamente indisponível.';
    }
  }

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-4xl">
        <header className="mb-6">
          <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
            Busca unificada
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#000000] sm:text-4xl">
            Encontre artigos, conceitos, guias e ferramentas
          </h1>
        </header>

        <UnifiedSearchView
          initialQuery={q}
          initialType={type}
          initialCursor={cursor}
          initialData={initialData}
          initialError={initialError}
        />
      </div>
    </AppShell>
  );
}
