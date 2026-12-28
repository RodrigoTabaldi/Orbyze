'use client';

import * as React from 'react';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export type AsyncStatus = 'loading' | 'empty' | 'error' | 'sessionExpired' | 'success';

export interface AsyncStateProps {
  status: AsyncStatus;
  /** Mensagem anunciada ao usuário quando a conexão está mais lenta que o normal */
  isSlowConnection?: boolean;
  /** Quando o usuário clica em "Tentar novamente", desabilita apenas o botão em processamento */
  isRetrying?: boolean;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  errorTitle?: string;
  errorDescription?: string;
  title?: string;
  description?: string;
  retryHref?: string;
  sessionReturnTo?: string;
  /** Quantidade de cartões-esqueleto preservando as dimensões no carregamento */
  skeletonCount?: number;
  skeletonHeightClass?: string;
  /** Mensagem anunciada em live-region ao concluir uma recuperação */
  statusAnnouncement?: string | null;
  children?: React.ReactNode;
}

/**
 * Componente padronizado para estados assíncronos da Orbyze:
 * loading (com dimensões estáveis e aviso de conexão lenta), empty, error recuperável,
 * sessão vencida e success com anúncio acessível de conclusão.
 */
export function AsyncState({
  status,
  isSlowConnection = false,
  isRetrying = false,
  onRetry,
  emptyTitle = 'Nenhum conteúdo encontrado',
  emptyDescription = 'Ainda não há itens publicados para este filtro. Tente limpar a seleção ou voltar mais tarde.',
  emptyAction,
  errorTitle = 'Não foi possível carregar este conteúdo',
  errorDescription = 'Verifique sua conexão e tente novamente. Sua navegação atual foi preservada.',
  title,
  description,
  retryHref,
  sessionReturnTo = '/',
  skeletonCount = 3,
  skeletonHeightClass = 'h-32',
  statusAnnouncement = null,
  children,
}: AsyncStateProps) {
  if (status === 'loading') {
    return (
      <div aria-busy="true" aria-live="polite" className="space-y-4">
        <span className="sr-only">Carregando conteúdo da Orbyze...</span>
        {isSlowConnection ? (
          <Alert
            tone="warning"
            title="A conexão está mais lenta do que o normal"
            description="Ainda estamos buscando os dados sem interromper sua navegação. Aguarde um instante ou tente novamente."
            action={
              onRetry ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRetry}
                  disabled={isRetrying}
                  aria-busy={isRetrying}
                >
                  {isRetrying ? 'Tentando...' : 'Tentar novamente'}
                </Button>
              ) : undefined
            }
          />
        ) : null}
        <div className="space-y-4">
          {Array.from({ length: skeletonCount }).map((_, idx) => (
            <div key={idx} className="rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-6">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="mt-3 h-6 w-3/4" />
              <Skeleton className={`mt-3 w-full ${skeletonHeightClass}`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (status === 'sessionExpired') {
    const loginUrl = `/entrar?returnTo=${encodeURIComponent(sessionReturnTo)}`;
    return (
      <Alert
        tone="warning"
        title="Sua sessão expirou"
        description="Entre novamente para continuar sincronizando seus guias salvos e seu progresso. A leitura pública continua disponível."
        action={
          <Button asChild variant="primary" size="sm">
            <Link href={loginUrl}>Entrar novamente</Link>
          </Button>
        }
      />
    );
  }

  if (status === 'error') {
    const resolvedErrorTitle = title ?? errorTitle;
    const resolvedErrorDescription = description ?? errorDescription;
    return (
      <Alert
        tone="error"
        title={resolvedErrorTitle}
        description={resolvedErrorDescription}
        action={
          onRetry ? (
            <Button
              variant="primary"
              size="sm"
              onClick={onRetry}
              disabled={isRetrying}
              aria-busy={isRetrying}
            >
              {isRetrying ? 'Tentando novamente...' : 'Tentar novamente'}
            </Button>
          ) : retryHref ? (
            <Button asChild variant="primary" size="sm">
              <Link href={retryHref}>Tentar novamente</Link>
            </Button>
          ) : undefined
        }
      />
    );
  }

  if (status === 'empty') {
    const resolvedEmptyTitle = title ?? emptyTitle;
    const resolvedEmptyDescription = description ?? emptyDescription;
    return (
      <section
        aria-label={resolvedEmptyTitle}
        className="rounded-2xl border border-[#D9D9D9] bg-[#F2F2F2] p-8 text-left"
      >
        <p className="font-mono-label text-xs uppercase tracking-widest text-[#595959]">
          LISTA VAZIA
        </p>
        <h3 className="mt-2 text-xl font-bold text-[#000000]">{resolvedEmptyTitle}</h3>
        <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-[#595959]">
          {resolvedEmptyDescription}
        </p>
        {emptyAction ? <div className="mt-5">{emptyAction}</div> : null}
      </section>
    );
  }

  return (
    <div>
      {statusAnnouncement ? (
        <div role="status" aria-live="polite" className="sr-only">
          {statusAnnouncement}
        </div>
      ) : null}
      {children}
    </div>
  );
}
