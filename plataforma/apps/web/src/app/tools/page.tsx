import type { Metadata } from 'next';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { AppShell } from '@/components/orbyze/AppShell';
import { ToolApiCalculator } from '@/components/tools/ToolApiCalculator';
import { ToolsCatalogClient } from '@/components/tools/ToolsCatalogClient';
import { loadWebEnv } from '@/config/env';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Orbyze Tools — Catálogo, comparação e calculadora de consumo',
  description:
    'Compare ferramentas de IA por tarefa, idioma e plano gratuito, e simule o gasto mensal com API usando seus próprios preços.',
};

export default async function ToolsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const task = typeof sp.task === 'string' ? sp.task : '';
  const inputLanguage = typeof sp.inputLanguage === 'string' ? sp.inputLanguage : '';
  const free = typeof sp.free === 'string' ? sp.free : '';
  const q = typeof sp.q === 'string' ? sp.q : '';
  const selectedRaw = typeof sp.selected === 'string' ? sp.selected : '';
  const initialSelectedSlugs = selectedRaw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const env = loadWebEnv();
  const client = createOrbyzePublicClient({
    baseUrl: env.API_INTERNAL_URL,
    timeoutMs: 4000,
  });

  const [profile, toolsRes] = await Promise.all([
    getServerCurrentProfile(),
    client.listPublishedTools({
      task: task || undefined,
      inputLanguage: inputLanguage || undefined,
      free: free === 'true' ? true : undefined,
      q: q || undefined,
    }),
  ]);

  const initialTools = toolsRes.ok ? toolsRes.data.items : [];

  return (
    <AppShell sectionTitle="Tools" currentProfile={profile}>
      <div className="space-y-10">
        <header className="space-y-2 border-b border-[#D9D9D9] pb-6">
          <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
            ORBYZE TOOLS / CATÁLOGO EDITORIAL
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#000000] sm:text-4xl">
            Escolha e compare ferramentas de IA por tarefa
          </h1>
          <p className="orbyze-prose text-[#242424]">
            Fichas verificadas com separação entre interface em português, entrada em português,
            plano gratuito e disponibilidade de API. Valores marcados como demo são fictícios.
          </p>
        </header>

        <ToolsCatalogClient
          initialTools={initialTools}
          initialFilters={{ task, inputLanguage, free, q }}
          initialSelectedSlugs={initialSelectedSlugs}
        />

        <ToolApiCalculator />
      </div>
    </AppShell>
  );
}
