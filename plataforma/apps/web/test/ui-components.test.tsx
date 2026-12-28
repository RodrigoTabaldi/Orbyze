import * as React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArticleCard } from '@/components/orbyze/ArticleCard';
import { AsyncState } from '@/components/orbyze/AsyncState';
import { ProgressSummary } from '@/components/orbyze/ProgressSummary';
import { QueryProvider } from '@/components/orbyze/QueryProvider';
import { RecoverySimulator } from '@/components/orbyze/RecoverySimulator';
import { SearchTrigger } from '@/components/orbyze/SearchTrigger';
import { SectionNavDesktop, SectionNavMobileDrawer } from '@/components/orbyze/SectionNav';
import { ThemeToggle } from '@/components/orbyze/ThemeToggle';
import {
  ORBYZE_NAV_DESTINATIONS,
  getNavigationDestinations,
  groupDestinations,
  isActivePath,
} from '@/lib/navigation';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/',
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  cleanup();
  pushMock.mockReset();
  delete document.documentElement.dataset.theme;
  localStorage.removeItem('orbyze-theme');
});

describe('Navegação e inventário de rotas', () => {
  it('alterna o tema e guarda a preferência do visitante', async () => {
    document.documentElement.dataset.theme = 'light';
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.click(screen.getByRole('button', { name: 'Ativar modo escuro' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('orbyze-theme')).toBe('dark');
    await user.click(screen.getByRole('button', { name: 'Ativar modo claro' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('orbyze-theme')).toBe('light');
  });
  it('expõe os destinos públicos e agrupa os 10 no catálogo local', () => {
    const publicOnly = getNavigationDestinations();
    expect(publicOnly.every((d) => d.publicEnabled)).toBe(true);
    expect(publicOnly.some((d) => d.id === 'inicio')).toBe(true);
    expect(publicOnly.some((d) => d.id === 'atlas')).toBe(true);

    const all = getNavigationDestinations({ includeUpcoming: true });
    expect(all).toHaveLength(10);
    const grouped = groupDestinations(all);
    expect(grouped.map((g) => g.label)).toEqual(['Descoberta', 'Aprendizagem', 'Participação']);

    expect(isActivePath('/', '/')).toBe(true);
    expect(isActivePath('/radar', '/')).toBe(false);
    expect(isActivePath('/radar/artigo-1', '/radar')).toBe(true);
  });

  it('apresenta os seis destinos principais e mantém as demais áreas em Explorar', async () => {
    const user = userEvent.setup();
    render(<SectionNavDesktop destinations={ORBYZE_NAV_DESTINATIONS} maxInline={6} />);
    const navigation = screen.getByRole('navigation', { name: 'Navegação principal' });
    const labels = Array.from(navigation.querySelectorAll('ul a')).map((link) => link.textContent);
    expect(labels).toEqual([
      'Início',
      'Notícias',
      'Comunidade',
      'Aprender',
      'Atlas IA',
      'Artigos científicos',
    ]);
    await user.click(screen.getByRole('button', { name: 'Explorar' }));
    expect(screen.getByRole('menuitem', { name: /Orbyze Labs/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Orbyze Tools/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Orbyze Insights/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Meu espaço/ })).toBeTruthy();
  });

  it('SectionNavDesktop agrupa excedente no menu "Explorar" e fecha com Escape restaurando o foco', async () => {
    const user = userEvent.setup();
    render(
      <SectionNavDesktop
        destinations={ORBYZE_NAV_DESTINATIONS}
        maxInline={5}
        currentPathOverride="/"
      />,
    );

    const activeHome = screen.getByRole('link', { name: /Início/i });
    expect(activeHome.getAttribute('aria-current')).toBe('page');

    const exploreBtn = screen.getByRole('button', { name: /Explorar/i });
    await user.click(exploreBtn);
    expect(screen.getByRole('menu', { name: /Mais seções da Orbyze/i })).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(exploreBtn);
  });

  it('SectionNavMobileDrawer abre menu agrupado, fecha com Escape e devolve foco ao botão de abertura', async () => {
    const user = userEvent.setup();
    render(
      <SectionNavMobileDrawer
        destinations={ORBYZE_NAV_DESTINATIONS}
        accountHref="/entrar"
        accountLabel="Entrar ou criar conta"
      />,
    );

    const trigger = screen.getByRole('button', { name: /Abrir menu de navegação/i });
    await user.click(trigger);

    expect(screen.getByText('Descoberta')).toBeTruthy();
    expect(screen.getByText('Aprendizagem')).toBeTruthy();
    expect(screen.getByText('Participação')).toBeTruthy();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(document.activeElement).toBe(trigger);
  });
});

describe('ArticleCard, ProgressSummary e SearchTrigger', () => {
  it('ArticleCard renderiza metadados em UTC e link nativo sem botões aninhados', () => {
    const { container } = render(
      <ArticleCard
        article={{
          id: 'art_1',
          slug: 'atas',
          type: 'analysis',
          featured: true,
          title: 'Como conferir uma ata resumida por IA sem inventar prazos',
          summary: 'Verifique cada data na ata original.',
          topic: 'trabalho',
          readingMinutes: 4,
          eventDate: null,
          publishedAt: '2026-01-12T12:00:00.000Z',
          reviewedAt: null,
        }}
        href="/dev/artigos"
      />,
    );

    const links = container.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(container.querySelectorAll('button')).toHaveLength(0);
    expect(screen.getByText('trabalho')).toBeTruthy();
    expect(screen.getByText('4 MIN')).toBeTruthy();
  });

  it('ProgressSummary exibe 0 de 2, 1 de 2 e 2 de 2 com progressbar acessível e ação adequada', () => {
    const { rerender } = render(
      <ProgressSummary
        trackLabel="ACADEMY / TRILHA 01"
        title="IA para estudos"
        completed={0}
        total={2}
        resumeHref="/estudos"
      />,
    );
    expect(screen.getByText('0 de 2 exercícios')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Começar/i })).toBeTruthy();

    rerender(
      <ProgressSummary
        trackLabel="ACADEMY / TRILHA 02"
        title="IA no trabalho"
        completed={1}
        total={2}
        resumeHref="/trabalho"
      />,
    );
    expect(screen.getByText('1 de 2 exercícios')).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Continuar/i })).toBeTruthy();

    rerender(
      <ProgressSummary
        trackLabel="ACADEMY / TRILHA 03"
        title="Desenvolvimento com IA"
        completed={2}
        total={2}
        resumeHref="/dev"
      />,
    );
    expect(screen.getByText('2 de 2 exercícios')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Revisar/i })).toBeTruthy();
  });

  it('SearchTrigger abre diálogo, foca o campo e restaura foco ao fechar com Escape', async () => {
    const user = userEvent.setup();
    render(<SearchTrigger includeUpcoming />);

    const trigger = screen.getByRole('button', { name: /Abrir busca da Orbyze/i });
    await user.click(trigger);

    const searchInput = screen.getByRole('searchbox');
    expect(document.activeElement).toBe(searchInput);

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(document.activeElement).toBe(trigger);
  });
});

