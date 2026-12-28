import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ImportPreviewGuideItemDto {
  @ApiProperty({ type: String })
  guideId!: string;

  @ApiProperty({ type: String })
  guideSlug!: string;

  @ApiProperty({ type: String })
  guideTitle!: string;

  @ApiProperty({ type: Number })
  uniqueExercises!: number;

  @ApiProperty({ type: Number })
  attemptCount!: number;
}

export class ImportPreviewResponseDto {
  @ApiProperty({ type: Boolean })
  eligible!: boolean;

  @ApiProperty({ type: Number })
  uniqueExercises!: number;

  @ApiProperty({ type: Number })
  totalAttempts!: number;

  @ApiProperty({ type: () => [ImportPreviewGuideItemDto] })
  guides!: ImportPreviewGuideItemDto[];

  @ApiProperty({ type: String })
  targetAccountMasked!: string;

  @ApiProperty({ type: Number })
  retentionDays!: number;

  @ApiProperty({ type: String, nullable: true })
  expiresAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  previewToken!: string | null;
}

export class ExecuteImportRequestDto {
  @ApiProperty({ type: Boolean })
  confirm!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  previewToken?: string | null;
}

export class ExecuteImportResponseDto {
  @ApiProperty({ type: Boolean })
  imported!: boolean;

  @ApiProperty({ type: Boolean })
  idempotentReplay!: boolean;

  @ApiProperty({ type: Number })
  importedAttempts!: number;

  @ApiProperty({ type: Number })
  totalTargetAttempts!: number;

  @ApiProperty({ type: Number })
  newCompletions!: number;

  @ApiProperty({ type: Number })
  totalDistinctCompletions!: number;

  @ApiProperty({ type: Number })
  guideProgress!: number;

  @ApiProperty({ type: String, nullable: true })
  primaryGuideSlug!: string | null;
}

export class MeuEspacoGuideCardDto {
  @ApiProperty({ type: String })
  guideId!: string;

  @ApiProperty({ type: String })
  guideSlug!: string;

  @ApiProperty({ type: String })
  guideTitle!: string;

  @ApiProperty({ type: String, enum: ['PUBLISHED', 'ARCHIVED'] })
  guideStatus!: 'PUBLISHED' | 'ARCHIVED';

  @ApiProperty({ type: Boolean })
  isFavorite!: boolean;

  @ApiProperty({ type: Number })
  completedCount!: number;

  @ApiProperty({ type: Number })
  totalCount!: number;

  @ApiProperty({ type: Number })
  percent!: number;

  @ApiProperty({ type: String, enum: ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] })
  status!: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

  @ApiProperty({ type: String, nullable: true })
  lastActivityAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  nextExerciseSlug!: string | null;

  @ApiProperty({ type: String, nullable: true })
  nextExerciseTitle!: string | null;

  @ApiProperty({ type: String, enum: ['Começar', 'Continuar', 'Revisar'] })
  actionLabel!: 'Começar' | 'Continuar' | 'Revisar';

  @ApiProperty({ type: String })
  actionHref!: string;

  @ApiProperty({ type: String, nullable: true })
  archivedNotice!: string | null;
}

export class MeuEspacoTotalsDto {
  @ApiProperty({ type: Number })
  totalGuides!: number;

  @ApiProperty({ type: Number })
  completedGuides!: number;

  @ApiProperty({ type: Number })
  inProgressGuides!: number;

  @ApiProperty({ type: Number })
  favoriteGuides!: number;

  @ApiProperty({ type: Number })
  completedExercises!: number;

  @ApiProperty({ type: Number })
  totalExercises!: number;
}

export class MeuEspacoNextActivityDto {
  @ApiProperty({ type: String })
  guideSlug!: string;

  @ApiProperty({ type: String })
  guideTitle!: string;

  @ApiProperty({ type: String, nullable: true })
  exerciseSlug!: string | null;

  @ApiProperty({ type: String, nullable: true })
  exerciseTitle!: string | null;

  @ApiProperty({ type: String })
  label!: string;

  @ApiProperty({ type: String })
  href!: string;
}

export class MeuEspacoDashboardResponseDto {
  @ApiProperty({ type: String, enum: ['account', 'visitor', 'anonymous'] })
  actorKind!: 'account' | 'visitor' | 'anonymous';

  @ApiProperty({ type: Number })
  retentionDays!: number;

  @ApiProperty({ type: String, nullable: true })
  lastActivityAt!: string | null;

  @ApiProperty({ type: () => MeuEspacoTotalsDto })
  totals!: MeuEspacoTotalsDto;

  @ApiProperty({ type: () => MeuEspacoNextActivityDto, nullable: true })
  nextActivity!: MeuEspacoNextActivityDto | null;

  @ApiProperty({ type: () => ImportPreviewResponseDto, nullable: true })
  importPreview!: ImportPreviewResponseDto | null;

  @ApiProperty({ type: () => [MeuEspacoGuideCardDto] })
  continueGuides!: MeuEspacoGuideCardDto[];

  @ApiProperty({ type: () => [MeuEspacoGuideCardDto] })
  favoriteGuides!: MeuEspacoGuideCardDto[];

  @ApiProperty({ type: () => [MeuEspacoGuideCardDto] })
  completedGuides!: MeuEspacoGuideCardDto[];

  @ApiProperty({ type: () => [MeuEspacoGuideCardDto] })
  allGuides!: MeuEspacoGuideCardDto[];
}
