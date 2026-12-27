import { Skeleton } from '@/components/ui/skeleton';

export default function LoadingPage() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
    >
      <span className="sr-only">Carregando interface da Orbyze...</span>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        <Skeleton className="h-[340px] rounded-2xl lg:col-span-7" />
        <Skeleton className="h-[340px] rounded-2xl lg:col-span-5" />
      </div>
      <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
    </div>
  );
}
