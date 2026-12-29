import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const RADAR_RIGHTS_ENUM = ['UNKNOWN', 'ALLOWED', 'DENIED'] as const;
const RADAR_STATUS_ENUM = ['DRAFT', 'APPROVED', 'PAUSED', 'ARCHIVED'] as const;
const RADAR_CATEGORY_ENUM = [
  'PRIMARY_LAB',
  'SCIENTIFIC_INSTITUTION',
  'INDEPENDENT_MEDIA',
  'PUBLIC_BODY',
  'BRAZILIAN_COVERAGE',
  'COMMUNITY_ECOSYSTEM',
  'OTHER',
] as const;
const RADAR_SOURCE_TYPE_ENUM = [
  'PRIMARY_ANNOUNCEMENT',
  'INDEPENDENT_REPORTING',
  'SCIENTIFIC_PUBLICATION',
  'PUBLIC_INSTITUTION',
  'COMMUNITY_CURATED',
] as const;
const RADAR_INDEPENDENCE_ENUM = [
  'INDEPENDENT',
  'PRIMARY_VENDOR',
  'ACADEMIC',
  'GOVERNMENT',
  'AFFILIATED',
] as const;
const RADAR_FETCH_FORMAT_ENUM = ['RSS', 'ATOM', 'JSON_FEED'] as const;

export class RadarSourceRightsPolicyDto {
  @ApiProperty({ type: String, enum: RADAR_RIGHTS_ENUM })
  allowCollect!: 'UNKNOWN' | 'ALLOWED' | 'DENIED';

  @ApiProperty({ type: String, enum: RADAR_RIGHTS_ENUM })
  allowStore!: 'UNKNOWN' | 'ALLOWED' | 'DENIED';

  @ApiProperty({ type: String, enum: RADAR_RIGHTS_ENUM })
  allowSendToAi!: 'UNKNOWN' | 'ALLOWED' | 'DENIED';

  @ApiProperty({ type: String, enum: RADAR_RIGHTS_ENUM })
  allowSummarize!: 'UNKNOWN' | 'ALLOWED' | 'DENIED';

  @ApiProperty({ type: String, enum: RADAR_RIGHTS_ENUM })
  allowTranslate!: 'UNKNOWN' | 'ALLOWED' | 'DENIED';

  @ApiProperty({ type: String, enum: RADAR_RIGHTS_ENUM })
  allowExcerptDisplay!: 'UNKNOWN' | 'ALLOWED' | 'DENIED';

  @ApiProperty({ type: String, enum: RADAR_RIGHTS_ENUM })
  allowImageUse!: 'UNKNOWN' | 'ALLOWED' | 'DENIED';
}

export class RadarEffectivePermissionsDto {
  @ApiProperty({ type: Boolean })
  collect!: boolean;

  @ApiProperty({ type: Boolean })
  store!: boolean;

  @ApiProperty({ type: Boolean })
  sendToAi!: boolean;

  @ApiProperty({ type: Boolean })
  summarize!: boolean;

  @ApiProperty({ type: Boolean })
  translate!: boolean;

  @ApiProperty({ type: Boolean })
  excerptDisplay!: boolean;

  @ApiProperty({ type: Boolean })
  imageUse!: boolean;
}

