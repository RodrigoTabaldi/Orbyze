import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RadarPitchEvidenceDto {
  @ApiProperty({ type: String })
  label!: string;

  @ApiProperty({ type: String })
  url!: string;

  @ApiProperty({ type: String, nullable: true })
  accessedAt!: string | null;
}

export class RadarPitchSourceRightsDto {
  @ApiProperty({ type: String })
  sourceId!: string;

  @ApiProperty({ type: String })
  sourceSlug!: string;

  @ApiProperty({ type: String })
  sourceName!: string;

  @ApiProperty({ type: String })
  organization!: string;

  @ApiProperty({ type: String })
  sourceStatus!: string;

  @ApiProperty({ type: Boolean })
  isDemo!: boolean;

  @ApiProperty({ type: String })
  allowCollect!: string;

  @ApiProperty({ type: String })
  allowStore!: string;

  @ApiProperty({ type: String })
  allowSendToAi!: string;

  @ApiProperty({ type: String })
  allowSummarize!: string;

  @ApiProperty({ type: String })
  allowTranslate!: string;

  @ApiProperty({ type: String })
  allowExcerptDisplay!: string;

  @ApiProperty({ type: String })
  allowImageUse!: string;

  @ApiProperty({ type: String, nullable: true })
  rightsVerificationRef!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rightsReviewedAt!: string | null;
}

export class RadarPitchTriageDto {
  @ApiProperty({ type: String, nullable: true })
  triageId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  clusterId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  clusterKey!: string | null;

  @ApiProperty({ type: String, nullable: true })
  clusterTitle!: string | null;

  @ApiProperty({ type: Number })
  clusterItemCount!: number;

  @ApiProperty({ type: Number })
  clusterDistinctSourceCount!: number;

  @ApiProperty({ type: String, nullable: true })
  rulesVersion!: string | null;

  @ApiProperty({ type: String, nullable: true })
  decision!: string | null;

  @ApiProperty({ type: String, nullable: true })
  metadataSufficiency!: string | null;

  @ApiProperty({ type: [String] })
  missingDataFlags!: string[];

  @ApiProperty({ type: Number, nullable: true })
  totalScore!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  relevanceScore!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  impactScore!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  recencyScore!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  reportingQualityScore!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  audienceInterestScore!: number | null;

  @ApiProperty({ type: Object })
  scoreBreakdownJson!: Record<string, unknown>;

  @ApiProperty({ type: String, nullable: true })
  scoreRationale!: string | null;

  @ApiProperty({ type: String, nullable: true })
  aiStatus!: string | null;

  @ApiProperty({ type: String, nullable: true })
  aiModelVersion!: string | null;

  @ApiProperty({ type: String, nullable: true })
  aiPromptVersion!: string | null;

  @ApiProperty({ type: Object, nullable: true })
  aiDraftJson!: Record<string, unknown> | null;

  @ApiProperty({ type: String, nullable: true })
  aiLimitationReason!: string | null;
}

export class RadarPitchCollectedItemDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String })
  canonicalUrl!: string;

  @ApiProperty({ type: String })
  externalId!: string;

  @ApiProperty({ type: String, nullable: true })
  publishedAtSource!: string | null;

  @ApiProperty({ type: String })
  status!: string;

  @ApiProperty({ type: String })
  firstCollectedAt!: string;

  @ApiProperty({ type: String })
  lastSeenAt!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  imageUrl?: string | null;
}

