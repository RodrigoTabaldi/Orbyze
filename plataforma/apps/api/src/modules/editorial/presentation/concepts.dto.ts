import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ConceptNodePositionDto {
  @ApiProperty({ type: Number, example: 320 })
  x!: number;

  @ApiProperty({ type: Number, example: 200 })
  y!: number;
}

export class ConceptGraphNodeDto {
  @ApiProperty({ type: String, example: 'cnt_con_01J0000000000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'contexto' })
  slug!: string;

  @ApiProperty({ type: String, example: 'Contexto' })
  title!: string;

  @ApiProperty({
    type: String,
    example: 'Tudo o que o modelo recebe na entrada para formular a resposta.',
  })
  summary!: string;

  @ApiProperty({ type: String, nullable: true, example: 'trabalho' })
  topic!: string | null;

  @ApiProperty({ type: [String], example: ['janela de contexto', 'context window'] })
  aliases!: string[];

  @ApiProperty({ type: [String], example: ['contexto', 'janela de contexto', 'context window'] })
  normalizedAliases!: string[];

  @ApiProperty({ type: () => ConceptNodePositionDto })
  position!: ConceptNodePositionDto;

  @ApiProperty({ type: Number, example: 1 })
  prerequisiteCount!: number;

  @ApiProperty({ type: String, nullable: true, example: 'trabalho' })
  nextGuideSlug!: string | null;

  @ApiProperty({ type: Boolean, example: true })
  hasPublishedGuide!: boolean;
}

export class ConceptGraphEdgeDto {
  @ApiProperty({ type: String, example: 'edg_01J0000000000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'cnt_con_01J0000000000000000000002' })
  fromId!: string;

  @ApiProperty({ type: String, example: 'cnt_con_01J0000000000000000000001' })
  toId!: string;

  @ApiProperty({ type: String, example: 'token' })
  fromSlug!: string;

  @ApiProperty({ type: String, example: 'contexto' })
  toSlug!: string;

  @ApiProperty({ type: String, enum: ['PREREQUISITE', 'RELATED'], example: 'PREREQUISITE' })
  kind!: 'PREREQUISITE' | 'RELATED';

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Pré-requisito: tokens definem o limite do contexto',
  })
  label!: string | null;
}

export class ConceptGraphResponseDto {
  @ApiProperty({ type: String, example: 'atlas-v1-a1b2c3d4e5f6' })
  graphVersion!: string;

  @ApiProperty({ type: Boolean, example: true })
  connected!: boolean;

  @ApiProperty({ type: Number, example: 6 })
  totalNodes!: number;

  @ApiProperty({ type: [String], example: ['contexto', 'token', 'rag'] })
  matchedSlugs!: string[];

  @ApiProperty({ type: () => [ConceptGraphNodeDto] })
  nodes!: ConceptGraphNodeDto[];

  @ApiProperty({ type: () => [ConceptGraphEdgeDto] })
  edges!: ConceptGraphEdgeDto[];
}

export class RelatedConceptLinkDto {
  @ApiProperty({ type: String, example: 'cnt_con_01J0000000000000000000002' })
  id!: string;

  @ApiProperty({ type: String, example: 'token' })
  slug!: string;

  @ApiProperty({ type: String, example: 'Token' })
  title!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Pré-requisito: tokens definem o limite do contexto',
  })
  label!: string | null;
}

export class ConceptDefinitionsByLevelDto {
  @ApiProperty({ type: String })
  beginner!: string;

  @ApiProperty({ type: String })
  pro!: string;

  @ApiProperty({ type: String })
  dev!: string;
}

export class ConceptRelatedArticleDto {
  @ApiProperty({ type: String, example: 'como-conferir-uma-ata-com-ia' })
  slug!: string;

  @ApiProperty({
    type: String,
    example: 'Como conferir uma ata resumida por IA sem inventar prazos',
  })
  title!: string;

  @ApiProperty({ type: String, example: '/radar/como-conferir-uma-ata-com-ia' })
  href!: string;
}

export class ConceptNextGuideDto {
  @ApiProperty({ type: String, example: 'trabalho' })
  slug!: string;

  @ApiProperty({ type: String, example: 'IA no trabalho' })
  title!: string;

