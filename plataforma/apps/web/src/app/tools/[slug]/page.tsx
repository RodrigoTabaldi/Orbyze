import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { AppShell } from '@/components/orbyze/AppShell';
import { ToolApiCalculator } from '@/components/tools/ToolApiCalculator';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { loadWebEnv } from '@/config/env';
import { getServerCurrentProfile } from '@/lib/server-session';
import { formatTriStateLabel } from '@/lib/tools-helpers';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug} — Orbyze Tools`,
  };
}

export default async function ToolDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const env = loadWebEnv();
  const client = createOrbyzePublicClient({
    baseUrl: env.API_INTERNAL_URL,
    timeoutMs: 4000,
  });

  const [profile, toolRes] = await Promise.all([
    getServerCurrentProfile(),
    client.getPublishedToolBySlug(slug),
  ]);

  if (!toolRes.ok) {
    notFound();
  }

  const tool = toolRes.data;
  const verifiedDate = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(tool.lastVerifiedAt));

  const rawInPrice = tool.pricingDetails?.inputPerMillionBrl;
  const rawOutPrice = tool.pricingDetails?.outputPerMillionBrl;

  return (
    <AppShell sectionTitle="Tools" currentProfile={profile}>
      <article className="space-y-8">
        <header className="space-y-3 border-b border-[#D9D9D9] pb-6">
          <Link
            href="/tools"
            className="font-mono-label text-xs uppercase text-[#595959] underline underline-offset-4"
          >
            ← Voltar ao Orbyze Tools
          </Link>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Badge>{tool.pricingModel}</Badge>
            {tool.isFictional ? <Badge variant="outline">Demo fictício</Badge> : null}
            <span className="font-mono-label text-xs text-[#595959]">
              Última verificação: {verifiedDate}
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[#000000] sm:text-4xl">
            {tool.name}
          </h1>
          <p className="text-sm text-[#595959]">Fornecedor: {tool.vendor}</p>
          {tool.summary ? <p className="orbyze-prose text-[#242424]">{tool.summary}</p> : null}

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={tool.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#000000] px-6 py-2 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
            >
              Visitar site oficial ↗
            </a>
            <Link
              href={`/tools?selected=${encodeURIComponent(tool.slug)}`}
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#000000] px-6 py-2 text-sm font-bold text-[#000000] hover:bg-[#F2F2F2]"
            >
              Comparar com outra ferramenta
            </Link>
          </div>
        </header>

        <Card className="p-6">
          <h2 className="text-lg font-bold text-[#000000]">Critérios verificados</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div>
              <dt className="text-xs text-[#595959]">Plano gratuito</dt>
              <dd className="mt-1 font-bold text-[#000000]">
                {formatTriStateLabel(tool.freeTier)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#595959]">Interface em português</dt>
              <dd className="mt-1 font-bold text-[#000000]">
                {formatTriStateLabel(tool.interfacePortuguese)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#595959]">Aceita conteúdo em português</dt>
              <dd className="mt-1 font-bold text-[#000000]">
                {formatTriStateLabel(tool.inputPortuguese)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#595959]">Disponível no Brasil</dt>
              <dd className="mt-1 font-bold text-[#000000]">
                {formatTriStateLabel(tool.availableInBrazil)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#595959]">Disponibilidade de API</dt>
              <dd className="mt-1 font-bold text-[#000000]">
                {formatTriStateLabel(tool.apiAvailable)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#595959]">Exportação</dt>
              <dd className="mt-1 font-bold text-[#000000]">
                {tool.exportAvailable === 'yes' && tool.exportFormats.length > 0
                  ? `Sim (${tool.exportFormats.join(', ')})`
                  : formatTriStateLabel(tool.exportAvailable)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#595959]">Código aberto</dt>
              <dd className="mt-1 font-bold text-[#000000]">
                {formatTriStateLabel(tool.openSource)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#595959]">Execução local</dt>
              <dd className="mt-1 font-bold text-[#000000]">
                {formatTriStateLabel(tool.localExecution)}
              </dd>
            </div>
          </dl>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-3 p-6">
            <h2 className="text-lg font-bold text-[#000000]">Tarefas e casos de uso</h2>
            <p className="font-mono-label text-xs text-[#595959]">
              Tarefas: {tool.tasks.join(' · ')}
            </p>
            {tool.useCases.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-sm text-[#242424]">
                {tool.useCases.map((uc, idx) => (
                  <li key={idx}>{uc}</li>
                ))}
              </ul>
            ) : null}
            {tool.example ? (
              <div className="rounded-lg border border-[#D9D9D9] bg-[#F2F2F2] p-3 text-xs text-[#111111]">
                <strong>Exemplo prático:</strong> {tool.example}
              </div>
            ) : null}
          </Card>

          <Card className="space-y-3 p-6">
            <h2 className="text-lg font-bold text-[#000000]">Limites e restrições conhecidas</h2>
            {tool.knownLimitations.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-sm text-[#242424]">
                {tool.knownLimitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#595959]">Nenhuma limitação adicional informada.</p>
            )}
            <p className="pt-2 text-xs text-[#595959]">{tool.editorialOriginNote}</p>
          </Card>
        </div>

        {tool.apiAvailable === 'yes' ? (
          <ToolApiCalculator
            toolName={tool.name}
            initialInputPerMillion={
              typeof rawInPrice === 'number' ? String(rawInPrice).replace('.', ',') : '2,00'
            }
            initialOutputPerMillion={
              typeof rawOutPrice === 'number' ? String(rawOutPrice).replace('.', ',') : '8,00'
            }
          />
        ) : null}
      </article>
    </AppShell>
  );
}