describe('AsyncState e recuperação de erro (T3)', () => {
  it('renderiza estados de lista vazia, sessão vencida e conexão lenta', () => {
    const { rerender } = render(<AsyncState status="empty" emptyTitle="Tema vazio" />);
    expect(screen.getByText('Tema vazio')).toBeTruthy();

    rerender(<AsyncState status="sessionExpired" sessionReturnTo="/dev/componentes" />);
    expect(screen.getByText('Sua sessão expirou')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Entrar novamente/i }).getAttribute('href')).toBe(
      '/entrar?returnTo=%2Fdev%2Fcomponentes',
    );

    rerender(<AsyncState status="loading" isSlowConnection skeletonCount={2} />);
    expect(screen.getByText(/conexão está mais lenta/i)).toBeTruthy();
  });

  it('T3: resposta lenta -> erro -> Tentar novamente recupera sem duplicatas e remove alerta antigo', async () => {
    const user = userEvent.setup();
    render(
      <QueryProvider>
        <RecoverySimulator slowDelayMs={60} recoveryDelayMs={30} />
      </QueryProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(2);
    });

    await user.click(screen.getByRole('button', { name: /Simular resposta lenta e erro/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expect(screen.getByText(/Falha temporária de rede/i)).toBeTruthy();

    const retryBtn = screen.getByRole('button', { name: /Tentar novamente/i });
    await user.click(retryBtn);

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getAllByRole('article')).toHaveLength(2);
    });

    const titles = screen.getAllByRole('heading', { level: 3 }).map((el) => el.textContent);
    expect(new Set(titles).size).toBe(2);
  });
});
