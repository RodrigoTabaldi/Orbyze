import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RadarScoringConfigDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  version!: string;

  @ApiProperty({ type: Boolean })
  isActive!: boolean;

  @ApiProperty({ type: Number })
  relevanceWeight!: number;

  @ApiProperty({ type: Number })
  impactWeight!: number;

  @ApiProperty({ type: Number })
  recencyWeight!: number;

  @ApiProperty({ type: Number })
  reportingQualityWeight!: number;

  @ApiProperty({ type: Number })
  audienceInterestWeight!: number;

  @ApiProperty({ type: Number })
  minScoreThreshold!: number;

  @ApiProperty({ type: Number })
  recencyWindowHours!: number;

  @ApiProperty({ type: Number })
  clusterWindowHours!: number;

  @ApiProperty({ type: Number })
  clusterSimilarityThreshold!: number;

  @ApiProperty({ nullable: true, type: String })
  createdByUserId!: string | null;

  @ApiProperty({ type: String })
  createdAt!: string;

  @ApiProperty({ type: String })
  updatedAt!: string;
}

export class UpdateRadarScoringConfigDto {
  @ApiProperty({ type: String })
  version!: string;

  @ApiProperty({ type: Number })
  relevanceWeight!: number;

  @ApiProperty({ type: Number })
  impactWeight!: number;

  @ApiProperty({ type: Number })
  recencyWeight!: number;

  @ApiProperty({ type: Number })
  reportingQualityWeight!: number;

  @ApiProperty({ type: Number })
  audienceInterestWeight!: number;

  @ApiProperty({ type: Number })
  minScoreThreshold!: number;

  @ApiProperty({ type: Number })
  recencyWindowHours!: number;

  @ApiProperty({ type: Number })
  clusterWindowHours!: number;

  @ApiProperty({ type: Number })
  clusterSimilarityThreshold!: number;

  @ApiPropertyOptional({ nullable: true, type: String })
  reason?: string | null;
}

export class RunRadarTriageDto {
  @ApiPropertyOptional({ type: [String] })
  itemIds?: string[];

  @ApiPropertyOptional({ type: String })
  sourceId?: string;

  @ApiPropertyOptional({ type: Boolean })
  onlyUntriaged?: boolean;

  @ApiPropertyOptional({ type: Number })
  limit?: number;

  @ApiPropertyOptional({ type: Boolean })
  enableAi?: boolean;
}

export class RadarEventClusterDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  clusterKey!: string;

  @ApiProperty({ type: String })
  canonicalTitle!: string;

  @ApiProperty({ type: String })
  normalizedTitle!: string;

  @ApiProperty({ nullable: true, type: String })
  primaryTopic!: string | null;

  @ApiProperty({ nullable: true, type: String })
  leadItemId!: string | null;

  @ApiProperty({ type: Number })
  itemCount!: number;

  @ApiProperty({ type: Number })
  distinctSourceCount!: number;

  @ApiProperty({ type: Number })
  highestScore!: number;

  @ApiProperty({ type: Boolean })
  isManuallyAdjusted!: boolean;

  @ApiProperty({ type: String })
  firstSeenAt!: string;

  @ApiProperty({ type: String })
  lastSeenAt!: string;
}

export class RadarItemTriageDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  collectedItemId!: string;

  @ApiProperty({ type: String })
  clusterId!: string;

  @ApiProperty({ type: String })
  rulesVersion!: string;

  @ApiProperty({ type: String })
  classifiedTopic!: string;

  @ApiProperty({ type: String })
  metadataSufficiency!: string;

  @ApiProperty({ type: [String] })
  missingDataFlags!: string[];

  @ApiProperty({ type: Boolean })
  isDuplicate!: boolean;

  @ApiProperty({ nullable: true, type: String })
  duplicateOfItemId!: string | null;

  @ApiProperty({ type: String })
  decision!: string;

  @ApiProperty({ nullable: true, type: String })
  decisionReason!: string | null;

  @ApiProperty({ type: Number })
  totalScore!: number;

  @ApiProperty({ type: String })
  scoreRationale!: string;

  @ApiProperty({ type: String })
  tieBreakerKey!: string;

  @ApiProperty({ type: String })
  aiStatus!: string;

  @ApiProperty({ nullable: true, type: String })
  aiModelVersion!: string | null;

  @ApiProperty({ nullable: true, type: String })
  aiPromptVersion!: string | null;

  @ApiProperty({ type: Number })
  aiEstimatedCostCents!: number;

  @ApiProperty({ nullable: true, type: Object })
  aiDraftJson!: Record<string, unknown> | null;

  @ApiProperty({ nullable: true, type: String })
  aiLimitationReason!: string | null;

  @ApiProperty({ type: Boolean })
  isManuallyOverridden!: boolean;

  @ApiProperty({ type: String })
  triagedAt!: string;
}

export class RadarTriageBatchSummaryDto {
  @ApiProperty({ type: Number })
  processedCount!: number;

  @ApiProperty({ type: Number })
  readyForReviewCount!: number;

  @ApiProperty({ type: Number })
  needsInvestigationCount!: number;

  @ApiProperty({ type: Number })
  duplicateCount!: number;

  @ApiProperty({ type: Number })
  discardedCount!: number;

  @ApiProperty({ type: Number })
  aiGeneratedCount!: number;

  @ApiProperty({ type: Number })
  aiFallbackCount!: number;

  @ApiProperty({ type: Number })
  aiBlockedByRightsCount!: number;

  @ApiProperty({ type: Number })
  totalEstimatedCostCents!: number;

  @ApiProperty({ type: [RadarItemTriageDto] })
  items!: RadarItemTriageDto[];
}

export class MoveTriageClusterDto {
  @ApiProperty({ type: String })
  targetClusterId!: string;

  @ApiProperty({ type: String })
  reason!: string;
}

export class SplitTriageClusterDto {
  @ApiProperty({ type: String })
  reason!: string;
}

export class MergeTriageClustersDto {
  @ApiProperty({ type: String })
  sourceClusterId!: string;

  @ApiProperty({ type: String })
  targetClusterId!: string;

  @ApiProperty({ type: String })
  reason!: string;
}

export class OverrideTriageDecisionDto {
  @ApiProperty({
    type: String,
    enum: ['PENDING', 'READY_FOR_REVIEW', 'NEEDS_INVESTIGATION', 'DISCARDED', 'DUPLICATE'],
  })
  decision!: 'PENDING' | 'READY_FOR_REVIEW' | 'NEEDS_INVESTIGATION' | 'DISCARDED' | 'DUPLICATE';

  @ApiProperty({ type: String })
  reason!: string;
}

export class RadarTriageContextDto {
  @ApiProperty({ type: RadarItemTriageDto })
  triage!: RadarItemTriageDto;

  @ApiProperty({ type: RadarEventClusterDto })
  cluster!: RadarEventClusterDto;
}

export class ListRadarTriagesResponseDto {
  @ApiProperty({ type: [RadarTriageContextDto] })
  items!: RadarTriageContextDto[];
}

export class ListRadarClustersResponseDto {
  @ApiProperty({ type: [RadarEventClusterDto] })
  items!: RadarEventClusterDto[];
}
