import type { Metadata } from 'next';
import Link from 'next/link';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { AppShell } from '@/components/orbyze/AppShell';
import { ToolsCompareClient } from '@/components/tools/ToolsCompareClient';
import { loadWebEnv } from '@/config/env';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Comparar ferramentas — Orbyze Tools',
  description: 'Comparação lado a lado de ferramentas de IA pelos mesmos critérios editoriais.',
};

export default async function ToolsComparePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawSlugs = typeof sp.slugs === 'string' ? sp.slugs : '';
  const initialSlugs = rawSlugs
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const env = loadWebEnv();
  const client = createOrbyzePublicClient({
    baseUrl: env.API_INTERNAL_URL,
    timeoutMs: 4000,
  });

  const [profile, compareRes, allRes] = await Promise.all([
    getServerCurrentProfile(),
    client.comparePublishedTools(rawSlugs),
    client.listPublishedTools(),
  ]);

  return (
    <AppShell sectionTitle="Comparar" currentProfile={profile}>
      <div className="space-y-6">
        <header className="space-y-2 border-b border-[#D9D9D9] pb-5">
          <Link
            href="/tools"
            className="font-mono-label text-xs uppercase text-[#595959] underline underline-offset-4"
          >
            ← Voltar ao catálogo Tools
          </Link>
          <h1 className="text-3xl font-bold tracking-tight text-[#000000]">
            Comparador de ferramentas
          </h1>
          <p className="text-sm text-[#595959]">
            A tabela compara de 2 a 4 ferramentas únicas na ordem exata definida na URL, usando os
            mesmos critérios editoriais verificados.
          </p>
        </header>

        <ToolsCompareClient
          initialData={compareRes.ok ? compareRes.data : null}
          initialError={compareRes.ok ? null : compareRes.errorMessage}
          initialSlugs={initialSlugs}
          allTools={allRes.ok ? allRes.data.items : []}
        />
      </div>
    </AppShell>
  );
}
