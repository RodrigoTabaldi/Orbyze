import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { QueryProvider } from '@/components/orbyze/QueryProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'Orbyze — Tudo sobre inteligência artificial, em um só lugar',
  description:
    'Plataforma em português que conecta notícias de IA, conceitos, guias, comparação de ferramentas e exercícios com correção.',
  icons: {
    icon: '/brand/Orbyze_Icone.svg',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[#FFFFFF] text-[#000000] antialiased">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
