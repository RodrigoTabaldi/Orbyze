'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import type { PublishedArticleItem } from '@orbyze/contracts';
import { Button } from '@/components/ui/button';
import { ArticleCard } from './ArticleCard';
import { AsyncState } from './AsyncState';

const SAMPLE_RECOVERED_ARTICLES: readonly PublishedArticleItem[] = [
  {
    id: 'art_recovery_01',
    slug: 'como-conferir-uma-ata-com-ia',
    type: 'analysis',
    featured: true,
    title: 'Como conferir uma ata resumida por IA sem inventar prazos',
    summary:
      'Roteiro objetivo para checar responsáveis, datas e entregas no texto original antes do envio.',
    topic: 'trabalho',
    readingMinutes: 3,
    eventDate: null,
    publishedAt: '2026-01-12T12:00:00.000Z',
    reviewedAt: null,
  },
  {
    id: 'art_recovery_02',
    slug: 'o-que-muda-com-busca-por-fontes',
    type: 'analysis',
    featured: false,
    title: 'O que muda quando o assistente busca fontes antes de responder',
    summary:
      'Veja como exigir trechos citados ajuda a verificar conceitos e detectar lacunas na base.',
    topic: 'estudos',
    readingMinutes: 3,
    eventDate: null,
    publishedAt: '2026-01-11T12:00:00.000Z',
    reviewedAt: '2026-01-12T15:00:00.000Z',
  },
];

export interface RecoverySimulatorProps {
  /** Duração (ms) da espera lenta na primeira tentativa antes de falhar */
  slowDelayMs?: number;
  /** Duração (ms) do retry bem-sucedido */
  recoveryDelayMs?: number;
}

/**
 * Demonstração interativa com TanStack Query (caso de aceite T3):
 * provoca resposta lenta -> erro de rede -> clique em "Tentar novamente" -> recuperação
 * sem itens duplicados e removendo o alerta de erro anterior.
 */
export function RecoverySimulator({
  slowDelayMs = 450,
  recoveryDelayMs = 150,
}: RecoverySimulatorProps) {
  const [cycleId, setCycleId] = React.useState(0);
  const [failNextAttempt, setFailNextAttempt] = React.useState(false);
  const [isSlow, setIsSlow] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState<string | null>(null);
  const attemptRef = React.useRef(0);

  const query = useQuery<PublishedArticleItem[], Error>({
    queryKey: ['dev-recovery-simulator', cycleId],
    queryFn: async ({ signal }) => {
      attemptRef.current += 1;
      const shouldFail = failNextAttempt && attemptRef.current === 1;
      const delay = shouldFail ? slowDelayMs : recoveryDelayMs;

      if (shouldFail) {
        setIsSlow(true);
      }

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, delay);
        signal?.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            reject(new Error('Requisição cancelada.'));
          },
          { once: true },
        );
      });

      if (shouldFail) {
        setIsSlow(false);
        setFailNextAttempt(false);
        throw new Error('Tempo limite excedido ao consultar a lista de artigos.');
      }

      setIsSlow(false);
      setAnnouncement('Artigos carregados com sucesso após nova tentativa.');
      // Garante ausência de duplicatas por ID estável
      const deduped = new Map<string, PublishedArticleItem>();
      for (const item of SAMPLE_RECOVERED_ARTICLES) {
        deduped.set(item.id, item);
      }
      return Array.from(deduped.values());
    },
    staleTime: 0,
  });

  const triggerSlowErrorFlow = () => {
    attemptRef.current = 0;
    setAnnouncement(null);
    setFailNextAttempt(true);
    setIsSlow(true);
    setCycleId((prev) => prev + 1);
  };

  const handleRetry = () => {
    setAnnouncement(null);
    void query.refetch();
  };

  const status =
    query.isPending || (query.isFetching && !query.data && !query.isError)
      ? 'loading'
      : query.isError
        ? 'error'
        : !query.data || query.data.length === 0
          ? 'empty'
          : 'success';

  return (
    <div data-testid="t3-recovery-simulator" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
            SIMULADOR TANSTACK QUERY · CASO T3
          </p>
          <p className="mt-1 text-sm text-[#595959]">
            Provoque uma resposta lenta seguida de erro e clique em &ldquo;Tentar novamente&rdquo;
            para validar recuperação limpa sem duplicatas.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={triggerSlowErrorFlow}
          disabled={query.isFetching}
        >
          Simular resposta lenta e erro
        </Button>
      </div>

      <AsyncState
        status={status}
        isSlowConnection={isSlow}
        isRetrying={query.isFetching}
        onRetry={handleRetry}
        errorTitle="Falha temporária de rede ao buscar artigos"
        errorDescription={
          query.error?.message ?? 'Não foi possível concluir a leitura. Tente novamente.'
        }
        skeletonCount={2}
        skeletonHeightClass="h-12"
        statusAnnouncement={announcement}
      >
        <ul data-testid="t3-articles-list" className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(query.data ?? []).map((article) => (
            <li key={article.id}>
              <ArticleCard article={article} href={`/dev/artigos?topic=${article.topic ?? ''}`} />
            </li>
          ))}
        </ul>
      </AsyncState>
    </div>
  );
}