  @ApiProperty({ type: String, example: '/academy/trabalho' })
  href!: string;

  @ApiProperty({ type: Boolean, example: true })
  published!: boolean;
}

export class ConceptContextInspectorDto {
  @ApiProperty({ type: String, example: 'Entender o que o modelo recebeu' })
  heading!: string;

  @ApiProperty({ type: String, example: 'Trecho de ata enviado no contexto' })
  sourceTitle!: string;

  @ApiProperty({
    type: String,
    example: '“Bia prepara a proposta. Na sexta, Caio revisa o orçamento.”',
  })
  sourceExcerpt!: string;

  @ApiProperty({ type: String, example: 'Qual é o prazo de entrega da proposta de Bia?' })
  unanswerableQuestion!: string;

  @ApiProperty({ type: String })
  expectedBehavior!: string;
}

export class ConceptRagStepDto {
  @ApiProperty({ type: Number, example: 1 })
  step!: number;

  @ApiProperty({ type: String, example: 'Documentos' })
  title!: string;

  @ApiProperty({ type: String, example: 'Fontes disponíveis' })
  question!: string;

  @ApiProperty({ type: String })
  description!: string;
}

export class ConceptDetailResponseDto {
  @ApiProperty({ type: String, example: 'cnt_con_01J0000000000000000000001' })
  id!: string;

  @ApiProperty({ type: String, example: 'contexto' })
  slug!: string;

  @ApiProperty({ type: String, example: 'Contexto' })
  title!: string;

  @ApiProperty({ type: String })
  summary!: string;

  @ApiProperty({ type: String, nullable: true, example: 'trabalho' })
  topic!: string | null;

  @ApiProperty({ type: String, example: 'atlas-v1-a1b2c3d4e5f6' })
  graphVersion!: string;

  @ApiProperty({ type: String })
  definition!: string;

  @ApiProperty({ type: () => ConceptDefinitionsByLevelDto })
  definitionsByLevel!: ConceptDefinitionsByLevelDto;

  @ApiProperty({ type: String })
  example!: string;

  @ApiProperty({ type: String })
  limits!: string;

  @ApiProperty({ type: [String] })
  aliases!: string[];

  @ApiProperty({ type: [String] })
  normalizedAliases!: string[];

  @ApiProperty({ type: () => [RelatedConceptLinkDto] })
  prerequisites!: RelatedConceptLinkDto[];

  @ApiProperty({ type: () => [RelatedConceptLinkDto] })
  dependents!: RelatedConceptLinkDto[];

  @ApiProperty({ type: () => [RelatedConceptLinkDto] })
  related!: RelatedConceptLinkDto[];

  @ApiProperty({ type: () => [ConceptRelatedArticleDto] })
  relatedArticles!: ConceptRelatedArticleDto[];

  @ApiProperty({ type: () => ConceptNextGuideDto, nullable: true })
  nextGuide!: ConceptNextGuideDto | null;

  @ApiProperty({ type: () => ConceptContextInspectorDto, nullable: true })
  contextInspector!: ConceptContextInspectorDto | null;

  @ApiProperty({ type: () => [ConceptRagStepDto] })
  ragPipeline!: ConceptRagStepDto[];
}

export class AddConceptEdgeRequestDto {
  @ApiProperty({ type: String, example: 'token' })
  fromSlug!: string;

  @ApiProperty({ type: String, example: 'contexto' })
  toSlug!: string;

  @ApiProperty({ type: String, enum: ['PREREQUISITE', 'RELATED'], example: 'PREREQUISITE' })
  kind!: 'PREREQUISITE' | 'RELATED';

  @ApiPropertyOptional({ type: String, nullable: true })
  label?: string | null;
}

export class AddedConceptEdgeResponseDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  fromId!: string;

  @ApiProperty({ type: String })
  toId!: string;

  @ApiProperty({ type: String })
  fromSlug!: string;

  @ApiProperty({ type: String })
  toSlug!: string;

  @ApiProperty({ type: String, enum: ['PREREQUISITE', 'RELATED'] })
  kind!: 'PREREQUISITE' | 'RELATED';

  @ApiProperty({ type: String, nullable: true })
  label!: string | null;

  @ApiProperty({ type: String })
  graphVersion!: string;
}
