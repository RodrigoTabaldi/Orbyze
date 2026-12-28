'use client';

import * as React from 'react';
import type { ConceptDetailResponse } from '@orbyze/contracts';

type LevelKey = 'beginner' | 'pro' | 'dev';

const LEVEL_LABELS: ReadonlyArray<{ key: LevelKey; label: string }> = [
  { key: 'beginner', label: 'Iniciante' },
  { key: 'pro', label: 'Profissional' },
  { key: 'dev', label: 'Desenvolvedor' },
];

export function ConceptLevelTabs({
  definitions,
}: {
  definitions: ConceptDetailResponse['definitionsByLevel'];
}) {
  const [level, setLevel] = React.useState<LevelKey>('beginner');

  return (
    <div className="rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9D9D9] pb-3">
        <span className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
          Explicação por nível
        </span>
        <div role="tablist" aria-label="Nível da explicação" className="flex flex-wrap gap-1.5">
          {LEVEL_LABELS.map((item) => {
            const active = level === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setLevel(item.key)}
                className={
                  active
                    ? 'font-mono-label min-h-[36px] rounded-full bg-[#000000] px-3.5 text-xs font-bold text-[#FFFFFF]'
                    : 'font-mono-label min-h-[36px] rounded-full border border-[#D9D9D9] bg-[#FFFFFF] px-3.5 text-xs font-medium text-[#242424] hover:border-[#000000]'
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-base leading-relaxed text-[#000000]">{definitions[level]}</p>

      {/* Sem JS, o visitante ainda lê todas as perspectivas sem depender do estado cliente */}
      <noscript>
        <div className="mt-4 space-y-2 border-t border-[#D9D9D9] pt-3 text-sm text-[#242424]">
          <p>
            <strong>Profissional:</strong> {definitions.pro}
          </p>
          <p>
            <strong>Desenvolvedor:</strong> {definitions.dev}
          </p>
        </div>
      </noscript>
    </div>
  );
}
