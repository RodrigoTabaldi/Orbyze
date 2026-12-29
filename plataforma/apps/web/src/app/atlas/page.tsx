import type { Metadata } from 'next';
import { AppShell } from '@/components/orbyze/AppShell';
import { AsyncState } from '@/components/orbyze/AsyncState';
import { AtlasWorkspace } from '@/components/atlas/AtlasWorkspace';
import { fetchConceptBySlug, fetchConceptGraph } from '@/lib/api-client';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Orbyze Atlas — Mapa interativo de conceitos de IA',
  description:
    'Entenda modelo de linguagem, token, contexto, instrução, embedding e RAG em português com pré-requisitos e prática na Academy.',
};

interface AtlasPageProps {
  searchParams: Promise<{
    q?: string;
    modo?: string;
  }>;
}

export default async function AtlasIndexPage({ searchParams }: AtlasPageProps) {
  const params = await searchParams;
  const query = params.q?.trim() ?? '';
  const initialViewMode =
    params.modo === 'lista' ? 'list' : params.modo === 'mapa' ? 'map' : 'auto';

  const [profile, graphRes, defaultDetailRes] = await Promise.all([
    getServerCurrentProfile(),
    fetchConceptGraph({ view: 'graph', ...(query ? { q: query } : {}) }),
    query ? Promise.resolve(null) : fetchConceptBySlug('contexto'),
  ]);

  if (!graphRes.result.ok) {
    return (
      <AppShell sectionTitle="Atlas" currentProfile={profile}>
        <AsyncState
          status="error"
          title="Não foi possível carregar o Orbyze Atlas"
          description={graphRes.result.errorMessage}
          retryHref="/atlas"
        />
      </AppShell>
    );
  }

  const graph = graphRes.result.data;
  const targetSlug =
    (query && graph.matchedSlugs[0]) ||
    graph.nodes.find((n) => n.slug === 'contexto')?.slug ||
    graph.nodes[0]?.slug;

  if (!targetSlug) {
    return (
      <AppShell sectionTitle="Atlas" currentProfile={profile}>
        <AsyncState
          status="empty"
          title="Nenhum conceito publicado no Atlas"
          description="Os conceitos publicados aparecerão aqui após revisão editorial."
        />
      </AppShell>
    );
  }

  const detailRes =
    targetSlug === 'contexto' && defaultDetailRes
      ? defaultDetailRes
      : await fetchConceptBySlug(targetSlug);
  if (!detailRes.result.ok) {
    return (
      <AppShell sectionTitle="Atlas" currentProfile={profile}>
        <AsyncState
          status="error"
          title="Não foi possível carregar o detalhe do conceito"
          description={detailRes.result.errorMessage}
          retryHref="/atlas"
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
          Entenda como os conceitos de IA se conectam
        </h1>
        <p className="mt-2 max-w-2xl text-base text-[#595959]">
          Navegue pelos pré-requisitos e relações complementares em português e siga direto para a
          prática guiada na Academy.
        </p>
      </header>

      <AtlasWorkspace
        graph={graph}
        selectedDetail={detailRes.result.data}
        initialQuery={query}
        initialViewMode={initialViewMode}
      />
    </AppShell>
  );
}
