import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppShell } from '@/components/orbyze/AppShell';
import { AsyncState } from '@/components/orbyze/AsyncState';
import { AtlasWorkspace } from '@/components/atlas/AtlasWorkspace';
import { fetchConceptBySlug, fetchConceptGraph } from '@/lib/api-client';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

interface AtlasSlugPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; modo?: string }>;
}

export async function generateMetadata({ params }: AtlasSlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  const detailRes = await fetchConceptBySlug(slug);
  if (!detailRes.result.ok) {
    return {
      title: 'Conceito não encontrado · Orbyze Atlas',
    };
  }
  return {
    title: `${detailRes.result.data.title} · Orbyze Atlas`,
    description: detailRes.result.data.summary,
  };
}

export default async function AtlasConceptPage({ params, searchParams }: AtlasSlugPageProps) {
  const [{ slug }, queryParams, profile] = await Promise.all([
    params,
    searchParams,
    getServerCurrentProfile(),
  ]);

  const query = queryParams.q?.trim() ?? '';
  const initialViewMode =
    queryParams.modo === 'lista' ? 'list' : queryParams.modo === 'mapa' ? 'map' : 'auto';

  const [graphRes, detailRes] = await Promise.all([
    fetchConceptGraph({ view: 'graph', ...(query ? { q: query } : {}) }),
    fetchConceptBySlug(slug),
  ]);

  if (!detailRes.result.ok) {
    if (detailRes.result.httpStatus === 404) {
      notFound();
    }
    return (
      <AppShell sectionTitle="Atlas" currentProfile={profile}>
        <AsyncState
          status="error"
          title="Não foi possível carregar este conceito"
          description={detailRes.result.errorMessage}
          retryHref={`/atlas/${encodeURIComponent(slug)}`}
        />
      </AppShell>
    );
  }

  if (!graphRes.result.ok) {
    return (
      <AppShell sectionTitle="Atlas" currentProfile={profile}>
        <AsyncState
          status="error"
          title="Não foi possível carregar o grafo de conceitos"
          description={graphRes.result.errorMessage}
          retryHref={`/atlas/${encodeURIComponent(slug)}`}
        />
      </AppShell>
    );
  }

  return (
    <AppShell sectionTitle="Atlas" currentProfile={profile}>
      <header className="mb-8">
        <p className="font-mono-label text-xs font-bold uppercase tracking-widest text-[#595959]">
          ORBYZE ATLAS · MAPA DE CONCEITOS
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#000000] sm:text-4xl">
          {detailRes.result.data.title}
        </h1>
      </header>

      <AtlasWorkspace
        graph={graphRes.result.data}
        selectedDetail={detailRes.result.data}
        initialQuery={query}
        initialViewMode={initialViewMode}
      />
    </AppShell>
  );
}
