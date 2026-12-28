'use client';

import * as React from 'react';
import { createOrbyzePublicClient, type EstimateToolCostResponse } from '@orbyze/contracts';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatCurrencyAmount, normalizePortugueseDecimalInput } from '@/lib/tools-helpers';

export interface ToolApiCalculatorProps {
  initialCalls?: string;
  initialInputTokens?: string;
  initialOutputTokens?: string;
  initialCurrency?: 'BRL' | 'USD';
  initialInputPerMillion?: string;
  initialOutputPerMillion?: string;
  toolName?: string;
}

export function ToolApiCalculator({
  initialCalls = '10000',
  initialInputTokens = '800',
  initialOutputTokens = '200',
  initialCurrency = 'BRL',
  initialInputPerMillion = '2,00',
  initialOutputPerMillion = '8,00',
  toolName,
}: ToolApiCalculatorProps) {
  const [calls, setCalls] = React.useState(initialCalls);
  const [inputTokens, setInputTokens] = React.useState(initialInputTokens);
  const [outputTokens, setOutputTokens] = React.useState(initialOutputTokens);
  const [currency, setCurrency] = React.useState<'BRL' | 'USD'>(initialCurrency);
  const [inputPerMillion, setInputPerMillion] = React.useState(initialInputPerMillion);
  const [outputPerMillion, setOutputPerMillion] = React.useState(initialOutputPerMillion);
  const [isCalculating, setIsCalculating] = React.useState(false);
  const [result, setResult] = React.useState<EstimateToolCostResponse | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Array<{ field: string; message: string }>>(
    [],
  );

  const client = React.useMemo(() => createOrbyzePublicClient({ baseUrl: '' }), []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsCalculating(true);
    setErrorMsg(null);
    setFieldErrors([]);

    const parseIntOrRaw = (raw: string) => {
      const trimmed = raw.trim();
      return /^\d+$/.test(trimmed) ? Number(trimmed) : (trimmed as unknown as number);
    };

    const res = await client.estimateToolApiCost({
      calls: parseIntOrRaw(calls),
      inputTokens: parseIntOrRaw(inputTokens),
      outputTokens: parseIntOrRaw(outputTokens),
      currency,
      inputPerMillion: normalizePortugueseDecimalInput(inputPerMillion),
      outputPerMillion: normalizePortugueseDecimalInput(outputPerMillion),
    });

    setIsCalculating(false);
    if (!res.ok) {
      setResult(null);
      setErrorMsg(res.errorMessage);
      if (res.error?.details) {
        setFieldErrors(res.error.details);
      }
      return;
    }

    setResult(res.data);
  }

  return (
    <Card className="space-y-5 p-6" id="calculadora-api">
      <div className="space-y-1 border-b border-[#D9D9D9] pb-4">
        <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
          ORBYZE TOOLS / CALCULADORA DE CONSUMO
        </p>
        <h2 className="text-2xl font-bold text-[#000000]">
          Simular gasto mensal com API{toolName ? ` — ${toolName}` : ''}
        </h2>
        <p className="text-sm text-[#595959]">
          Simulação manual com preços informados por você — não representa cobrança nem tarifa
          oficial garantida. Valores de entrada e saída não misturam moedas.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Input
          id="calc-calls"
          label="Chamadas por mês"
          value={calls}
          onChange={(e) => setCalls(e.target.value)}
          hint="De 0 a 10.000.000"
        />
        <Input
          id="calc-in-tok"
          label="Tokens de entrada / chamada"
          value={inputTokens}
          onChange={(e) => setInputTokens(e.target.value)}
          hint="De 0 a 1.000.000"
        />
        <Input
          id="calc-out-tok"
          label="Tokens de saída / chamada"
          value={outputTokens}
          onChange={(e) => setOutputTokens(e.target.value)}
          hint="De 0 a 1.000.000"
        />

        <div>
          <label htmlFor="calc-currency" className="block text-sm font-bold text-[#000000]">
            Moeda da simulação
          </label>
          <select
            id="calc-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as 'BRL' | 'USD')}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9D9D9] bg-[#FFFFFF] px-3 text-sm text-[#000000]"
          >
            <option value="BRL">Real brasileiro (BRL)</option>
            <option value="USD">Dólar americano (USD)</option>
          </select>
        </div>

        <Input
          id="calc-in-price"
          label="Preço entrada / 1M tokens"
          value={inputPerMillion}
          onChange={(e) => setInputPerMillion(e.target.value)}
          hint="Aceita vírgula decimal (ex.: 2,00)"
        />
        <Input
          id="calc-out-price"
          label="Preço saída / 1M tokens"
          value={outputPerMillion}
          onChange={(e) => setOutputPerMillion(e.target.value)}
          hint="Até 6 casas decimais (ex.: 8,00)"
        />

        <div className="sm:col-span-2 lg:col-span-3">
          <Button type="submit" disabled={isCalculating}>
            {isCalculating ? 'Calculando...' : 'Calcular estimativa mensal'}
          </Button>
        </div>
      </form>

      {errorMsg ? (
        <Alert tone="error" title="Não foi possível calcular">
          <p>{errorMsg}</p>
          {fieldErrors.length > 0 ? (
            <ul className="mt-2 list-disc pl-5 text-xs">
              {fieldErrors.map((err, idx) => (
                <li key={`${err.field}-${idx}`}>
                  <code>{err.field}</code>: {err.message}
                </li>
              ))}
            </ul>
          ) : null}
        </Alert>
      ) : null}

      {result ? (
        <div
          className="space-y-3 rounded-xl border border-[#000000] bg-[#F2F2F2] p-5"
          aria-live="polite"
        >
          <p className="font-mono-label text-xs uppercase text-[#595959]">
            Resultado da simulação manual ({result.currency})
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-[#595959]">Custo de entrada</p>
              <p className="text-xl font-bold text-[#000000]" data-testid="calc-result-input">
                {formatCurrencyAmount(result.input, result.currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#595959]">Custo de saída</p>
              <p className="text-xl font-bold text-[#000000]" data-testid="calc-result-output">
                {formatCurrencyAmount(result.output, result.currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#595959]">Total mensal simulado</p>
              <p className="text-2xl font-bold text-[#000000]" data-testid="calc-result-total">
                {formatCurrencyAmount(result.total, result.currency)}
              </p>
            </div>
          </div>

          {result.roundingNote ? (
            <p className="text-xs text-[#242424]" data-testid="calc-rounding-note">
              {result.roundingNote} (Soma exata: {result.exactTotal} {result.currency})
            </p>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
