import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { PublishedArticleItem } from '@orbyze/contracts';
import { AppShell } from '@/components/orbyze/AppShell';
import { AreaIcon } from '@/components/orbyze/AreaIcon';
import { ArticleCard } from '@/components/orbyze/ArticleCard';
import { AsyncState } from '@/components/orbyze/AsyncState';
import { BrandMark } from '@/components/orbyze/BrandMark';
import { ProgressSummary } from '@/components/orbyze/ProgressSummary';
import { RecoverySimulator } from '@/components/orbyze/RecoverySimulator';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ORBYZE_NAV_DESTINATIONS } from '@/lib/navigation';

export const dynamic = 'force-dynamic';

/** Título com exatos 120 caracteres para validar o caso de aceite T1 em 360px sem overflow lateral. */
const LONG_TITLE_120_CHARS =
  'Como conferir uma ata de reuniao gerada por inteligencia artificial sem inventar prazos nem trocar responsaveis no plano';

const LONG_ARTICLE_SAMPLE: PublishedArticleItem = {
  id: 'art_dev_long_120',
  slug: 'titulo-longo-120-caracteres',
  type: 'analysis',
  featured: false,
  title: LONG_TITLE_120_CHARS,
  summary:
    'Amostra de estresse tipográfico com 120 caracteres no título para comprovar ausência de rolagem horizontal em 360 px e ampliação de 200%.',
  topic: 'trabalho',
  readingMinutes: 6,
  eventDate: null,
  publishedAt: '2026-01-12T12:00:00.000Z',
  reviewedAt: null,
};

