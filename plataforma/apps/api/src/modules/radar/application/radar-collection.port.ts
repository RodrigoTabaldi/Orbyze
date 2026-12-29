import type {
  RadarCollectibleSource,
  RadarCollectedItem,
  RadarCollectedItemStatus,
  RadarCollectionRun,
  RadarCollectionRunStatus,
  RadarCollectionTrigger,
  RadarFailureClassification,
} from '../domain/radar-collection.entity.js';

export const RADAR_COLLECTION_REPOSITORY_TOKEN = Symbol('RADAR_COLLECTION_REPOSITORY');
export const RADAR_QUEUE_PRODUCER_TOKEN = Symbol('RADAR_QUEUE_PRODUCER');

export interface RadarQueueProducer {
  enqueueCollectJob(payload: {
    readonly sourceId: string;
    readonly runId: string;
  }): Promise<string>;
}

export interface CreateCollectionRunInput {
  readonly id: string;
  readonly sourceId: string;
  readonly endpointUrl: string;
  readonly trigger: RadarCollectionTrigger;
  readonly attempt: number;
  readonly maxAttempts: number;
  readonly requestedByUserId: string | null;
  readonly requestId: string | null;
  readonly etagUsed: string | null;
  readonly lastModifiedUsed: string | null;
}

export interface NormalizedFeedItemInput {
  readonly externalId: string;
  readonly title: string;
  readonly url: string;
  readonly publishedAt: string | null;
  readonly summary?: string | null;
  readonly imageUrl?: string | null;
}

export interface CompleteCollectionRunInput {
  readonly runId: string;
  readonly sourceId: string;
  readonly status: 'SUCCEEDED' | 'UNCHANGED';
  readonly responseEtag: string | null;
  readonly responseLastModified: string | null;
  readonly items: readonly NormalizedFeedItemInput[];
  readonly itemsRejected: number;
  readonly nextCollectAt: Date;
  readonly finishedAt: Date;
}

export interface CompleteCollectionRunResult {
  readonly run: RadarCollectionRun;
  readonly itemsCreated: number;
  readonly itemsUpdated: number;
}

export interface FailCollectionRunInput {
  readonly runId: string;
  readonly sourceId: string;
  readonly errorCode: string;
  readonly errorMessage: string;
  readonly failureClass: RadarFailureClassification;
  readonly nextRetryAt: Date | null;
  readonly backoffUntil: Date | null;
  readonly consecutiveFailures: number;
  readonly finishedAt: Date;
}

export interface ListCollectionRunsFilter {
  readonly sourceId?: string;
  readonly status?: RadarCollectionRunStatus;
  readonly limit?: number;
}

export interface ListCollectedItemsFilter {
  readonly sourceId?: string;
  readonly status?: RadarCollectedItemStatus;
  readonly limit?: number;
}

export interface RadarCollectionRepository {
  listCollectibleSourcesWithState(): Promise<RadarCollectibleSource[]>;
  findSourceWithStateById(sourceId: string): Promise<RadarCollectibleSource | null>;
  countRunsSince(sourceId: string, since: Date): Promise<number>;
  hasActiveRun(sourceId: string): Promise<boolean>;
  createRunIfIdle(input: CreateCollectionRunInput): Promise<RadarCollectionRun | null>;
  findRunById(runId: string): Promise<RadarCollectionRun | null>;
  claimQueuedRun(runId: string, startedAt: Date): Promise<RadarCollectionRun | null>;
  markRunSkipped(
    runId: string,
    failureClass: RadarFailureClassification,
    reason: string,
    finishedAt: Date,
  ): Promise<RadarCollectionRun>;
  completeRun(input: CompleteCollectionRunInput): Promise<CompleteCollectionRunResult>;
  failRun(input: FailCollectionRunInput): Promise<RadarCollectionRun>;
  listRuns(filter: ListCollectionRunsFilter): Promise<RadarCollectionRun[]>;
  listCollectedItems(filter: ListCollectedItemsFilter): Promise<RadarCollectedItem[]>;
}
