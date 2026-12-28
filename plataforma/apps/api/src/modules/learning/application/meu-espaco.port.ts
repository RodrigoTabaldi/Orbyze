import type {
  ExpiredVisitorCleanupResult,
  ImportExecutionResult,
  ImportPreviewResult,
  MeuEspacoDashboard,
} from '../domain/meu-espaco.entity.js';

export const MEU_ESPACO_REPOSITORY_TOKEN = Symbol('MEU_ESPACO_REPOSITORY_TOKEN');

export interface MeuEspacoRepository {
  getImportPreview(params: {
    userId: string;
    userEmail: string;
    sourceVisitorActorId: string | null;
  }): Promise<ImportPreviewResult>;

  executeImport(params: {
    userId: string;
    sourceVisitorActorId: string | null;
    confirm: boolean;
    previewToken: string | null;
    simulateAfterLinkError?: boolean;
  }): Promise<ImportExecutionResult>;

  setGuideFavorite(userId: string, guideSlug: string, favorite: boolean): Promise<void>;

  getDashboard(params: {
    userId: string | null;
    userEmail: string | null;
    actorId: string | null;
    actorKind: 'account' | 'visitor' | 'anonymous';
    sourceVisitorActorId: string | null;
  }): Promise<MeuEspacoDashboard>;

  cleanupExpiredVisitors(now?: Date): Promise<ExpiredVisitorCleanupResult>;
}
