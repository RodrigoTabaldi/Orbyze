'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createOrbyzePublicClient } from '@orbyze/contracts';
import { Button } from '@/components/ui/button';

interface FavoriteGuideButtonProps {
  guideSlug: string;
  initialFavorite: boolean;
  isAuthenticated: boolean;
  onChanged?: (nextFavorite: boolean) => void;
}

export function FavoriteGuideButton({
  guideSlug,
  initialFavorite,
  isAuthenticated,
  onChanged,
}: FavoriteGuideButtonProps) {
  const router = useRouter();
  const [favorite, setFavorite] = useState(initialFavorite);
  const [pending, setPending] = useState(false);

  if (!isAuthenticated) {
    return null;
  }

  async function handleToggle() {
    if (pending) return;
    setPending(true);
    const nextValue = !favorite;
    try {
      const client = createOrbyzePublicClient({ baseUrl: '' });
      const res = await client.setGuideFavorite(guideSlug, nextValue, {
        credentials: 'include',
      });
      if (res.ok) {
        setFavorite(nextValue);
        onChanged?.(nextValue);
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant={favorite ? 'primary' : 'outline'}
      size="sm"
      disabled={pending}
      aria-pressed={favorite}
      onClick={handleToggle}
      data-testid={`favorite-guide-${guideSlug}`}
    >
      {pending ? 'Salvando...' : favorite ? 'Salvo nos favoritos' : 'Salvar nos favoritos'}
    </Button>
  );
}