export class RadarSourceDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: String })
  organization!: string;

  @ApiProperty({ type: String, enum: RADAR_CATEGORY_ENUM })
  category!: (typeof RADAR_CATEGORY_ENUM)[number];

  @ApiProperty({ type: String })
  language!: string;

  @ApiProperty({ type: [String] })
  topics!: string[];

  @ApiProperty({ type: [String] })
  approvedDomains!: string[];

  @ApiProperty({ type: [String] })
  approvedEndpoints!: string[];

  @ApiProperty({ type: String, enum: RADAR_SOURCE_TYPE_ENUM })
  sourceType!: (typeof RADAR_SOURCE_TYPE_ENUM)[number];

  @ApiProperty({ type: String, enum: RADAR_INDEPENDENCE_ENUM })
  independence!: (typeof RADAR_INDEPENDENCE_ENUM)[number];

  @ApiProperty({ type: String, enum: RADAR_FETCH_FORMAT_ENUM })
  fetchFormat!: (typeof RADAR_FETCH_FORMAT_ENUM)[number];

  @ApiProperty({ type: Number })
  fetchIntervalMinutes!: number;

  @ApiProperty({ type: Number })
  maxItemsPerRun!: number;

  @ApiProperty({ type: Number })
  maxRequestsPerHour!: number;

  @ApiProperty({ type: String, enum: RADAR_STATUS_ENUM })
  status!: (typeof RADAR_STATUS_ENUM)[number];

  @ApiProperty({ type: Boolean })
  isDemo!: boolean;

  @ApiProperty({ type: String, nullable: true })
  ownerUserId!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  rightsReviewedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rightsReviewedById!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rightsVerificationRef!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rightsNotes!: string | null;

  @ApiProperty({ type: RadarSourceRightsPolicyDto })
  rights!: RadarSourceRightsPolicyDto;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string;
}

export class RadarSourceAuditEventDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  sourceId!: string;

  @ApiProperty({ type: String, nullable: true })
  actorUserId!: string | null;

  @ApiProperty({
    type: String,
    enum: ['CREATED', 'UPDATED', 'APPROVED', 'PAUSED', 'RESUMED', 'ARCHIVED', 'RIGHTS_UPDATED'],
  })
  action!:
    'CREATED' | 'UPDATED' | 'APPROVED' | 'PAUSED' | 'RESUMED' | 'ARCHIVED' | 'RIGHTS_UPDATED';

  @ApiProperty({ type: String, nullable: true, enum: RADAR_STATUS_ENUM })
  fromStatus!: (typeof RADAR_STATUS_ENUM)[number] | null;

  @ApiProperty({ type: String, enum: RADAR_STATUS_ENUM })
  toStatus!: (typeof RADAR_STATUS_ENUM)[number];

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ type: String, nullable: true })
  requestId!: string | null;

  @ApiProperty({ type: Object })
  snapshotJson!: Record<string, unknown>;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;
}

export class RadarSourceListItemDto {
  @ApiProperty({ type: RadarSourceDto })
  source!: RadarSourceDto;

  @ApiProperty({ type: RadarEffectivePermissionsDto })
  effectivePermissions!: RadarEffectivePermissionsDto;

  @ApiProperty({ type: Boolean })
  collectible!: boolean;
}

export class RadarSourceCapacityDto {
  @ApiProperty({ type: Number })
  activeCount!: number;

  @ApiProperty({ type: Number })
  maxSources!: number;
}

export class ListRadarSourcesResponseDto {
  @ApiProperty({ type: [RadarSourceListItemDto] })
  items!: RadarSourceListItemDto[];

  @ApiProperty({ type: RadarSourceCapacityDto })
  capacity!: RadarSourceCapacityDto;
}

export class RadarSourceDetailResponseDto {
  @ApiProperty({ type: RadarSourceDto })
  source!: RadarSourceDto;

  @ApiProperty({ type: RadarEffectivePermissionsDto })
  effectivePermissions!: RadarEffectivePermissionsDto;

  @ApiProperty({ type: Boolean })
  collectible!: boolean;

  @ApiProperty({ type: [RadarSourceAuditEventDto] })
  auditEvents!: RadarSourceAuditEventDto[];
}

export class RadarSourcePolicyResponseDto {
  @ApiProperty({ type: String })
  sourceId!: string;

  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String, enum: RADAR_STATUS_ENUM })
  status!: (typeof RADAR_STATUS_ENUM)[number];

  @ApiProperty({ type: Boolean })
  isDemo!: boolean;

  @ApiProperty({ type: Boolean })
  collectible!: boolean;

  @ApiProperty({ type: [String] })
  approvedDomains!: string[];

  @ApiProperty({ type: [String] })
  approvedEndpoints!: string[];

  @ApiProperty({ type: String, nullable: true })
  ownerUserId!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  rightsReviewedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rightsReviewedById!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rightsVerificationRef!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rightsNotes!: string | null;

  @ApiProperty({ type: RadarSourceRightsPolicyDto })
  rights!: RadarSourceRightsPolicyDto;

  @ApiProperty({ type: RadarEffectivePermissionsDto })
  effectivePermissions!: RadarEffectivePermissionsDto;
}

