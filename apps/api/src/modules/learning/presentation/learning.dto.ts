import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MeuEspacoNextActivityDto, MeuEspacoTotalsDto } from './meu-espaco.dto.js';
import { ApiErrorResponseDto } from '../../../common/api-error.dto.js';

export { ApiErrorResponseDto };

export class GuideConceptLinkDto {
  @ApiProperty({ type: String, example: 'contexto' })
  slug!: string;

  @ApiProperty({ type: String, example: 'Contexto' })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  summary!: string | null;
}

export class GuideRelatedLinkDto {
  @ApiProperty({ type: String, example: 'desenvolvimento' })
  slug!: string;

  @ApiProperty({ type: String, example: 'Desenvolvimento com IA' })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  summary!: string | null;
}

export class GuideWorkedExampleDto {
  @ApiProperty({ type: String })
  scenario!: string;

  @ApiProperty({ type: String })
  sourceText!: string;

  @ApiProperty({ type: String })
  aiDraft!: string;

  @ApiProperty({ type: String })
  verifiedOutput!: string;

  @ApiProperty({ type: String })
  whyItWorks!: string;
}

export class GuideLessonDto {
  @ApiProperty({ type: String, example: 'les_trabalho_01_objetivo' })
  id!: string;

  @ApiProperty({ type: Number, example: 1 })
  position!: number;

  @ApiProperty({
    type: String,
    enum: ['CONCEPT_LINK', 'WORKED_EXAMPLE', 'EXPLANATION', 'CHECKLIST'],
    example: 'EXPLANATION',
  })
  kind!: 'CONCEPT_LINK' | 'WORKED_EXAMPLE' | 'EXPLANATION' | 'CHECKLIST';

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String })
  bodyMarkdown!: string;

  @ApiProperty({ type: () => GuideWorkedExampleDto, nullable: true })
  workedExample!: GuideWorkedExampleDto | null;

  @ApiProperty({ type: String, nullable: true })
  destinationExerciseSlug!: string | null;
}

export class GuideExerciseOptionDto {
  @ApiProperty({ type: String, example: 'opt_nao' })
  id!: string;

  @ApiProperty({ type: String, example: 'A definir (sexta é a revisão de Caio)' })
  label!: string;
}

export class GuideExercisePublicRefDto {
  @ApiProperty({ type: String, example: 'cnt_exe_01J0000000000000000000003' })
  id!: string;

  @ApiProperty({ type: String, example: 'rev_exe_01J0000000000000000000003_v1' })
  revisionId!: string;

  @ApiProperty({ type: String, example: 'trabalho-prazo-inventado-ata' })
  slug!: string;

  @ApiProperty({ type: Number, example: 1 })
  position!: number;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  summary!: string | null;

  @ApiProperty({ type: String })
  promptMarkdown!: string;

  @ApiProperty({ type: String, nullable: true })
  sourceExcerpt!: string | null;

  @ApiProperty({ type: () => [GuideExerciseOptionDto] })
  options!: GuideExerciseOptionDto[];

  @ApiProperty({ type: String, nullable: true })
  hintText!: string | null;

  @ApiProperty({ type: String, example: 'iniciante' })
  difficulty!: string;
}

export class GuideSummaryDto {
  @ApiProperty({ type: String, example: 'cnt_gui_01J0000000000000000000002' })
  id!: string;

  @ApiProperty({ type: String, example: 'trabalho' })
  slug!: string;

  @ApiProperty({ type: String, example: 'IA no trabalho' })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  summary!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'trabalho' })
  topic!: string | null;

  @ApiProperty({ type: String })
  objective!: string;

  @ApiProperty({ type: String })
  audience!: string;

  @ApiProperty({ type: String })
  prerequisite!: string;

  @ApiProperty({ type: String })
  level!: string;

  @ApiProperty({ type: String })
  deliverable!: string;

  @ApiProperty({ type: Number, example: 15 })
  estimatedMinutes!: number;

  @ApiProperty({ type: String, example: 'rev_gui_01J0000000000000000000002_v1' })
  revisionId!: string;

  @ApiProperty({ type: Number, example: 1 })
  revisionNumber!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  publishedAt!: string;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  reviewedAt!: string | null;

  @ApiProperty({ type: Number, example: 5 })
  lessonCount!: number;

  @ApiProperty({ type: Number, example: 2 })
  exerciseCount!: number;

  @ApiProperty({ type: () => [GuideConceptLinkDto] })
  concepts!: GuideConceptLinkDto[];

  @ApiProperty({ type: () => GuideRelatedLinkDto, nullable: true })
  relatedGuide!: GuideRelatedLinkDto | null;
}

export class ListPublishedGuidesResponseDto {
  @ApiProperty({ type: () => [GuideSummaryDto] })
  items!: GuideSummaryDto[];
}

export class GuideDetailResponseDto extends GuideSummaryDto {
  @ApiProperty({ type: () => [GuideLessonDto] })
  lessons!: GuideLessonDto[];

  @ApiProperty({ type: () => [GuideExercisePublicRefDto] })
  exercises!: GuideExercisePublicRefDto[];
}

export class NextExerciseRefDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: Number })
  position!: number;

  @ApiProperty({ type: String })
  href!: string;
}

export class CompletedExerciseExplanationDto {
  @ApiProperty({ type: String })
  exerciseId!: string;

  @ApiProperty({ type: String })
  exerciseSlug!: string;

  @ApiProperty({ type: String })
  exerciseTitle!: string;

  @ApiProperty({ type: Number })
  position!: number;

  @ApiProperty({ type: String })
  explanationMarkdown!: string;

  @ApiProperty({ type: Boolean })
  isCorrect!: boolean;
}

export class GuideProgressItemDto {
  @ApiProperty({ type: String })
  guideId!: string;

  @ApiProperty({ type: String })
  guideSlug!: string;

  @ApiProperty({ type: String })
  guideTitle!: string;

  @ApiProperty({ type: Number })
  completedCount!: number;

  @ApiProperty({ type: Number })
  totalCount!: number;

  @ApiProperty({ type: Number })
  percent!: number;

  @ApiProperty({ type: String, enum: ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] })
  status!: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

  @ApiProperty({ type: String, enum: ['Começar', 'Continuar', 'Revisar'] })
  ctaLabel!: 'Começar' | 'Continuar' | 'Revisar';

  @ApiProperty({ type: () => NextExerciseRefDto, nullable: true })
  nextExercise!: NextExerciseRefDto | null;

  @ApiProperty({ type: () => GuideRelatedLinkDto, nullable: true })
  relatedGuide!: GuideRelatedLinkDto | null;

  @ApiProperty({ type: () => [CompletedExerciseExplanationDto] })
  completedExplanations!: CompletedExerciseExplanationDto[];
}

export class MeLearningProgressResponseDto {
  @ApiProperty({ type: String, enum: ['account', 'visitor', 'anonymous'] })
  actorKind!: 'account' | 'visitor' | 'anonymous';

  @ApiProperty({ type: () => [GuideProgressItemDto] })
  guides!: GuideProgressItemDto[];

  @ApiPropertyOptional({ type: () => MeuEspacoTotalsDto })
  totals?: MeuEspacoTotalsDto;

  @ApiPropertyOptional({ type: () => MeuEspacoNextActivityDto, nullable: true })
  nextActivity?: MeuEspacoNextActivityDto | null;
}
