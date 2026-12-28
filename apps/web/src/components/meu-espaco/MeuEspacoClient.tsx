'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createOrbyzePublicClient,
  type MeuEspacoDashboardResponse,
  type MeuEspacoGuideCard,
} from '@orbyze/contracts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FavoriteGuideButton } from './FavoriteGuideButton';

interface MeuEspacoClientProps {
  initialDashboard: MeuEspacoDashboardResponse;
  isAuthenticated: boolean;
}

function formatLastActivity(iso: string | null): string {
  if (!iso) return 'Sem atividade recente';
  try {
    return (
      new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'UTC',
      }).format(new Date(iso)) + ' UTC'
    );
  } catch {
    return iso;
  }
}

function GuideProgressCard({
  card,
  isAuthenticated,
  onFavoriteChanged,
}: {
  card: MeuEspacoGuideCard;
  isAuthenticated: boolean;
  onFavoriteChanged: () => void;
}) {
  return (
    <article
      className="flex flex-col justify-between rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-5"
      data-testid={`guide-card-${card.guideSlug}`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={card.status === 'COMPLETED' ? 'solid' : 'outline'}>
              {card.percent}% concluído
            </Badge>
            {card.guideStatus === 'ARCHIVED' ? <Badge variant="outline">Arquivado</Badge> : null}
          </div>
          <span className="font-mono-label text-xs text-[#595959]">
            {card.completedCount}/{card.totalCount} práticas
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold text-[#000000]">{card.guideTitle}</h3>

        {card.archivedNotice ? (
          <p className="mt-2 rounded-lg border border-[#D9D9D9] bg-[#F7F7F7] px-3 py-2 text-xs text-[#404040]">
            {card.archivedNotice}
          </p>
        ) : null}

        <dl className="mt-3 space-y-1 text-xs text-[#595959]">
          <div>
            <dt className="inline font-semibold text-[#000000]">Última atividade: </dt>
            <dd className="inline">{formatLastActivity(card.lastActivityAt)}</dd>
          </div>
          {card.nextExerciseTitle && card.status !== 'COMPLETED' ? (
            <div>
              <dt className="inline font-semibold text-[#000000]">Próxima prática: </dt>
              <dd className="inline">{card.nextExerciseTitle}</dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button asChild size="sm">
          <Link href={card.actionHref}>{card.actionLabel}</Link>
        </Button>
        <FavoriteGuideButton
          guideSlug={card.guideSlug}
          initialFavorite={card.isFavorite}
          isAuthenticated={isAuthenticated}
          onChanged={onFavoriteChanged}
        />
      </div>
    </article>
  );
}

export function MeuEspacoClient({ initialDashboard, isAuthenticated }: MeuEspacoClientProps) {
  const router = useRouter();
  const [dashboard, setDashboard] = useState<MeuEspacoDashboardResponse>(initialDashboard);
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [deferredForSession, setDeferredForSession] = useState(false);

  async function refreshDashboard() {
    const client = createOrbyzePublicClient({ baseUrl: '' });
    const res = await client.getMeuEspacoDashboard({ credentials: 'include' });
    if (res.ok) {
      setDashboard(res.data);
    }
    router.refresh();
  }

  async function handleImportDecision(confirm: boolean) {
    if (importing) return;
    setImporting(true);
    setImportError(null);
    setImportFeedback(null);

    try {
      const client = createOrbyzePublicClient({ baseUrl: '' });
      const res = await client.executeVisitorImport(
        {
          confirm,
          previewToken: dashboard.importPreview?.previewToken ?? null,
        },
        { credentials: 'include' },
      );

      if (!res.ok) {
        setImportError(res.error?.message ?? 'Não foi possível importar o progresso.');
        return;
      }

      if (!confirm) {
        setDeferredForSession(true);
        setImportFeedback(
          'Progresso de visitante mantido separado. Você pode importar depois enquanto a sessão de visitante estiver válida.',
        );
        return;
      }

      setImportFeedback(
        `Progresso importado com sucesso (${res.data.importedAttempts} tentativa(s) incorporada(s), ${res.data.totalDistinctCompletions} prática(s) concluída(s)).`,
      );
      await refreshDashboard();
    } finally {
      setImporting(false);
    }
  }

  const showImportCard =
    isAuthenticated && dashboard.importPreview?.eligible && !deferredForSession;

  return (
    <div className="space-y-10">
      {/* Cabeçalho e resumo de totais */}
      <section className="rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono-label text-xs uppercase text-[#595959]">
              {dashboard.actorKind === 'account'
                ? 'Conta autenticada'
                : dashboard.actorKind === 'visitor'
                  ? `Visitante temporário · retenção de ${dashboard.retentionDays} dias`
                  : 'Sessão anônima'}
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#000000]">Meu espaço</h1>
            <p className="mt-2 max-w-[60ch] text-sm text-[#404040]">
              Retome guias em andamento, acesse seus favoritos e revise práticas já concluídas.
            </p>
          </div>

          {dashboard.nextActivity ? (
            <Button asChild size="lg">
              <Link href={dashboard.nextActivity.href}>{dashboard.nextActivity.label}</Link>
            </Button>
          ) : null}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#D9D9D9] p-4">
            <div className="font-mono-label text-xs uppercase text-[#595959]">Em andamento</div>
            <div className="mt-1 text-2xl font-bold text-[#000000]">
              {dashboard.totals.inProgressGuides}
            </div>
          </div>
          <div className="rounded-xl border border-[#D9D9D9] p-4">
            <div className="font-mono-label text-xs uppercase text-[#595959]">Favoritos</div>
            <div className="mt-1 text-2xl font-bold text-[#000000]">
              {dashboard.totals.favoriteGuides}
            </div>
          </div>
          <div className="rounded-xl border border-[#D9D9D9] p-4">
            <div className="font-mono-label text-xs uppercase text-[#595959]">Concluídos</div>
            <div className="mt-1 text-2xl font-bold text-[#000000]">
              {dashboard.totals.completedGuides}
            </div>
          </div>
          <div className="rounded-xl border border-[#D9D9D9] p-4">
            <div className="font-mono-label text-xs uppercase text-[#595959]">Práticas feitas</div>
            <div className="mt-1 text-2xl font-bold text-[#000000]">
              {dashboard.totals.completedExercises}/{dashboard.totals.totalExercises}
            </div>
          </div>
        </div>

        {!isAuthenticated ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D9D9D9] bg-[#F7F7F7] p-4">
            <p className="text-sm text-[#262626]">
              Progresso local fica salvo por até {dashboard.retentionDays} dias neste navegador.
              Entre na sua conta para sincronizar em outros dispositivos e favoritar guias.
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/entrar?returnUrl=/meu-espaco">Entrar para salvar na conta</Link>
            </Button>
          </div>
        ) : null}
      </section>

      {/* Prévia de importação de visitante */}
      {showImportCard && dashboard.importPreview ? (
        <section
          aria-labelledby="titulo-importar-visitante"
          className="rounded-2xl border-2 border-[#000000] bg-[#FFFFFF] p-6"
          data-testid="visitor-import-preview"
        >
          <p className="font-mono-label text-xs uppercase text-[#595959]">
            Progresso de visitante encontrado neste navegador
          </p>
          <h2 id="titulo-importar-visitante" className="mt-2 text-xl font-bold text-[#000000]">
            Importar progresso para {dashboard.importPreview.targetAccountMasked}?
          </h2>
          <p className="mt-2 text-sm text-[#404040]">
            Encontramos {dashboard.importPreview.uniqueExercises} atividade(s) única(s) e{' '}
            {dashboard.importPreview.totalAttempts} tentativa(s). Dados de visitante sem conta são
            retidos por até {dashboard.importPreview.retentionDays} dias.
          </p>

          <ul className="mt-4 space-y-2 text-sm text-[#000000]">
            {dashboard.importPreview.guides.map((g) => (
              <li
                key={g.guideId}
                className="flex flex-wrap items-center justify-between rounded-lg border border-[#D9D9D9] px-3 py-2"
              >
                <span className="font-medium">{g.guideTitle}</span>
                <span className="font-mono-label text-xs text-[#595959]">
                  {g.uniqueExercises} exercício(s) · {g.attemptCount} tentativa(s)
                </span>
              </li>
            ))}
          </ul>

          {importError ? (
            <p className="mt-3 text-sm font-medium text-[#B91C1C]">{importError}</p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              disabled={importing}
              onClick={() => handleImportDecision(true)}
              data-testid="confirm-import-btn"
            >
              {importing ? 'Importando...' : 'Importar progresso'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={importing}
              onClick={() => handleImportDecision(false)}
              data-testid="defer-import-btn"
            >
              Agora não
            </Button>
          </div>
        </section>
      ) : null}

      {importFeedback ? (
        <div
          className="rounded-xl border border-[#000000] bg-[#F7F7F7] px-4 py-3 text-sm font-medium text-[#000000]"
          data-testid="import-feedback"
        >
          {importFeedback}
        </div>
      ) : null}

      {/* Bloco 1: Continuar */}
      <section aria-labelledby="bloco-continuar" data-testid="section-continuar">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="bloco-continuar" className="text-2xl font-bold text-[#000000]">
            Continuar
          </h2>
          <span className="font-mono-label text-xs text-[#595959]">
            {dashboard.continueGuides.length} guia(s)
          </span>
        </div>
        {dashboard.continueGuides.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D9D9D9] p-6 text-sm text-[#595959]">
            Nenhum guia em andamento no momento.{' '}
            <Link href="/academy" className="font-semibold text-[#000000] underline">
              Explorar Academy
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {dashboard.continueGuides.map((card) => (
              <GuideProgressCard
                key={card.guideId}
                card={card}
                isAuthenticated={isAuthenticated}
                onFavoriteChanged={refreshDashboard}
              />
            ))}
          </div>
        )}
      </section>

      {/* Bloco 2: Favoritos */}
      <section aria-labelledby="bloco-favoritos" data-testid="section-favoritos">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="bloco-favoritos" className="text-2xl font-bold text-[#000000]">
            Favoritos
          </h2>
          <span className="font-mono-label text-xs text-[#595959]">
            {dashboard.favoriteGuides.length} guia(s)
          </span>
        </div>
        {dashboard.favoriteGuides.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D9D9D9] p-6 text-sm text-[#595959]">
            {isAuthenticated
              ? 'Você ainda não salvou guias nos favoritos.'
              : 'Entre na sua conta para salvar seus guias favoritos.'}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {dashboard.favoriteGuides.map((card) => (
              <GuideProgressCard
                key={card.guideId}
                card={card}
                isAuthenticated={isAuthenticated}
                onFavoriteChanged={refreshDashboard}
              />
            ))}
          </div>
        )}
      </section>

      {/* Bloco 3: Concluídos */}
      <section aria-labelledby="bloco-concluidos" data-testid="section-concluidos">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="bloco-concluidos" className="text-2xl font-bold text-[#000000]">
            Concluídos
          </h2>
          <span className="font-mono-label text-xs text-[#595959]">
            {dashboard.completedGuides.length} guia(s)
          </span>
        </div>
        {dashboard.completedGuides.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D9D9D9] p-6 text-sm text-[#595959]">
            Complete todas as práticas de um guia para vê-lo aqui com acesso rápido para revisão.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {dashboard.completedGuides.map((card) => (
              <GuideProgressCard
                key={card.guideId}
                card={card}
                isAuthenticated={isAuthenticated}
                onFavoriteChanged={refreshDashboard}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
