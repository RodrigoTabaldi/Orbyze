'use client';

import * as React from 'react';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-[760px] px-4 py-16 sm:px-6">
      <Alert
        tone="error"
        title="Algo interrompeu o carregamento desta tela"
        description="Nenhum dado público foi perdido. Você pode tentar novamente agora ou voltar para o início."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => reset()}>
              Tentar novamente
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/">Ir para o início</Link>
            </Button>
          </div>
        }
      />
    </main>
  );
}
