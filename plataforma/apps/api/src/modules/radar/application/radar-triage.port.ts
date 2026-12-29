import type {
  RadarCollectedItem,
  RadarCollectedItemStatus,
} from '../domain/radar-collection.entity.js';
import type { RadarSource } from '../domain/radar-source.entity.js';
import type {
  RadarAiDraft,
  RadarEventCluster,
  RadarItemTriage,
  RadarMetadataSufficiency,
  RadarScoringConfig,
  RadarTriageAuditAction,
  RadarTriageAuditEvent,
  RadarTriageDecision,
} from '../domain/radar-triage.entity.js';

export const RADAR_TRIAGE_REPOSITORY_TOKEN = Symbol('RADAR_TRIAGE_REPOSITORY');
export const RADAR_TRIAGE_AI_CLIENT_TOKEN = Symbol('RADAR_TRIAGE_AI_CLIENT');

export interface RadarCollectedItemWithSource {
  readonly item: RadarCollectedItem;
  readonly source: RadarSource;
}

export interface RadarClusterCandidate {
  readonly cluster: RadarEventCluster;
  readonly items: ReadonlyArray<{
    readonly collectedItemId: string;
    readonly sourceId: string;
    readonly normalizedUrl: string;
    readonly titleTokens: readonly string[];
    readonly publishedAtSource: string | null;
  }>;
}

export interface SaveTriageResultInput {
  readonly collectedItemId: string;
  readonly nextCollectedStatus: Extract<RadarCollectedItemStatus, 'READY_FOR_TRIAGE' | 'DISCARDED'>;
  readonly clusterMode:
    | {
        readonly kind: 'CREATE';
        readonly cluster: Omit<RadarEventCluster, 'createdAt' | 'updatedAt'>;
      }
    | {
        readonly kind: 'ATTACH';
        readonly clusterId: string;
        readonly primaryTopic: string | null;
        readonly lastSeenAt: string;
        readonly itemCount: number;
        readonly distinctSourceCount: number;
        readonly highestScore: number;
      };
  readonly triage: Omit<RadarItemTriage, 'triagedAt' | 'updatedAt'>;
  readonly auditEvents: ReadonlyArray<{
    readonly id: string;
    readonly triageId: string | null;
    readonly clusterId: string | null;
    readonly actorUserId: string | null;
    readonly action: RadarTriageAuditAction;
    readonly reason: string | null;
    readonly requestId: string | null;
    readonly beforeJson: Record<string, unknown>;
    readonly afterJson: Record<string, unknown>;
  }>;
}

export interface RadarTriageWithContext {
  readonly triage: RadarItemTriage;
  readonly item: RadarCollectedItem;
  readonly source: Pick<
    RadarSource,
    | 'id'
    | 'name'
    | 'organization'
    | 'category'
    | 'sourceType'
    | 'independence'
    | 'language'
    | 'rights'
  >;
  readonly cluster: RadarEventCluster;
}

export interface RadarTriageRepository {
  getActiveScoringConfig(): Promise<RadarScoringConfig>;
  saveScoringConfig(input: {
    readonly config: Omit<RadarScoringConfig, 'createdAt' | 'updatedAt'>;
    readonly actorUserId: string | null;
    readonly requestId: string | null;
    readonly reason: string | null;
  }): Promise<RadarScoringConfig>;
  listCollectedItemsForTriage(filter: {
    readonly itemIds?: readonly string[];
    readonly sourceId?: string;
    readonly onlyUntriaged?: boolean;
    readonly limit?: number;
  }): Promise<RadarCollectedItemWithSource[]>;
  listRecentClusters(since: Date): Promise<RadarClusterCandidate[]>;
  saveTriageResult(input: SaveTriageResultInput): Promise<RadarItemTriage>;
  listTriages(filter: {
    readonly decision?: RadarTriageDecision;
    readonly clusterId?: string;
    readonly topic?: string;
    readonly limit?: number;
  }): Promise<RadarTriageWithContext[]>;
  findTriageByItemId(collectedItemId: string): Promise<RadarTriageWithContext | null>;
  listClusters(filter: { readonly limit?: number }): Promise<RadarEventCluster[]>;
  findClusterById(clusterId: string): Promise<RadarEventCluster | null>;
  moveItemToCluster(input: {
    readonly collectedItemId: string;
    readonly targetClusterId: string;
    readonly actorUserId: string;
    readonly reason: string;
    readonly requestId: string | null;
  }): Promise<RadarTriageWithContext>;
  splitItemToNewCluster(input: {
    readonly collectedItemId: string;
    readonly newClusterId: string;
    readonly newClusterKey: string;
    readonly actorUserId: string;
    readonly reason: string;
    readonly requestId: string | null;
  }): Promise<RadarTriageWithContext>;
  mergeClusters(input: {
    readonly sourceClusterId: string;
    readonly targetClusterId: string;
    readonly actorUserId: string;
    readonly reason: string;
    readonly requestId: string | null;
  }): Promise<RadarEventCluster>;
  overrideDecision(input: {
    readonly collectedItemId: string;
    readonly decision: RadarTriageDecision;
    readonly reason: string;
    readonly actorUserId: string;
    readonly requestId: string | null;
  }): Promise<RadarTriageWithContext>;
  listAuditEvents(filter: {
    readonly triageId?: string;
    readonly clusterId?: string;
    readonly limit?: number;
  }): Promise<RadarTriageAuditEvent[]>;
}

export interface RadarTriageAiDraftRequest {
  readonly itemId: string;
  readonly title: string;
  readonly excerpt: string;
  readonly sourceName: string;
  readonly canonicalUrl: string;
  readonly allowedSourceUrls: readonly string[];
  readonly classifiedTopic: string;
  readonly metadataSufficiency: RadarMetadataSufficiency;
  readonly maxCostCents: number;
  readonly timeoutMs: number;
}

export interface RadarTriageAiDraftResult {
  readonly status: 'generated' | 'fallback';
  readonly reason: string | null;
  readonly draft: RadarAiDraft | null;
  readonly modelVersion: string | null;
  readonly promptVersion: string | null;
  readonly estimatedCostCents: number;
}

export interface RadarTriageAiClient {
  generateDraft(input: RadarTriageAiDraftRequest): Promise<RadarTriageAiDraftResult>;
}
