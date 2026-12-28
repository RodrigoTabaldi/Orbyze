'use client';

import * as React from 'react';
import Link from 'next/link';
import { createOrbyzePublicClient, type HubDiscussionSummary } from '@orbyze/contracts';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { buildHubCommentPermalink, formatUtcDateTimePtBr } from '@/lib/hub-helpers';

export interface HubDiscussionsListProps {
  readonly initialItems: HubDiscussionSummary[];
  readonly initialNextCursor: string | null;
  readonly initialError: string | null;
}

const TOPIC_LABELS: Record<string, string> = {
  trabalho: 'Trabalho',
  estudos: 'Estudos',
  desenvolvimento: 'Desenvolvimento',
};

export function HubDiscussionsList({
  initialItems,
  initialNextCursor,
  initialError,
}: HubDiscussionsListProps) {
  const client = React.useMemo(() => createOrbyzePublicClient({ baseUrl: '' }), []);

  const [items, setItems] = React.useState<HubDiscussionSummary[]>(initialItems);
  const [nextCursor, setNextCursor] = React.useState<string | null>(initialNextCursor);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(initialError);

  async function handleLoadMore() {
    if (!nextCursor) {
      return;
    }
    setIsLoadingMore(true);
    setErrorMsg(null);
    const res = await client.listHubDiscussions({ limit: 12, cursor: nextCursor });
    setIsLoadingMore(false);

    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }

    setItems((prev) => {
      const seen = new Set(prev.map((i) => i.articleId));
      const appended = res.data.items.filter((i) => !seen.has(i.articleId));
      return [...prev, ...appended];
    });
    setNextCursor(res.data.nextCursor);
  }

  async function handleRetry() {
    setErrorMsg(null);
    const res = await client.listHubDiscussions({ limit: 12 });
    if (!res.ok) {
      setErrorMsg(res.errorMessage);
      return;
    }
    setItems(res.data.items);
    setNextCursor(res.data.nextCursor);
  }

  return (
    <div className="space-y-6" data-testid="hub-discussions-list">
      {errorMsg ? (
        <Alert
          tone="error"
          title="Não foi possível carregar as discussões do Hub"
          description={errorMsg}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void handleRetry()}>
              Tentar novamente
            </Button>
          }
        />
      ) : null}

      {items.length === 0 && !errorMsg ? (
        <Card surface="mist">
          <CardHeader>
            <CardTitle>Nenhuma discussão publicada ainda</CardTitle>
            <CardDescription>
              As conversas do Hub acompanham os artigos publicados no Orbyze Radar. Explore um
              artigo para iniciar o primeiro debate.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="primary" size="sm">
              <Link href="/radar">Explorar Orbyze Radar</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Card
              key={item.articleId}
              data-testid="hub-discussion-card"
              className="flex flex-col justify-between p-6 space-y-4"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.topic ? (
                      <Badge variant="outline">{TOPIC_LABELS[item.topic] ?? item.topic}</Badge>
                    ) : null}
                    <Badge variant="mist">
                      {item.visibleCommentCount}{' '}
                      {item.visibleCommentCount === 1 ? 'comentário' : 'comentários'}
                    </Badge>
                  </div>
                  <span className="font-mono-label text-xs text-[#595959]">
                    Atividade: {formatUtcDateTimePtBr(item.lastActivityAt)} UTC
                  </span>
                </div>

                <h2 className="text-xl font-bold leading-snug text-[#000000]">
                  <Link
                    href={`/radar/${item.articleSlug}#hub-discussao`}
                    className="underline-offset-4 hover:underline"
                  >
                    {item.articleTitle}
                  </Link>
                </h2>

                {item.latestComment ? (
                  <div className="rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-3.5 space-y-1.5">
                    <p className="font-mono-label text-[11px] uppercase tracking-wider text-[#595959]">
                      Último comentário visível · {item.latestComment.authorDisplayName}
                    </p>
                    <p className="text-sm leading-relaxed text-[#242424]">
                      {item.latestComment.bodyPreview}
                    </p>
                    <div>
                      <Link
                        href={buildHubCommentPermalink(item.articleSlug, item.latestComment.id)}
                        className="text-xs font-bold text-[#000000] underline underline-offset-4"
                      >
                        Ir direto ao comentário →
                      </Link>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#595959]">
                    Ainda sem comentários nesta discussão. Abra o artigo para iniciar a conversa.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D9D9D9] pt-4">
                <Button asChild variant="outline" size="sm">
                  <Link href={`/radar/${item.articleSlug}#hub-discussao`}>Abrir conversa →</Link>
                </Button>
                <span className="font-mono-label text-[11px] text-[#595959]">
                  /{item.articleSlug}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {nextCursor ? (
        <div className="pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoadingMore}
            onClick={() => void handleLoadMore()}
          >
            {isLoadingMore ? 'Carregando mais discussões...' : 'Carregar mais discussões'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
