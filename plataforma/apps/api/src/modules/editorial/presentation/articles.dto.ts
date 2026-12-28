import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ApiErrorResponseDto, ApiFieldErrorDto } from '../../../common/api-error.dto.js';
import { ARTICLE_TYPES, type ArticleType } from '../domain/article.entity.js';

export { ApiErrorResponseDto, ApiFieldErrorDto };

export class PublishedArticleItemDto {
  @ApiProperty({
    type: String,
    example: 'art_01J0000000000000000000003',
    description: 'Identificador estável e ordenável do artigo.',
  })
  id!: string;

  @ApiProperty({
    type: String,
    example: 'como-conferir-uma-ata',
    description: 'Slug único do artigo dentro do tipo ARTICLE.',
  })
  slug!: string;

  @ApiProperty({
    type: String,
    enum: [...ARTICLE_TYPES],
    example: 'analysis',
    description:
      'Tipo editorial: news (notícia), analysis (análise) ou editorial_guide (guia editorial).',
  })
  type!: ArticleType;

  @ApiProperty({
    type: Boolean,
    example: true,
    description: 'Indica se o artigo é destaque editorial na listagem do Radar.',
  })
  featured!: boolean;

  @ApiProperty({
    type: String,
    example: 'Como conferir uma ata gerada por IA sem inventar prazos',
    description: 'Título da revisão publicada vigente.',
  })
  title!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Roteiro linha a linha para validar nomes, entregas e datas contra a ata original.',
    description: 'Resumo curto da revisão publicada. Pode ser nulo quando não preenchido.',
  })
  summary!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'trabalho',
    description: 'Slug do tema associado ao artigo. Pode ser nulo quando sem tema atribuído.',
  })
  topic!: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 3,
    description: 'Tempo estimado de leitura em minutos (palavras visíveis / 200, mínimo 1).',
  })
  readingMinutes!: number | null;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'date-time',
    example: null,
    description:
      'Data original do fato (em UTC ISO-8601) para notícias; nulo quando não aplicável.',
  })
  eventDate!: string | null;

  @ApiProperty({
    type: String,
    example: '2026-01-12T12:00:00.000Z',
    format: 'date-time',
    description: 'Data e hora de publicação na Orbyze em UTC (ISO-8601 com sufixo Z).',
  })
  publishedAt!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'date-time',
    example: null,
    description: 'Data da última revisão editorial em UTC (apenas quando posterior à publicação).',
  })
  reviewedAt!: string | null;
}

export class ListPublishedArticlesResponseDto {
  @ApiProperty({
    type: () => [PublishedArticleItemDto],
    description: 'Lista ordenada de forma decrescente por (publishedAt, id).',
  })
  items!: PublishedArticleItemDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    example:
      'eyJ2IjoyLCJ0b3BpYyI6InRyYWJhbGhvIiwidHlwZSI6ImFuYWx5c2lzIiwicHVibGlzaGVkQXQiOiIyMDI2LTAxLTEyVDEyOjAwOjAwLjAwMFoiLCJpZCI6ImFydF8wMUowMDAwMDAwMDAwMDAwMDAwMDAwMDAwMyJ9',
    description:
      'Cursor opaco para buscar a próxima página com os mesmos filtros. Retorna null quando não há mais itens.',
  })
  nextCursor!: string | null;
}

export class ArticleSourceDto {
  @ApiProperty({
    type: String,
    example: 'NIST AI 600-1 — Generative Artificial Intelligence Profile',
    description: 'Rótulo descritivo da fonte externa ou documentação oficial.',
  })
  label!: string;

  @ApiProperty({
    type: String,
    example: 'https://doi.org/10.6028/NIST.AI.600-1',
    description: 'URL verificada da fonte primária.',
  })
  url!: string;

  @ApiProperty({
    type: String,
    example:
      'Define confabulação como produção de conteúdo afirmado com confiança mas sem respaldo.',
    description: 'Afirmação específica sustentada por esta referência.',
  })
  claim!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'date-time',
    example: '2024-07-26T00:00:00.000Z',
    description: 'Data original de publicação da fonte em UTC (ou null se não informada).',
  })
  publishedAt!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'date-time',
    example: '2026-12-27T00:00:00.000Z',
    description: 'Data de verificação/acesso da URL em UTC.',
  })
  accessedAt!: string | null;

  @ApiProperty({
    type: String,
    enum: ['primary', 'documentation', 'observation'],
    example: 'primary',
    description: 'Natureza da fonte: primary, documentation ou observation.',
  })
  kind!: 'primary' | 'documentation' | 'observation';
}

export class ArticleSectionsDto {
  @ApiProperty({ type: String, description: 'Seção Contexto do artigo.' })
  context!: string;

  @ApiProperty({ type: String, description: 'Seção O que mudou.' })
  change!: string;

  @ApiProperty({ type: String, description: 'Seção Efeito prático.' })
  practicalEffect!: string;

  @ApiProperty({ type: String, description: 'Seção Limites concretos.' })
  limits!: string;

  @ApiProperty({ type: String, description: 'Seção Teste sugerido.' })
  suggestedTest!: string;
}

export class ArticleRelatedLinkDto {
  @ApiProperty({ type: String, example: 'janela-de-contexto' })
  slug!: string;

  @ApiProperty({ type: String, example: 'Janela de contexto' })
  title!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Quanto texto o modelo consegue ler de uma vez.',
  })
  summary!: string | null;
}

export class ArticlePrimaryActionDto {
  @ApiProperty({ type: String, example: 'Praticar conferência de ata agora' })
  label!: string;

  @ApiProperty({ type: String, example: '/#desafio-da-semana' })
  href!: string;
}

export class PublishedArticleDetailDto extends PublishedArticleItemDto {
  @ApiProperty({ type: String, example: 'Redação Orbyze' })
  authorName!: string;

  @ApiProperty({
    type: String,
    example:
      'Resumos automáticos aceleram reuniões, mas podem cruzar prazos entre tarefas distintas. Esta análise apresenta uma verificação linha a linha baseada em critérios públicos.',
    description: 'Síntese em duas frases exibida antes do corpo.',
  })
  twoSentenceSynthesis!: string;

  @ApiProperty({ type: String, description: 'Corpo editorial completo em Markdown.' })
  bodyMarkdown!: string;

  @ApiProperty({ type: () => ArticleSectionsDto })
  sections!: ArticleSectionsDto;

  @ApiProperty({ type: () => [ArticleSourceDto] })
  sources!: ArticleSourceDto[];

  @ApiProperty({
    type: String,
    example: 'Qual erro de resumo gerado por IA já quase passou despercebido na sua equipe?',
    description: 'Pergunta de encerramento vinculada à âncora futura do Orbyze Hub.',
  })
  discussionPrompt!: string;

  @ApiProperty({ type: () => ArticlePrimaryActionDto })
  primaryAction!: ArticlePrimaryActionDto;

  @ApiPropertyOptional({
    type: () => ArticleRelatedLinkDto,
    nullable: true,
    description: 'Conceito relacionado no Atlas quando publicado (null se arquivado ou ausente).',
  })
  concept!: ArticleRelatedLinkDto | null;

  @ApiPropertyOptional({
    type: () => ArticleRelatedLinkDto,
    nullable: true,
    description: 'Guia relacionado na Academy quando publicado (null se arquivado ou ausente).',
  })
  guide!: ArticleRelatedLinkDto | null;

  @ApiProperty({
    type: Boolean,
    example: false,
    description: 'Indica se trata-se de exemplo sinalizado de demonstração/teste.',
  })
  isFictional!: boolean;
}
