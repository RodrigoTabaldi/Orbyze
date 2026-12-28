import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RequestTutorHintDto {
  @ApiPropertyOptional({
    type: String,
    example: 'trabalho-1',
    description: 'Identificador ou slug da aula/guia (ex.: trabalho-1, les_trabalho_04_orientado).',
  })
  lessonId?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'T1',
    description: 'Chave, slug ou ID do exercício (ex.: T1, trabalho-prazo-inventado-ata).',
  })
  exerciseId?: string;

  @ApiPropertyOptional({
    type: Number,
    enum: [1, 2],
    default: 1,
    description:
      'Nível da pista: 1 aponta o trecho relevante; 2 faz pergunta guiada sobre a evidência.',
  })
  level?: 1 | 2;

  @ApiPropertyOptional({
    type: String,
    maxLength: 500,
    description: 'Pergunta opcional da pessoa sobre a aula (máximo de 500 caracteres).',
  })
  question?: string;
}

export class TutorSourceLinkDto {
  @ApiProperty({ type: String, example: 'les_trabalho_04_orientado' })
  lessonId!: string;

  @ApiProperty({ type: String, example: 'rev_gui_01J0000000000000000000002_v1' })
  revision!: string;

  @ApiProperty({ type: String, example: 'ata-bia-caio' })
  anchor!: string;

  @ApiProperty({ type: String, example: '/academy/trabalho/aulas/4#ata-bia-caio' })
  url!: string;

  @ApiProperty({ type: String })
  excerpt!: string;
}

export class TutorHintResponseDto {
  @ApiProperty({ type: String, enum: ['local', 'grounded'] })
  mode!: 'local' | 'grounded';

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ type: String })
  hint!: string;

  @ApiProperty({ type: () => [TutorSourceLinkDto] })
  sources!: TutorSourceLinkDto[];

  @ApiProperty({ type: Number, enum: [1, 2] })
  level!: 1 | 2;

  @ApiProperty({ type: Number })
  latencyMs!: number;
}

export class TutorTelemetryResponseDto {
  @ApiProperty({ type: Number })
  totalRequests!: number;

  @ApiProperty({ type: Number })
  localCount!: number;

  @ApiProperty({ type: Number })
  groundedCount!: number;

  @ApiProperty({ type: Number })
  insufficientEvidenceCount!: number;

  @ApiProperty({ type: Number })
  budgetRejectedCount!: number;

  @ApiProperty({ type: Number })
  citationValidationFailedCount!: number;

  @ApiProperty({ type: Number })
  providerErrorCount!: number;

  @ApiProperty({ type: Number })
  avgLatencyMs!: number;

  @ApiProperty({ type: Number })
  totalEstimatedCostCents!: number;

  @ApiProperty({ type: Boolean })
  providerEnabled!: boolean;

  @ApiProperty({ type: Number })
  dailyBudgetCents!: number;

  @ApiProperty({ type: Number })
  remainingBudgetCents!: number;
}