export class RadarEditorialPitchDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  collectedItemId!: string;

  @ApiProperty({ type: String })
  sourceId!: string;

  @ApiProperty({ type: String, nullable: true })
  contentId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  contentSlug!: string | null;

  @ApiProperty({ type: String, nullable: true })
  contentStatus!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  contentVersion!: number | null;

  @ApiProperty({
    type: String,
    enum: [
      'PENDING_REVIEW',
      'NEEDS_REPORTING',
      'APPROVED_FOR_EDITING',
      'REJECTED',
      'PUBLISHED',
      'WITHDRAWN',
    ],
  })
  status!: string;

  @ApiProperty({ type: Number })
  version!: number;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String, nullable: true })
  summary!: string | null;

  @ApiProperty({ type: String, nullable: true })
  topicSlug!: string | null;

  @ApiProperty({ type: String })
  bodyMarkdown!: string;

  @ApiProperty({ type: [RadarPitchEvidenceDto] })
  evidences!: RadarPitchEvidenceDto[];

  @ApiProperty({ type: String, nullable: true })
  editorialNotes!: string | null;

  @ApiProperty({ type: String, nullable: true })
  decisionReason!: string | null;

  @ApiProperty({ type: Boolean })
  aiUsed!: boolean;

  @ApiProperty({ type: String, nullable: true })
  aiModelVersion!: string | null;

  @ApiProperty({ type: String, nullable: true })
  aiPromptVersion!: string | null;

  @ApiProperty({ type: Boolean })
  humanReviewed!: boolean;

  @ApiProperty({ type: String, nullable: true })
  reviewedByUserId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  reviewedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  publishedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  withdrawnAt!: string | null;

  @ApiProperty({ type: String })
  createdAt!: string;

  @ApiProperty({ type: String })
  updatedAt!: string;

  @ApiProperty({ type: RadarPitchCollectedItemDto })
  collectedItem!: RadarPitchCollectedItemDto;

  @ApiProperty({ type: RadarPitchSourceRightsDto })
  sourceRights!: RadarPitchSourceRightsDto;

  @ApiProperty({ type: RadarPitchTriageDto })
  triage!: RadarPitchTriageDto;
}

export class RadarPitchAuditEventDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  pitchId!: string;

  @ApiProperty({ type: String, nullable: true })
  actorUserId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  actorName!: string | null;

  @ApiProperty({ type: String })
  action!: string;

  @ApiProperty({ type: String, nullable: true })
  fromStatus!: string | null;

  @ApiProperty({ type: String })
  toStatus!: string;

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ type: String, nullable: true })
  requestId!: string | null;

  @ApiProperty({ type: Object })
  snapshotJson!: Record<string, unknown>;

  @ApiProperty({ type: String })
  createdAt!: string;
}

export class RadarPitchEligibilityDto {
  @ApiProperty({ type: Boolean })
  eligible!: boolean;

  @ApiProperty({ type: [String] })
  blockers!: string[];
}

export class ListRadarPitchesResponseDto {
  @ApiProperty({ type: [RadarEditorialPitchDto] })
  items!: RadarEditorialPitchDto[];
}

export class RadarPitchDetailResponseDto {
  @ApiProperty({ type: RadarEditorialPitchDto })
  pitch!: RadarEditorialPitchDto;

  @ApiProperty({ type: RadarPitchEligibilityDto })
  eligibility!: RadarPitchEligibilityDto;

  @ApiProperty({ type: [RadarPitchAuditEventDto] })
  auditEvents!: RadarPitchAuditEventDto[];
}

export class SaveRadarPitchDraftRequestDto {
  @ApiPropertyOptional({ type: Number })
  expectedVersion?: number;

  @ApiPropertyOptional({ type: String })
  title?: string;

  @ApiPropertyOptional({ type: String })
  slug?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  summary?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  topicSlug?: string | null;

  @ApiPropertyOptional({ type: String })
  bodyMarkdown?: string;

  @ApiPropertyOptional({ type: [RadarPitchEvidenceDto] })
  evidences?: RadarPitchEvidenceDto[];

  @ApiPropertyOptional({ type: String, nullable: true })
  editorialNotes?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  reason?: string | null;
}

export class RadarPitchReasonRequestDto {
  @ApiPropertyOptional({ type: Number })
  expectedVersion?: number;

  @ApiProperty({ type: String })
  reason!: string;
}

export class PublishRadarPitchRequestDto extends SaveRadarPitchDraftRequestDto {
  @ApiProperty({ type: Boolean })
  humanApproved!: boolean;
}

export class CorrectRadarPitchRequestDto extends SaveRadarPitchDraftRequestDto {
  @ApiProperty({ type: String })
  declare reason: string;
}
