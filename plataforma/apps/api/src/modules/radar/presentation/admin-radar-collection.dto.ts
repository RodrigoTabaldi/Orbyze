import { ApiProperty } from '@nestjs/swagger';
import {
  RADAR_COLLECTED_ITEM_STATUSES,
  RADAR_COLLECTION_RUN_STATUSES,
  RADAR_COLLECTION_TRIGGERS,
  RADAR_FAILURE_CLASSIFICATIONS,
} from '../domain/radar-collection.entity.js';

export class RadarCollectionRunDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  sourceId!: string;

  @ApiProperty({ type: String })
  endpointUrl!: string;

  @ApiProperty({ type: String, enum: RADAR_COLLECTION_TRIGGERS })
  trigger!: (typeof RADAR_COLLECTION_TRIGGERS)[number];

  @ApiProperty({ type: String, enum: RADAR_COLLECTION_RUN_STATUSES })
  status!: (typeof RADAR_COLLECTION_RUN_STATUSES)[number];

  @ApiProperty({ type: String, enum: RADAR_FAILURE_CLASSIFICATIONS })
  failureClass!: (typeof RADAR_FAILURE_CLASSIFICATIONS)[number];

  @ApiProperty({ type: Number })
  attempt!: number;

  @ApiProperty({ type: Number })
  maxAttempts!: number;

  @ApiProperty({ type: String, nullable: true })
  requestedByUserId!: string | null;

  @ApiProperty({ type: Number })
  itemsFound!: number;

  @ApiProperty({ type: Number })
  itemsCreated!: number;

  @ApiProperty({ type: Number })
  itemsUpdated!: number;

  @ApiProperty({ type: Number })
  itemsRejected!: number;

  @ApiProperty({ type: String, nullable: true })
  errorCode!: string | null;

  @ApiProperty({ type: String, nullable: true })
  errorMessage!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  nextRetryAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  queuedAt!: string;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  startedAt!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  finishedAt!: string | null;
}

export class ListRadarCollectionRunsResponseDto {
  @ApiProperty({ type: [RadarCollectionRunDto] })
  items!: RadarCollectionRunDto[];
}

export class RadarCollectedItemDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  sourceId!: string;

  @ApiProperty({ type: String })
  firstRunId!: string;

  @ApiProperty({ type: String })
  lastRunId!: string;

  @ApiProperty({ type: String })
  externalId!: string;

  @ApiProperty({ type: String })
  canonicalUrl!: string;

  @ApiProperty({ type: String })
  identityHash!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  publishedAtSource!: string | null;

  @ApiProperty({ type: String, enum: RADAR_COLLECTED_ITEM_STATUSES })
  status!: (typeof RADAR_COLLECTED_ITEM_STATUSES)[number];

  @ApiProperty({ type: Boolean })
  isPublished!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  firstCollectedAt!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  lastSeenAt!: string;
}

export class ListRadarCollectedItemsResponseDto {
  @ApiProperty({ type: [RadarCollectedItemDto] })
  items!: RadarCollectedItemDto[];
}
