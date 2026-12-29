import crypto from 'node:crypto';
import { canSourceEnterCollection, type RadarSource } from './radar-source.entity.js';

export const RADAR_COLLECTION_TRIGGERS = ['SCHEDULED', 'MANUAL', 'RETRY'] as const;
export type RadarCollectionTrigger = (typeof RADAR_COLLECTION_TRIGGERS)[number];

export const RADAR_COLLECTION_RUN_STATUSES = [
  'QUEUED',
  'RUNNING',
  'SUCCEEDED',
  'UNCHANGED',
  'FAILED',
  'SKIPPED',
] as const;
export type RadarCollectionRunStatus = (typeof RADAR_COLLECTION_RUN_STATUSES)[number];

export const RADAR_FAILURE_CLASSIFICATIONS = [
  'NONE',
  'TRANSIENT_UPSTREAM',
  'TRANSIENT_NETWORK',
  'RATE_LIMITED',
  'PERMANENT_FORBIDDEN',
  'PERMANENT_INVALID_FEED',
  'SOURCE_PAUSED',
  'CONFIG_INVALID',
] as const;
export type RadarFailureClassification = (typeof RADAR_FAILURE_CLASSIFICATIONS)[number];

export const RADAR_COLLECTED_ITEM_STATUSES = [
  'COLLECTED',
  'READY_FOR_TRIAGE',
  'DISCARDED',
  'PROMOTED',
] as const;
export type RadarCollectedItemStatus = (typeof RADAR_COLLECTED_ITEM_STATUSES)[number];

export interface RadarSourceCollectionState {
  readonly lastCollectedAt: string | null;
  readonly nextCollectAt: string | null;
  readonly consecutiveFailures: number;
  readonly backoffUntil: string | null;
  readonly lastEtag: string | null;
  readonly lastLastModified: string | null;
  readonly lastErrorCode: string | null;
  readonly lastErrorAt: string | null;
}

export interface RadarCollectibleSource extends RadarSource {
  readonly collectionState: RadarSourceCollectionState;
}

export interface RadarCollectionRun {
  readonly id: string;
  readonly sourceId: string;
  readonly endpointUrl: string;
  readonly trigger: RadarCollectionTrigger;
  readonly status: RadarCollectionRunStatus;
  readonly failureClass: RadarFailureClassification;
  readonly attempt: number;
  readonly maxAttempts: number;
  readonly requestedByUserId: string | null;
  readonly requestId: string | null;
  readonly etagUsed: string | null;
  readonly lastModifiedUsed: string | null;
  readonly responseEtag: string | null;
  readonly responseLastModified: string | null;
  readonly itemsFound: number;
  readonly itemsCreated: number;
  readonly itemsUpdated: number;
  readonly itemsRejected: number;
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly nextRetryAt: string | null;
  readonly queuedAt: string;
  readonly startedAt: string | null;
  readonly finishedAt: string | null;
}

export interface RadarCollectedItem {
  readonly id: string;
  readonly sourceId: string;
  readonly firstRunId: string;
  readonly lastRunId: string;
  readonly externalId: string;
  readonly canonicalUrl: string;
  readonly identityHash: string;
  readonly title: string;
  readonly publishedAtSource: string | null;
  readonly status: RadarCollectedItemStatus;
  readonly isPublished: boolean;
  readonly rawMetadataJson: Record<string, unknown>;
  readonly firstCollectedAt: string;
  readonly lastSeenAt: string;
}

export function classifyCollectionFailure(
  errorCode: string,
  transientHint?: boolean,
): RadarFailureClassification {
  switch (errorCode) {
    case 'SOURCE_PAUSED':
    case 'SOURCE_NOT_COLLECTIBLE':
      return 'SOURCE_PAUSED';
    case 'ORIGIN_FORBIDDEN':
      return 'PERMANENT_FORBIDDEN';
    case 'INVALID_FEED':
    case 'FEED_TOO_LARGE':
    case 'INVALID_REDIRECT':
    case 'TOO_MANY_REDIRECTS':
    case 'UPSTREAM_REJECTED':
      return 'PERMANENT_INVALID_FEED';
    case 'RATE_LIMITED':
      return 'RATE_LIMITED';
    case 'UPSTREAM_TEMPORARY':
      return 'TRANSIENT_UPSTREAM';
    case 'NETWORK_ERROR':
      return 'TRANSIENT_NETWORK';
    case 'CONFIG_INVALID':
      return 'CONFIG_INVALID';
    default:
      return transientHint ? 'TRANSIENT_NETWORK' : 'PERMANENT_INVALID_FEED';
  }
}

export function isTransientFailureClass(failureClass: RadarFailureClassification): boolean {
  return (
    failureClass === 'TRANSIENT_UPSTREAM' ||
    failureClass === 'TRANSIENT_NETWORK' ||
    failureClass === 'RATE_LIMITED'
  );
}

const BASE_BACKOFF_MS = 60_000; // 1 minuto
const MAX_BACKOFF_MS = 60 * 60_000; // 60 minutos

export function computeBackoffDelayMs(
  consecutiveFailures: number,
  retryAfterHeader?: string | null,
): number {
  const normalizedFailures = Math.max(1, consecutiveFailures);
  const expDelay = Math.min(BASE_BACKOFF_MS * Math.pow(2, normalizedFailures - 1), MAX_BACKOFF_MS);

  if (retryAfterHeader) {
    const seconds = Number.parseInt(retryAfterHeader.trim(), 10);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(Math.max(seconds * 1000, BASE_BACKOFF_MS), MAX_BACKOFF_MS);
    }
  }

  return expDelay;
}

export function isSourceDueForCollection(input: {
  readonly source: RadarCollectibleSource;
  readonly now: Date;
  readonly recentRunsInLastHour: number;
  readonly hasActiveRun: boolean;
}): boolean {
  const { source, now, recentRunsInLastHour, hasActiveRun } = input;
  if (!canSourceEnterCollection(source)) {
    return false;
  }
  if (hasActiveRun) {
    return false;
  }
  if (recentRunsInLastHour >= source.maxRequestsPerHour) {
    return false;
  }

  const backoffUntil = source.collectionState.backoffUntil
    ? new Date(source.collectionState.backoffUntil)
    : null;
  if (backoffUntil && backoffUntil.getTime() > now.getTime()) {
    return false;
  }

  const nextCollectAt = source.collectionState.nextCollectAt
    ? new Date(source.collectionState.nextCollectAt)
    : null;
  if (nextCollectAt && nextCollectAt.getTime() > now.getTime()) {
    return false;
  }

  return true;
}

export function buildItemIdentityHash(sourceId: string, externalId: string): string {
  return crypto.createHash('sha256').update(`${sourceId}::${externalId.trim()}`).digest('hex');
}
