import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PublicNewsSelectionItemDto {
  @ApiProperty({ type: String, example: 'art_01J00000000000000001' })
  contentId!: string;

  @ApiProperty({ type: String, example: 'mudanca-modelos-abertos-2026' })
  slug!: string;

  @ApiProperty({ type: String, example: 'Novos modelos abertos ampliam uso local em empresas' })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  summary!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'modelos' })
  topic!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 3 })
  readingMinutes!: number | null;

  @ApiProperty({ type: String, format: 'date-time' })
  publishedAt!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  eventDate!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  reviewedAt!: string | null;

  @ApiProperty({ type: Number, example: 1 })
  selectionRank!: number;

  @ApiProperty({ type: Number, nullable: true, example: 1 })
  homeRank!: number | null;

  @ApiProperty({ type: Boolean, example: false })
  pinned!: boolean;

  @ApiProperty({ type: Number, example: 84.5 })
  scoreTotal!: number;

  @ApiProperty({ type: String, example: 'Orbyze Radar' })
  sourceLabel!: string;

  @ApiProperty({ type: String, nullable: true })
  sourceUrl!: string | null;

  @ApiProperty({ type: String, example: 'Orbyze Radar' })
  organization!: string;

  @ApiProperty({ type: String, nullable: true })
  imageUrl!: string | null;

  @ApiProperty({ type: String, nullable: true })
  imageAlt!: string | null;

  @ApiProperty({ type: Boolean, example: false })
  imageAuthorized!: boolean;

  @ApiProperty({ type: Boolean, example: false })
  aiAssisted!: boolean;

  @ApiProperty({ type: Boolean, example: true })
  humanReviewed!: boolean;
}

export class PublicNewsSelectionResponseDto {
  @ApiProperty({ type: Number, example: 1 })
  version!: number;

  @ApiProperty({ type: String, example: 'v1' })
  ruleVersion!: string;

  @ApiProperty({ type: Number, example: 30 })
  refreshIntervalMinutes!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  generatedAt!: string;

  @ApiProperty({ type: Number, example: 12 })
  totalSelected!: number;

  @ApiProperty({ type: [PublicNewsSelectionItemDto] })
  items!: PublicNewsSelectionItemDto[];

  @ApiProperty({ type: [PublicNewsSelectionItemDto] })
  homeHighlights!: PublicNewsSelectionItemDto[];

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class PublicHomeNewsResponseDto {
  @ApiProperty({ type: Number, example: 1 })
  version!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  generatedAt!: string;

  @ApiProperty({ type: [PublicNewsSelectionItemDto] })
  items!: PublicNewsSelectionItemDto[];
}

export class SetNewsOverrideRequestDto {
  @ApiProperty({ type: String })
  contentId!: string;

  @ApiProperty({ type: String, enum: ['PIN_HOME', 'PIN_SELECTION', 'EXCLUDE'] })
  action!: 'PIN_HOME' | 'PIN_SELECTION' | 'EXCLUDE';

  @ApiPropertyOptional({ type: Number, nullable: true })
  position?: number | null;

  @ApiProperty({ type: String })
  reason!: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  expiresAt?: string | null;
}

export class ClearNewsOverrideRequestDto {
  @ApiProperty({ type: String })
  reason!: string;
}
