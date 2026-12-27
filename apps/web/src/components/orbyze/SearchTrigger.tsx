'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getNavigationDestinations } from '@/lib/navigation';
import { cn } from '@/lib/cn';
import { AreaIcon } from './AreaIcon';

export interface SearchTriggerProps {
  /** Permite testar busca completa no catálogo local de componentes */
  includeUpcoming?: boolean;
  /** Callback opcional para capturar submissão sem navegação (ex.: testes ou filtros locais) */
  onSearchSubmit?: (query: string) => void;
  /** Rótulo compacto no cabeçalho ou com texto explícito no menu mobile */
  variant?: 'icon' | 'pill';
  className?: string;
}

export function SearchTrigger({
  includeUpcoming = false,
  onSearchSubmit,
  variant = 'icon',
  className,
}: SearchTriggerProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const destinations = React.useMemo(
    () => getNavigationDestinations({ includeUpcoming }),
    [includeUpcoming],
  );

  const filteredDestinations = React.useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return destinations;
    }
    return destinations.filter(
      (item) =>
        item.label.toLowerCase().includes(normalized) ||
        item.fullName.toLowerCase().includes(normalized) ||
        item.description.toLowerCase().includes(normalized),
    );
  }, [destinations, query]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    setOpen(false);
    if (onSearchSubmit) {
      onSearchSubmit(trimmed);
      return;
    }
    const qs = trimmed ? `?q=${encodeURIComponent(trimmed)}` : '';
    router.push(`/${qs}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          ref={triggerRef}
          variant={variant === 'pill' ? 'secondary' : 'ghost'}
          size={variant === 'pill' ? 'md' : 'icon'}
          aria-label="Abrir busca da Orbyze"
          className={cn(variant === 'pill' && 'w-full justify-start', className)}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width={20}
            height={20}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.8-3.8" />
          </svg>
          {variant === 'pill' ? <span>Buscar na Orbyze</span> : null}
        </Button>
      </DialogTrigger>

      <DialogContent
        variant="modal"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          inputRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          triggerRef.current?.focus();
        }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#D9D9D9] pb-4">
          <div>
            <DialogTitle className="text-xl font-bold text-[#000000]">Buscar na Orbyze</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-[#595959]">
              Pesquise artigos, conceitos, guias e ferramentas em português.
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label="Fechar busca">
              <span aria-hidden="true" className="text-lg font-bold">
                ×
              </span>
            </Button>
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="min-w-0 flex-1">
            <Input
              ref={inputRef}
              type="search"
              name="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              label="O que você quer entender ou praticar?"
              placeholder="Ex.: conferência de atas, busca por fontes, RAG"
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" variant="primary" className="w-full sm:w-auto">
              Buscar
            </Button>
          </div>
        </form>

        <div className="mt-6">
          <p className="font-mono-label text-xs uppercase tracking-wider text-[#595959]">
            {query.trim() ? 'Áreas correspondentes' : 'Áreas disponíveis'}
          </p>
          {filteredDestinations.length === 0 ? (
            <p className="mt-3 rounded-xl border border-[#D9D9D9] bg-[#F2F2F2] p-4 text-sm text-[#595959]">
              Nenhuma área encontrada para &ldquo;{query.trim()}&rdquo;. Tente outro termo ou
              pressione Buscar.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {filteredDestinations.map((dest) => (
                <li key={dest.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      if (dest.publicEnabled) {
                        router.push(dest.href);
                      } else if (onSearchSubmit) {
                        onSearchSubmit(dest.label);
                      }
                    }}
                    className="flex min-h-[44px] w-full items-start gap-3 rounded-xl border border-[#D9D9D9] bg-[#FFFFFF] p-3 text-left transition-colors hover:border-[#000000] hover:bg-[#F2F2F2]"
                  >
                    <AreaIcon area={dest.id} className="mt-0.5 text-[#000000]" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#000000]">{dest.fullName}</span>
                        {!dest.publicEnabled ? (
                          <span className="font-mono-label rounded bg-[#F2F2F2] px-1.5 py-0.5 text-[10px] uppercase text-[#595959]">
                            {dest.enabledInStage}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-[#595959]">{dest.description}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
