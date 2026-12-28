import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminAccessGate } from '@/components/admin/AdminAccessGate';
import { TiptapReadOnlyRenderer } from '@/components/admin/TiptapReadOnlyRenderer';
import { AppShell } from '@/components/orbyze/AppShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { fetchServerAdminContentPreview } from '@/lib/admin-editorial-helpers';
import {
  hasEditorialAccess,
  KIND_LABELS,
  PUBLIC_STATUS_LABELS,
  REVISION_STATE_LABELS,
} from '@/lib/admin-editorial-shared';
import { getServerCurrentProfile } from '@/lib/server-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Prévia Privada — Painel Editorial — Orbyze',
  robots: { index: false, follow: false },
};

export default async function AdminPreviewContentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const revisionId = typeof sp.revisionId === 'string' ? sp.revisionId : undefined;

  const profile = await getServerCurrentProfile();
  if (!hasEditorialAccess(profile)) {
    return <AdminAccessGate profile={profile} returnTo={`/admin/conteudos/${id}/previa`} />;
  }

  const preview = await fetchServerAdminContentPreview(id, revisionId);
  if (!preview) {
    notFound();
  }

  return (
    <AppShell sectionTitle="Prévia Privada" currentProfile={profile}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9D9D9] pb-4">
          <div>
            <Link
              href={`/admin/conteudos/${preview.contentId}`}
              className="font-mono-label text-xs uppercase text-[#595959] underline underline-offset-4"
            >
              ← Voltar para o editor
            </Link>
            <h1 className="mt-2 text-2xl font-bold text-[#000000]">
              Prévia privada: {preview.previewRevision.title}
            </h1>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge>{KIND_LABELS[preview.kind] ?? preview.kind}</Badge>
              <Badge variant="outline">
                Revisão v{preview.previewRevision.number} (
                {REVISION_STATE_LABELS[preview.previewRevision.editorialState] ??
                  preview.previewRevision.editorialState}
                )
              </Badge>
              <Badge variant="outline">
                Status público: {PUBLIC_STATUS_LABELS[preview.publicStatus] ?? preview.publicStatus}
              </Badge>
            </div>
          </div>
        </div>

        <Alert tone="info" title="Ambiente privado e fora de indexação">
          Esta prévia exige sessão editorial autenticada e possui diretiva <code>noindex</code> para
          não ser indexada por buscadores.
        </Alert>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-4 p-6 lg:col-span-7">
            <p className="font-mono-label text-xs uppercase text-[#595959]">
              Renderização da revisão v{preview.previewRevision.number}
            </p>
            <h2 className="text-3xl font-bold text-[#000000]">{preview.previewRevision.title}</h2>
            {preview.previewRevision.summary ? (
              <p className="text-base text-[#242424]">{preview.previewRevision.summary}</p>
            ) : null}
            <div className="border-t border-[#D9D9D9] pt-4">
              <TiptapReadOnlyRenderer document={preview.previewRevision.document} />
            </div>
          </Card>

          <Card className="space-y-4 p-6 lg:col-span-5">
            <h2 className="text-lg font-bold text-[#000000]">
              Comparação com a versão pública{' '}
              {preview.publicRevision ? `(v${preview.publicRevision.number})` : '(nenhuma)'}
            </h2>
            <div className="space-y-3">
              {preview.diffsAgainstPublic.map((diff) => (
                <div
                  key={diff.field}
                  className={`rounded-lg border p-3 text-xs ${
                    diff.changed ? 'border-[#000000] bg-[#F2F2F2]' : 'border-[#D9D9D9] bg-[#FFFFFF]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#000000]">{diff.label}</span>
                    <span className="font-mono-label uppercase text-[#595959]">
                      {diff.changed ? 'Alterado' : 'Igual'}
                    </span>
                  </div>
                  {diff.changed ? (
                    <div className="mt-2 grid gap-2">
                      <div>
                        <p className="font-mono-label text-[11px] uppercase text-[#595959]">
                          Público atual:
                        </p>
                        <p className="whitespace-pre-wrap text-[#242424]">{diff.before}</p>
                      </div>
                      <div>
                        <p className="font-mono-label text-[11px] uppercase text-[#000000]">
                          Nova revisão:
                        </p>
                        <p className="whitespace-pre-wrap font-medium text-[#000000]">
                          {diff.after}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 truncate text-[#595959]">{diff.after}</p>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
