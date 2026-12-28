import { ApiDomainError } from '../../../common/api-error.js';
import type {
  ExpiredVisitorCleanupResult,
  ImportExecutionResult,
  ImportPreviewResult,
  MeuEspacoDashboard,
} from '../domain/meu-espaco.entity.js';
import type { MeuEspacoRepository } from './meu-espaco.port.js';

export class GetImportPreview {
  constructor(private readonly repository: MeuEspacoRepository) {}

  execute(params: {
    userId: string;
    userEmail: string;
    sourceVisitorActorId: string | null;
  }): Promise<ImportPreviewResult> {
    return this.repository.getImportPreview(params);
  }
}

export class ExecuteVisitorImport {
  constructor(private readonly repository: MeuEspacoRepository) {}

  execute(params: {
    userId: string;
    sourceVisitorActorId: string | null;
    confirm: unknown;
    previewToken: unknown;
    simulateAfterLinkError?: boolean;
  }): Promise<ImportExecutionResult> {
    if (typeof params.confirm !== 'boolean') {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe confirm como booleano (true ou false).',
        statusCode: 400,
        details: [{ field: 'confirm', message: 'Campo obrigatório.' }],
      });
    }

    const token =
      typeof params.previewToken === 'string' && params.previewToken.trim().length > 0
        ? params.previewToken.trim()
        : null;

    if (params.confirm && !token) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Informe o previewToken para confirmar a importação.',
        statusCode: 400,
        details: [{ field: 'previewToken', message: 'Token de prévia obrigatório.' }],
      });
    }

    return this.repository.executeImport({
      userId: params.userId,
      sourceVisitorActorId: params.sourceVisitorActorId,
      confirm: params.confirm,
      previewToken: token,
      simulateAfterLinkError: params.simulateAfterLinkError,
    });
  }
}

export class SetGuideFavorite {
  constructor(private readonly repository: MeuEspacoRepository) {}

  execute(userId: string, guideSlug: string, favorite: boolean): Promise<void> {
    const normalizedSlug = guideSlug.trim().toLowerCase();
    if (!normalizedSlug || !/^[a-z0-9-]+$/.test(normalizedSlug)) {
      throw new ApiDomainError({
        code: 'INVALID_INPUT',
        message: 'Slug de guia inválido.',
        statusCode: 400,
        details: [{ field: 'slug', message: 'Use apenas letras minúsculas, números e hífens.' }],
      });
    }
    return this.repository.setGuideFavorite(userId, normalizedSlug, favorite);
  }
}

export class GetMeuEspacoDashboard {
  constructor(private readonly repository: MeuEspacoRepository) {}

  execute(params: {
    userId: string | null;
    userEmail: string | null;
    actorId: string | null;
    actorKind: 'account' | 'visitor' | 'anonymous';
    sourceVisitorActorId: string | null;
  }): Promise<MeuEspacoDashboard> {
    return this.repository.getDashboard(params);
  }
}

export class CleanupExpiredVisitors {
  constructor(private readonly repository: MeuEspacoRepository) {}

  execute(now = new Date()): Promise<ExpiredVisitorCleanupResult> {
    return this.repository.cleanupExpiredVisitors(now);
  }
}
