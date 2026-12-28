import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ExerciseOptionDto {
  @ApiProperty({ type: String, example: 'opt_nao' })
  id!: string;

  @ApiProperty({ type: String, example: 'Não, a data é de outra tarefa' })
  label!: string;
}

export class ExerciseGuideContextDto {
  @ApiProperty({ type: String, example: 'cnt_gui_01J0000000000000000000002' })
  guideId!: string;

  @ApiProperty({ type: String, example: 'trabalho' })
  guideSlug!: string;

  @ApiProperty({ type: String, example: 'IA no trabalho' })
  guideTitle!: string;

  @ApiProperty({ type: Number, example: 1 })
  position!: number;

  @ApiProperty({ type: Number, example: 2 })
  totalExercises!: number;
}

export class PublicExerciseSummaryDto {
  @ApiProperty({ type: String, example: 'cnt_exe_01J0000000000000000000003' })
  id!: string;

  @ApiProperty({ type: String, example: 'trabalho-prazo-inventado-ata' })
  slug!: string;

  @ApiProperty({ type: String, example: 'rev_exe_01J0000000000000000000003_v1' })
  revisionId!: string;

  @ApiProperty({ type: String, example: 'A IA inventou um prazo. Você perceberia?' })
  title!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Identifique se o prazo aparece na ata.' })
  summary!: string | null;

  @ApiProperty({ type: String, example: 'iniciante' })
  difficulty!: string;

  @ApiProperty({ type: String, nullable: true, example: 'trabalho' })
  topicSlug!: string | null;

  @ApiProperty({ type: () => ExerciseGuideContextDto, nullable: true })
  guide!: ExerciseGuideContextDto | null;

  @ApiProperty({ type: Boolean, example: false })
  completed!: boolean;

  @ApiProperty({ type: Boolean, nullable: true, example: null })
  firstAttemptCorrect!: boolean | null;
}

export class ListPublishedExercisesResponseDto {
  @ApiProperty({ type: () => [PublicExerciseSummaryDto] })
  items!: PublicExerciseSummaryDto[];
}

export class PublicExerciseDetailDto extends PublicExerciseSummaryDto {
  @ApiProperty({
    type: String,
    example: 'O prazo da proposta de Bia aparece confirmado na ata original?',
  })
  promptMarkdown!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'ATA ORIGINAL: "Bia prepara a proposta. Na sexta, Caio revisa o orçamento."',
  })
  sourceExcerpt!: string | null;

  @ApiProperty({ type: () => [ExerciseOptionDto] })
  options!: ExerciseOptionDto[];

  @ApiProperty({ type: String, nullable: true, example: 'trabalho-quem-envia-minuta' })
  nextExerciseSlug!: string | null;

  @ApiProperty({ type: Number, example: 0 })
  guideProgress!: number;

  @ApiProperty({ type: Number, example: 0 })
  attemptCount!: number;
}

export class ExerciseStartResponseDto {
  @ApiProperty({ type: String, enum: ['VISITOR', 'ACCOUNT'], example: 'VISITOR' })
  actorKind!: 'VISITOR' | 'ACCOUNT';

  @ApiProperty({ type: String, example: 'cnt_exe_01J0000000000000000000003' })
  exerciseId!: string;

  @ApiProperty({ type: String, example: 'trabalho-prazo-inventado-ata' })
  exerciseSlug!: string;

  @ApiProperty({ type: String, example: 'rev_exe_01J0000000000000000000003_v1' })
  revisionId!: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-27T18:00:00.000Z' })
  startedAt!: string;
}

export class SubmitExerciseAttemptRequestDto {
  @ApiProperty({
    type: String,
    example: 'rev_exe_01J0000000000000000000003_v1',
    description: 'Identificador da revisão exibida ao usuário no momento do envio.',
  })
  revisionId!: string;

  @ApiProperty({
    type: String,
    example: 'opt_nao',
    description: 'Identificador da alternativa escolhida.',
  })
  optionId!: string;
}

export class ExerciseNextActionDto {
  @ApiProperty({ type: String, example: 'Próximo exercício' })
  label!: string;

  @ApiProperty({ type: String, example: '/labs/trabalho-quem-envia-minuta' })
  href!: string;

  @ApiProperty({
    type: String,
    enum: ['next_exercise', 'back_to_guide', 'back_to_labs'],
    example: 'next_exercise',
  })
  kind!: 'next_exercise' | 'back_to_guide' | 'back_to_labs';
}

export class SubmitExerciseAttemptResponseDto {
  @ApiProperty({ type: String, example: 'att_01J00000000000000001' })
  attemptId!: string;

  @ApiProperty({ type: String, example: 'cnt_exe_01J0000000000000000000003' })
  exerciseId!: string;

  @ApiProperty({ type: String, example: 'trabalho-prazo-inventado-ata' })
  exerciseSlug!: string;

  @ApiProperty({ type: String, example: 'rev_exe_01J0000000000000000000003_v1' })
  revisionId!: string;

  @ApiProperty({ type: Boolean, example: false })
  correct!: boolean;

  @ApiProperty({ type: Boolean, example: true })
  firstAttempt!: boolean;

  @ApiProperty({ type: Number, example: 1 })
  attemptOrder!: number;

  @ApiProperty({
    type: String,
    example: 'Sexta-feira é a data da revisão do orçamento feita por Caio.',
  })
  feedback!: string;

  @ApiProperty({
    type: String,
    example: 'Sexta-feira é a data da revisão do orçamento feita por Caio.',
  })
  explanation!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Compare qual pessoa está ligada a "sexta" na ata original.',
  })
  hint!: string | null;

  @ApiProperty({ type: Number, example: 50 })
  progress!: number;

  @ApiProperty({ type: Boolean, example: true })
  completed!: boolean;

  @ApiProperty({ type: () => ExerciseNextActionDto })
  nextAction!: ExerciseNextActionDto;
}