export class CreateRadarSourceRequestDto {
  @ApiProperty({ type: String })
  slug!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: String })
  organization!: string;

  @ApiProperty({ type: String, enum: RADAR_CATEGORY_ENUM })
  category!: (typeof RADAR_CATEGORY_ENUM)[number];

  @ApiProperty({ type: String })
  language!: string;

  @ApiPropertyOptional({ type: [String] })
  topics?: string[];

  @ApiProperty({ type: [String] })
  approvedDomains!: string[];

  @ApiProperty({ type: [String] })
  approvedEndpoints!: string[];

  @ApiProperty({ type: String, enum: RADAR_SOURCE_TYPE_ENUM })
  sourceType!: (typeof RADAR_SOURCE_TYPE_ENUM)[number];

  @ApiProperty({ type: String, enum: RADAR_INDEPENDENCE_ENUM })
  independence!: (typeof RADAR_INDEPENDENCE_ENUM)[number];

  @ApiPropertyOptional({ type: String, enum: RADAR_FETCH_FORMAT_ENUM })
  fetchFormat?: (typeof RADAR_FETCH_FORMAT_ENUM)[number];

  @ApiPropertyOptional({ type: Number })
  fetchIntervalMinutes?: number;

  @ApiPropertyOptional({ type: Number })
  maxItemsPerRun?: number;

  @ApiPropertyOptional({ type: Number })
  maxRequestsPerHour?: number;

  @ApiPropertyOptional({ type: Boolean })
  isDemo?: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  ownerUserId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  rightsVerificationRef?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  rightsNotes?: string | null;

  @ApiPropertyOptional({ type: RadarSourceRightsPolicyDto })
  rights?: Partial<RadarSourceRightsPolicyDto>;
}

export class UpdateRadarSourceRequestDto {
  @ApiPropertyOptional({ type: String })
  name?: string;

  @ApiPropertyOptional({ type: String })
  organization?: string;

  @ApiPropertyOptional({ type: String, enum: RADAR_CATEGORY_ENUM })
  category?: (typeof RADAR_CATEGORY_ENUM)[number];

  @ApiPropertyOptional({ type: String })
  language?: string;

  @ApiPropertyOptional({ type: [String] })
  topics?: string[];

  @ApiPropertyOptional({ type: [String] })
  approvedDomains?: string[];

  @ApiPropertyOptional({ type: [String] })
  approvedEndpoints?: string[];

  @ApiPropertyOptional({ type: String, enum: RADAR_SOURCE_TYPE_ENUM })
  sourceType?: (typeof RADAR_SOURCE_TYPE_ENUM)[number];

  @ApiPropertyOptional({ type: String, enum: RADAR_INDEPENDENCE_ENUM })
  independence?: (typeof RADAR_INDEPENDENCE_ENUM)[number];

  @ApiPropertyOptional({ type: String, enum: RADAR_FETCH_FORMAT_ENUM })
  fetchFormat?: (typeof RADAR_FETCH_FORMAT_ENUM)[number];

  @ApiPropertyOptional({ type: Number })
  fetchIntervalMinutes?: number;

  @ApiPropertyOptional({ type: Number })
  maxItemsPerRun?: number;

  @ApiPropertyOptional({ type: Number })
  maxRequestsPerHour?: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  ownerUserId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  rightsVerificationRef?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  rightsNotes?: string | null;

  @ApiPropertyOptional({ type: RadarSourceRightsPolicyDto })
  rights?: Partial<RadarSourceRightsPolicyDto>;

  @ApiPropertyOptional({ type: String, nullable: true })
  reason?: string | null;
}

export class RadarSourceTransitionRequestDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  reason?: string | null;
}
