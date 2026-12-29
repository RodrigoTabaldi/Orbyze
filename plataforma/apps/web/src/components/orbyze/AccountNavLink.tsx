'use client';

import type { CurrentUserProfile } from '@orbyze/contracts';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export interface AccountNavLinkProps {
  initialProfile?: CurrentUserProfile | null;
  /** True quando o servidor já resolveu a sessão (evita fetch redundante para visitantes anônimos). */
  profileResolved?: boolean;
}

export function AccountNavLink({
  initialProfile = null,
  profileResolved = false,
}: AccountNavLinkProps) {
  const [profile, setProfile] = useState<CurrentUserProfile | null>(initialProfile);

  useEffect(() => {
    if (initialProfile) {
      setProfile(initialProfile);
      return;
    }

    if (profileResolved) {
      setProfile(null);
      return;
    }

    let active = true;
    const controller = new AbortController();

    fetch('/api/v1/me', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as CurrentUserProfile;
      })
      .then((data) => {
        if (active && data?.displayName) {
          setProfile(data);
        }
      })
      .catch(() => {
        // Visitante anônimo ou API indisponível: mantém link "Entrar".
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [initialProfile]);

  const accountHref = profile ? '/conta' : '/entrar';
  const accountLabel = profile ? profile.displayName : 'Entrar';

  return (
    <Link
      href={accountHref}
      className="hidden min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#000000] px-4 py-2 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#242424] lg:inline-flex xl:gap-2 xl:px-5"
    >
      <span className="max-w-[110px] truncate xl:max-w-[140px]">{accountLabel}</span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}
