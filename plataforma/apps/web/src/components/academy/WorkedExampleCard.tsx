import type { GuideLesson } from '@orbyze/contracts';

type WorkedExample = NonNullable<GuideLesson['workedExample']>;

export interface WorkedExampleCardProps {
  example: WorkedExample;
}

export function WorkedExampleCard({ example }: WorkedExampleCardProps) {
  return (
    <section
      aria-label="Exemplo resolvido passo a passo"
      className="rounded-2xl border-2 border-[#000000] bg-[#FFFFFF] p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono-label text-xs font-bold uppercase tracking-wider text-[#595959]">
          EXEMPLO RESOLVIDO PASSO A PASSO
        </p>
        <span className="font-mono-label text-xs text-[#595959]">{example.scenario}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-4">
          <p className="font-mono-label text-[11px] font-bold uppercase tracking-wider text-[#595959]">
            1. Fonte original
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#000000]">{example.sourceText}</p>
        </div>

        <div className="rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] p-4">
          <p className="font-mono-label text-[11px] font-bold uppercase tracking-wider text-[#595959]">
            2. Rascunho com risco
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#595959]">{example.aiDraft}</p>
        </div>

        <div
          data-contrast="dark"
          className="orbyze-surface-dark rounded-xl bg-[#242424] p-4 text-[#FFFFFF]"
        >
          <p className="font-mono-label text-[11px] font-bold uppercase tracking-wider text-[#F2F2F2]/80">
            3. Saída verificada
          </p>
          <p className="mt-2 text-sm font-medium leading-relaxed text-[#FFFFFF]">
            {example.verifiedOutput}
          </p>
        </div>
      </div>

      <div className="border-t border-[#D9D9D9] pt-3">
        <p className="text-sm leading-relaxed text-[#000000]">
          <strong className="font-bold">Por que funciona:</strong> {example.whyItWorks}
        </p>
      </div>
    </section>
  );
}
