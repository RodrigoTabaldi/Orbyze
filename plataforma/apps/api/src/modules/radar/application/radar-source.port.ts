import type {
  RadarSource,
  RadarSourceAuditAction,
  RadarSourceAuditEvent,
  RadarSourceCategory,
  RadarSourceFetchFormat,
  RadarSourceIndependence,
  RadarSourceRightsPolicy,
  RadarSourceStatus,
  RadarSourceType,
} from '../domain/radar-source.entity.js';

export const RADAR_SOURCE_REPOSITORY_TOKEN = Symbol('RADAR_SOURCE_REPOSITORY');

export interface ListRadarSourcesFilter {
  readonly status?: RadarSourceStatus;
  readonly category?: RadarSourceCategory;
  readonly independence?: RadarSourceIndependence;
  readonly includeDemo?: boolean;
  readonly q?: string;
}

export interface CreateRadarSourceRecordInput {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly organization: string;
  readonly category: RadarSourceCategory;
  readonly language: string;
  readonly topics: readonly string[];
  readonly approvedDomains: readonly string[];
  readonly approvedEndpoints: readonly string[];
  readonly sourceType: RadarSourceType;
  readonly independence: RadarSourceIndependence;
  readonly fetchFormat: RadarSourceFetchFormat;
  readonly fetchIntervalMinutes: number;
  readonly maxItemsPerRun: number;
  readonly maxRequestsPerHour: number;
  readonly isDemo: boolean;
  readonly ownerUserId: string | null;
  readonly rightsVerificationRef: string | null;
  readonly rightsNotes: string | null;
  readonly rights: RadarSourceRightsPolicy;
  readonly actorUserId: string;
  readonly requestId: string | null;
}

export interface UpdateRadarSourceRecordInput {
  readonly id: string;
  readonly name: string;
  readonly organization: string;
  readonly category: RadarSourceCategory;
  readonly language: string;
  readonly topics: readonly string[];
  readonly approvedDomains: readonly string[];
  readonly approvedEndpoints: readonly string[];
  readonly sourceType: RadarSourceType;
  readonly independence: RadarSourceIndependence;
  readonly fetchFormat: RadarSourceFetchFormat;
  readonly fetchIntervalMinutes: number;
  readonly maxItemsPerRun: number;
  readonly maxRequestsPerHour: number;
  readonly ownerUserId: string | null;
  readonly rightsReviewedAt: string | null;
  readonly rightsReviewedById: string | null;
  readonly rightsVerificationRef: string | null;
  readonly rightsNotes: string | null;
  readonly rights: RadarSourceRightsPolicy;
  readonly actorUserId: string;
  readonly auditAction: RadarSourceAuditAction;
  readonly reason: string | null;
  readonly requestId: string | null;
  readonly snapshotJson: Record<string, unknown>;
}

export interface TransitionRadarSourceStatusInput {
  readonly id: string;
  readonly fromStatus: RadarSourceStatus;
  readonly toStatus: RadarSourceStatus;
  readonly auditAction: RadarSourceAuditAction;
  readonly actorUserId: string;
  readonly reason: string | null;
  readonly requestId: string | null;
  readonly rightsReviewedAt?: string | null;
  readonly rightsReviewedById?: string | null;
  readonly snapshotJson: Record<string, unknown>;
}

export interface RadarSourceRepository {
  countNonArchivedSources(): Promise<number>;
  listSources(filter: ListRadarSourcesFilter): Promise<RadarSource[]>;
  listCollectibleSources(): Promise<RadarSource[]>;
  findById(id: string): Promise<RadarSource | null>;
  findBySlug(slug: string): Promise<RadarSource | null>;
  listAuditEvents(sourceId: string): Promise<RadarSourceAuditEvent[]>;
  createSource(input: CreateRadarSourceRecordInput): Promise<RadarSource>;
  updateSource(input: UpdateRadarSourceRecordInput): Promise<RadarSource>;
  transitionStatus(input: TransitionRadarSourceStatusInput): Promise<RadarSource>;
}
