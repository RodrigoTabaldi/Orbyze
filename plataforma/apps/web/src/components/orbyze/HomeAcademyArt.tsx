'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export function HomeAcademyArt() {
  const ref = useRef<HTMLAnchorElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry?.isIntersecting ?? false),
      {
        threshold: 0.25,
      },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Link
      ref={ref}
      href="/academy"
      data-visible={visible}
      className="home-academy-art mt-5 block w-full max-w-[480px]"
    >
      <Image
        src="/home/academy-orbital-transparente.png"
        alt="Livro aberto com páginas que se transformam em órbitas e pontos conectados"
        width={1774}
        height={887}
        sizes="(min-width: 1024px) 45vw, 100vw"
        className="h-auto w-full"
      />
    </Link>
  );
}