export default function DevComponentesPage() {
  const allowed =
    process.env.NODE_ENV !== 'production' || process.env.ORBYZE_SHOW_DEV_DIAGNOSTICS === 'true';

  if (!allowed) {
    notFound();
  }

  return (
    <AppShell sectionTitle="Catálogo UI" includeUpcomingNav={true}>
      <div className="space-y-12">
        {/* Cabeçalho do catálogo */}
        <section aria-labelledby="titulo-catalogo" className="border-b border-[#D9D9D9] pb-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="solid">EXCLUSIVO DE DESENVOLVIMENTO</Badge>
            <Badge variant="outline">ETAPA 06 · DESIGN SYSTEM</Badge>
          </div>
          <h1
            id="titulo-catalogo"
            className="mt-4 text-3xl font-bold leading-tight text-[#000000] sm:text-5xl"
          >
            Catálogo de componentes e estados da Orbyze
          </h1>
          <p className="orbyze-prose mt-4 text-[#595959]">
            Esta rota reúne todas as nove áreas no cabeçalho (incluindo o agrupamento
            &ldquo;Explorar&rdquo; em telas largas e o menu recolhível agrupado em telas estreitas),
            título longo de 120 caracteres, estados assíncronos e indicadores de progresso.
          </p>
        </section>

        {/* 1. Marca e contrastes (claro + escuro) */}
        <section aria-labelledby="sec-marca" className="space-y-4">
          <h2 id="sec-marca" className="text-2xl font-bold text-[#000000]">
            1. Marca orbital, botões e foco nos dois temas de contraste
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card surface="white">
              <CardHeader>
                <p className="font-mono-label text-xs uppercase text-[#595959]">TEMA CLARO</p>
                <CardTitle>Superfície branca (#FFFFFF / #000000)</CardTitle>
                <CardDescription>
                  Contraste 21:1 para texto principal e foco visível em preto.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-6">
                  <BrandMark variant="full" contrast="light" size="lg" />
                  <BrandMark variant="symbol" contrast="light" size="md" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary">Ação principal</Button>
                  <Button variant="outline">Secundária</Button>
                  <Button variant="secondary">Neutra</Button>
                  <Button variant="ghost">Sutil</Button>
                </div>
              </CardContent>
            </Card>

            <Card surface="dark">
              <CardHeader>
                <p className="font-mono-label text-xs uppercase text-[#F2F2F2]/75">TEMA ESCURO</p>
                <CardTitle className="text-[#FFFFFF]">
                  Superfície escura (#000000 / #FFFFFF)
                </CardTitle>
                <CardDescription className="text-[#F2F2F2]/80">
                  Contraste 15,5:1+ e anel de foco branco visível ao navegar por teclado.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-6">
                  <BrandMark variant="full" contrast="dark" size="lg" />
                  <BrandMark variant="symbol" contrast="dark" size="md" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="inverted">Testar agora</Button>
                  <Button variant="outlineDark">Explorar</Button>
                  <Button variant="ghostDark">Cancelar</Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 2. Título longo de 120 caracteres (Caso T1) + medida editorial ~70ch */}
        <section aria-labelledby="sec-t1" className="space-y-4">
          <h2 id="sec-t1" className="text-2xl font-bold text-[#000000]">
            2. Estresse tipográfico (título de 120 caracteres · T1) e leitura em 70ch
          </h2>
          <div data-testid="t1-long-title-card">
            <ArticleCard article={LONG_ARTICLE_SAMPLE} href="/dev/artigos" />
          </div>
          <p className="font-mono-label text-xs text-[#595959]">
            Comprimento do título de teste: {LONG_TITLE_120_CHARS.length} caracteres.
          </p>
          <article className="rounded-2xl border border-[#D9D9D9] bg-[#FFFFFF] p-6">
            <p className="font-mono-label text-xs uppercase text-[#595959]">
              MEDIDA EDITORIAL (~70 CARACTERES POR LINHA)
            </p>
            <p className="orbyze-prose mt-3 text-[#000000]">
              Um artigo técnico da Orbyze limita o comprimento de linha a cerca de setenta
              caracteres para manter o conforto visual em telas amplas e permitir ampliação de até
              duzentos por cento sem gerar rolagem horizontal nem sobreposição de elementos.
            </p>
          </article>
        </section>

        {/* 3. Indicadores de progresso (0 de 2, 1 de 2, 2 de 2) */}
        <section aria-labelledby="sec-progresso" className="space-y-4">
          <h2 id="sec-progresso" className="text-2xl font-bold text-[#000000]">
            3. Indicadores de progresso (0 de 2, 1 de 2 e 2 de 2)
          </h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <ProgressSummary
              trackLabel="ACADEMY / TRILHA 01"
              title="IA para estudos"
              description="Defina perguntas, localize evidências e revise conceitos."
              completed={0}
              total={2}
              nextPracticeTitle="A resposta realmente está apoiada no trecho?"
              resumeHref="/dev/artigos?topic=estudos"
            />
            <ProgressSummary
              trackLabel="ACADEMY / TRILHA 02"
              title="IA no trabalho"
              description="Transforme atas em tarefas e confira responsáveis e prazos."
              completed={1}
              total={2}
              nextPracticeTitle="Quem envia a minuta?"
              resumeHref="/dev/artigos?topic=trabalho"
            />
            <ProgressSummary
              trackLabel="ACADEMY / TRILHA 03"
              title="Desenvolvimento com IA"
              description="Integre modelos, consulte manuais e valide abstenção."
              completed={2}
              total={2}
              nextPracticeTitle="Todos os exercícios concluídos"
              resumeHref="/dev/artigos?topic=desenvolvimento"
            />
          </div>
        </section>

        {/* 4. Simulador interativo TanStack Query (Caso T3) */}
        <section
          aria-labelledby="sec-t3"
          className="rounded-2xl border-2 border-[#000000] bg-[#FFFFFF] p-6"
        >
          <h2 id="sec-t3" className="text-2xl font-bold text-[#000000]">
            4. Resposta lenta, erro e recuperação sem duplicatas (T3)
          </h2>
          <div className="mt-4">
            <RecoverySimulator slowDelayMs={400} recoveryDelayMs={150} />
          </div>
        </section>

        {/* 5. Estados assíncronos estáticos */}
        <section aria-labelledby="sec-estados" className="space-y-6">
          <h2 id="sec-estados" className="text-2xl font-bold text-[#000000]">
            5. Estados padronizados (vazio, erro, sessão vencida e conexão lenta)
          </h2>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-2">
              <p className="font-mono-label text-xs uppercase text-[#595959]">TEMA SEM ITENS</p>
              <AsyncState
                status="empty"
                emptyTitle="Nenhum artigo em robótica"
                emptyDescription="Ainda não publicamos análises neste tema durante o piloto. Experimente Trabalho, Estudos ou Desenvolvimento."
                emptyAction={
                  <Button asChild variant="outline" size="sm">
                    <Link href="/">Voltar para todos os temas</Link>
                  </Button>
                }
              />
            </div>

            <div className="space-y-2">
              <p className="font-mono-label text-xs uppercase text-[#595959]">ERRO DE REDE</p>
              <AsyncState
                status="error"
                errorTitle="Não foi possível conectar ao servidor da Orbyze"
                errorDescription="A resposta expirou após 2 segundos. Nenhum dado foi perdido."
              />
            </div>

            <div className="space-y-2">
              <p className="font-mono-label text-xs uppercase text-[#595959]">SESSÃO VENCIDA</p>
              <AsyncState status="sessionExpired" sessionReturnTo="/dev/componentes" />
            </div>

            <div className="space-y-2">
              <p className="font-mono-label text-xs uppercase text-[#595959]">
                CONEXÃO LENTA + ESQUELETOS COM DIMENSÃO ESTÁVEL
              </p>
              <AsyncState
                status="loading"
                isSlowConnection={true}
                skeletonCount={1}
                skeletonHeightClass="h-16"
              />
            </div>
          </div>
        </section>

        {/* 6. Campos de formulário, alertas e ícones das 9 áreas */}
        <section aria-labelledby="sec-campos" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>6. Campos e validação acessível</CardTitle>
              <CardDescription>
                Rótulos nativos, dicas associadas via aria-describedby e erros com role=alert.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Tema de interesse"
                placeholder="Ex.: conferência de atas"
                hint="Usado para filtrar artigos e guias em português."
              />
              <Input
                label="E-mail da conta"
                defaultValue="email-invalido"
                error="Informe um endereço de e-mail válido."
              />
              <Alert
                tone="success"
                title="Preferências salvas"
                description="As alterações foram confirmadas sem recarregar a página."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>7. Mapa de destinos e status público</CardTitle>
              <CardDescription>
                Destinos ainda ocultos no menu público ficam visíveis apenas aqui no catálogo local.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-[#D9D9D9]">
                {ORBYZE_NAV_DESTINATIONS.map((dest) => (
                  <li key={dest.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AreaIcon area={dest.id} className="h-4 w-4 text-[#000000]" />
                      <span className="truncate text-sm font-bold text-[#000000]">
                        {dest.fullName}
                      </span>
                    </div>
                    <Badge variant={dest.publicEnabled ? 'solid' : 'subtle'}>
                      {dest.publicEnabled ? 'Público' : dest.enabledInStage}
                    </Badge>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
