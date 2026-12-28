'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CompareToolsResponse, ToolSummary } from '@orbyze/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatToolCriterionValue } from '@/lib/tools-helpers';

export interface ToolsCompareClientProps {
  initialData: CompareToolsResponse | null;
  initialError: string | null;
  initialSlugs: string[];
  allTools: ToolSummary[];
}

export function ToolsCompareClient({
  initialData,
  initialError,
  initialSlugs,
  allTools,
}: ToolsCompareClientProps) {
  const router = useRouter();
  const [copied, setCopied] = React.useState(false);

  function updateSlugsInUrl(nextSlugs: string[]) {
    if (nextSlugs.length === 1) {
      router.push(`/tools?selected=${encodeURIComponent(nextSlugs[0]!)}`);
      return;
    }
    if (nextSlugs.length === 0) {
      router.push('/tools');
      return;
    }
    router.push(`/tools/comparar?slugs=${encodeURIComponent(nextSlugs.join(','))}`);
  }

  function handleRemoveSlug(slug: string) {
    updateSlugsInUrl(initialSlugs.filter((s) => s !== slug));
  }

  function handleMoveSlug(slug: string, direction: -1 | 1) {
    const idx = initialSlugs.indexOf(slug);
    if (idx < 0) {
      return;
    }
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= initialSlugs.length) {
      return;
    }
    const copy = [...initialSlugs];
    const temp = copy[idx]!;
    copy[idx] = copy[targetIdx]!;
    copy[targetIdx] = temp;
    updateSlugsInUrl(copy);
  }

  function handleReplaceSlug(oldSlug: string, newSlug: string) {
    if (!newSlug || initialSlugs.includes(newSlug)) {
      return;
    }
    updateSlugsInUrl(initialSlugs.map((s) => (s === oldSlug ? newSlug : s)));
  }

  async function handleCopyShareUrl() {
    const url =
      typeof window !== 'undefined'
        ? window.location.href
        : `/tools/comparar?slugs=${encodeURIComponent(initialSlugs.join(','))}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      }
      setCopied(true);
    } catch {
      setCopied(true);
    }
  }

  if (initialError || !initialData) {
    return (
      <div className="space-y-4">
        <Alert tone="error" title="Seleção inválida para comparação">
          {initialError ?? 'Informe de 2 a 4 ferramentas únicas na URL (?slugs=opcao-1,opcao-2).'}
        </Alert>
        <Link
          href={
            initialSlugs.length === 1
              ? `/tools?selected=${encodeURIComponent(initialSlugs[0]!)}`
              : '/tools'
          }
          className="inline-flex min-h-[44px] items-center rounded-full bg-[#000000] px-6 py-2 text-sm font-bold text-[#FFFFFF] hover:bg-[#242424]"
        >
          Voltar ao catálogo de ferramentas
        </Link>
      </div>
    );
  }

  const items = initialData.items;
  const availableReplacements = allTools.filter((t) => !initialSlugs.includes(t.slug));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#595959]">{initialData.editorialOriginNote}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={handleCopyShareUrl}>
            {copied ? 'Link copiado!' : 'Copiar link reproduzível'}
          </Button>
          <Link
            href={`/tools?selected=${encodeURIComponent(initialSlugs.join(','))}`}
            className="inline-flex min-h-[40px] items-center rounded-full border border-[#000000] px-4 py-1.5 text-xs font-bold text-[#000000] hover:bg-[#F2F2F2]"
          >
            Ajustar seleção no catálogo
          </Link>
        </div>
      </div>

      {initialData.unavailableSlugs.length > 0 ? (
        <Alert tone="warning" title="Item não encontrado ou arquivado">
          <p className="text-sm">
            Os identificadores abaixo não estão disponíveis no catálogo público e não foram
            substituídos automaticamente:
          </p>
          <ul className="mt-2 space-y-2">
            {initialData.unavailableSlugs.map((missing) => (
              <li key={missing} className="flex flex-wrap items-center gap-3 text-xs">
                <code className="rounded bg-[#FFFFFF] px-2 py-1 font-bold text-[#000000]">
                  {missing}
                </code>
                <Button type="button" variant="outline" onClick={() => handleRemoveSlug(missing)}>
                  Remover {missing}
                </Button>
              </li>
            ))}
          </ul>
        </Alert>
      ) : null}

      {/* Visualização em tabela acessível para telas médias/grandes */}
      <div className="hidden overflow-x-auto rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] md:block">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#D9D9D9] bg-[#F2F2F2]">
              <th
                scope="col"
                className="w-52 px-4 py-3 font-mono-label text-xs uppercase text-[#595959]"
              >
                Critério
              </th>
              {items.map((tool, index) => (
                <th key={tool.slug} scope="col" className="px-4 py-3 align-top">
                  <div className="space-y-2">
                    <p className="font-bold text-[#000000]">
                      <Link href={`/tools/${tool.slug}`} className="hover:underline">
                        {tool.name}
                      </Link>
                    </p>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMoveSlug(tool.slug, -1)}
                        className="rounded border border-[#D9D9D9] bg-[#FFFFFF] px-2 py-0.5 text-[11px] disabled:opacity-40"
                        aria-label={`Mover ${tool.name} para a esquerda`}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        disabled={index === items.length - 1}
                        onClick={() => handleMoveSlug(tool.slug, 1)}
                        className="rounded border border-[#D9D9D9] bg-[#FFFFFF] px-2 py-0.5 text-[11px] disabled:opacity-40"
                        aria-label={`Mover ${tool.name} para a direita`}
                      >
                        →
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSlug(tool.slug)}
                        className="rounded border border-[#D9D9D9] bg-[#FFFFFF] px-2 py-0.5 text-[11px] hover:bg-[#F2F2F2]"
                      >
                        Remover
                      </button>
                    </div>
                    {availableReplacements.length > 0 ? (
                      <select
                        aria-label={`Substituir ${tool.name}`}
                        defaultValue=""
                        onChange={(e) => handleReplaceSlug(tool.slug, e.target.value)}
                        className="w-full rounded border border-[#D9D9D9] bg-[#FFFFFF] px-2 py-1 text-xs font-normal"
                      >
                        <option value="">Substituir por...</option>
                        {availableReplacements.map((opt) => (
                          <option key={opt.slug} value={opt.slug}>
                            {opt.name}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D9D9D9]">
            {initialData.criteria.map((criterion) => (
              <tr key={criterion.key}>
                <th
                  scope="row"
                  className="bg-[#FAFAFA] px-4 py-3 font-medium text-[#000000] align-top"
                >
                  {criterion.label}
                </th>
                {items.map((tool) => (
                  <td
                    key={`${criterion.key}-${tool.slug}`}
                    className="px-4 py-3 text-[#242424] align-top"
                  >
                    {formatToolCriterionValue(tool, criterion.key)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Visualização móvel agrupada por critério com nomes repetidos */}
      <div className="space-y-4 md:hidden">
        {initialData.criteria.map((criterion) => (
          <Card key={`mob-${criterion.key}`} className="p-4">
            <h2 className="font-mono-label text-xs font-bold uppercase text-[#595959]">
              {criterion.label}
            </h2>
            <dl className="mt-3 space-y-2 divide-y divide-[#D9D9D9]">
              {items.map((tool) => (
                <div key={`mob-${criterion.key}-${tool.slug}`} className="pt-2 first:pt-0">
                  <dt className="text-xs font-bold text-[#000000]">{tool.name}</dt>
                  <dd className="text-sm text-[#242424]">
                    {formatToolCriterionValue(tool, criterion.key)}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}
      </div>
    </div>
  );
}
