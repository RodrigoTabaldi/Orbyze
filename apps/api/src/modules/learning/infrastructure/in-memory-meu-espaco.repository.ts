import type { MeuEspacoRepository } from '../application/meu-espaco.port.js';
import type {
  ExpiredVisitorCleanupResult,
  ImportExecutionResult,
  ImportPreviewResult,
  MeuEspacoDashboard,
} from '../domain/meu-espaco.entity.js';

export class InMemoryMeuEspacoRepository implements MeuEspacoRepository {
  async getImportPreview(params: {
    userId: string;
    userEmail: string;
    sourceVisitorActorId: string | null;
  }): Promise<ImportPreviewResult> {
    return {
      eligible: false,
      uniqueExercises: 0,
      totalAttempts: 0,
      guides: [],
      targetAccountMasked: params.userEmail,
      retentionDays: 30,
      expiresAt: null,
      previewToken: null,
    };
  }

  async executeImport(): Promise<ImportExecutionResult> {
    return {
      imported: false,
      idempotentReplay: false,
      importedAttempts: 0,
      totalTargetAttempts: 0,
      newCompletions: 0,
      totalDistinctCompletions: 0,
      guideProgress: 0,
      primaryGuideSlug: null,
    };
  }

  async setGuideFavorite(): Promise<void> {}

  async getDashboard(params: {
    userId: string | null;
    userEmail: string | null;
    actorId: string | null;
    actorKind: 'account' | 'visitor' | 'anonymous';
    sourceVisitorActorId: string | null;
  }): Promise<MeuEspacoDashboard> {
    return {
      actorKind: params.actorKind,
      retentionDays: 30,
      lastActivityAt: null,
      totals: {
        totalGuides: 0,
        completedGuides: 0,
        inProgressGuides: 0,
        favoriteGuides: 0,
        completedExercises: 0,
        totalExercises: 0,
      },
      nextActivity: null,
      importPreview: null,
      continueGuides: [],
      favoriteGuides: [],
      completedGuides: [],
      allGuides: [],
    };
  }

  async cleanupExpiredVisitors(): Promise<ExpiredVisitorCleanupResult> {
    return {
      expiredDisposableActorsRemoved: 0,
      importedSourceActorsPreserved: 0,
      attemptsRemoved: 0,
      eventsRemoved: 0,
    };
  }
}
