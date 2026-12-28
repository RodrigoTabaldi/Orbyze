import crypto from 'node:crypto';

export const IMPORT_PREVIEW_TOKEN_TTL_SECONDS = 600; // 10 minutos

export interface ImportPreviewGuideItem {
  readonly guideId: string;
  readonly guideSlug: string;
  readonly guideTitle: string;
  readonly uniqueExercises: number;
  readonly attemptCount: number;
}

export interface ImportPreviewResult {
  readonly eligible: boolean;
  readonly uniqueExercises: number;
  readonly totalAttempts: number;
  readonly guides: readonly ImportPreviewGuideItem[];
  readonly targetAccountMasked: string;
  readonly retentionDays: number;
  readonly expiresAt: string | null;
  readonly previewToken: string | null;
}

export interface ImportExecutionResult {
  readonly imported: boolean;
  readonly idempotentReplay: boolean;
  readonly importedAttempts: number;
  readonly totalTargetAttempts: number;
  readonly newCompletions: number;
  readonly totalDistinctCompletions: number;
  readonly guideProgress: number;
  readonly primaryGuideSlug: string | null;
}

export interface PreviewTokenPayload {
  readonly v: 1;
  readonly uid: string;
  readonly sid: string;
  readonly dv: string;
  readonly exp: number;
}

export interface ReconcilableAttempt {
  readonly id: string;
  readonly exerciseContentId: string;
  readonly exerciseRevisionId: string;
  readonly isCorrect: boolean;
  readonly createdAt: Date;
}

export interface ReconciledExerciseSummary {
  readonly exerciseContentId: string;
  readonly firstAttemptId: string;
  readonly firstExerciseRevisionId: string;
  readonly firstAttemptCorrect: boolean;
  readonly orderedAttemptIds: readonly string[];
}

export function signImportPreviewToken(payload: PreviewTokenPayload, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`orbyze-import-preview:v1:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyImportPreviewToken(
  token: string,
  secret: string,
  nowMs = Date.now(),
):
  | { readonly ok: true; readonly payload: PreviewTokenPayload }
  | { readonly ok: false; readonly reason: 'INVALID' | 'EXPIRED' } {
  if (!token || typeof token !== 'string') {
    return { ok: false, reason: 'INVALID' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { ok: false, reason: 'INVALID' };
  }
  const [encoded, sig] = parts;
  if (!encoded || !sig) {
    return { ok: false, reason: 'INVALID' };
  }

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`orbyze-import-preview:v1:${encoded}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { ok: false, reason: 'INVALID' };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as Partial<PreviewTokenPayload>;
    if (
      parsed.v !== 1 ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.sid !== 'string' ||
      typeof parsed.dv !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return { ok: false, reason: 'INVALID' };
    }
    if (nowMs > parsed.exp) {
      return { ok: false, reason: 'EXPIRED' };
    }
    return {
      ok: true,
      payload: {
        v: 1,
        uid: parsed.uid,
        sid: parsed.sid,
        dv: parsed.dv,
        exp: parsed.exp,
      },
    };
  } catch {
    return { ok: false, reason: 'INVALID' };
  }
}

export function hashPreviewToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Ordena tentativas por (createdAt ASC, id ASC) sem alterar horários originais
 * e determina a primeira tentativa cronológica por exercício.
 */
export function reconcileChronologicalAttempts(
  attempts: readonly ReconcilableAttempt[],
): Map<string, ReconciledExerciseSummary> {
  const byExercise = new Map<string, ReconcilableAttempt[]>();
  for (const att of attempts) {
    const list = byExercise.get(att.exerciseContentId) ?? [];
    list.push(att);
    byExercise.set(att.exerciseContentId, list);
  }

  const result = new Map<string, ReconciledExerciseSummary>();
  for (const [exerciseContentId, list] of byExercise.entries()) {
    const sorted = [...list].sort((a, b) => {
      const timeDiff = a.createdAt.getTime() - b.createdAt.getTime();
      if (timeDiff !== 0) {
        return timeDiff;
      }
      return a.id.localeCompare(b.id);
    });
    const first = sorted[0]!;
    result.set(exerciseContentId, {
      exerciseContentId,
      firstAttemptId: first.id,
      firstExerciseRevisionId: first.exerciseRevisionId,
      firstAttemptCorrect: first.isCorrect,
      orderedAttemptIds: sorted.map((a) => a.id),
    });
  }

  return result;
}

export interface MeuEspacoGuideCard {
  readonly guideId: string;
  readonly guideSlug: string;
  readonly guideTitle: string;
  readonly guideStatus: 'PUBLISHED' | 'ARCHIVED';
  readonly isFavorite: boolean;
  readonly completedCount: number;
  readonly totalCount: number;
  readonly percent: number;
  readonly status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  readonly lastActivityAt: string | null;
  readonly nextExerciseSlug: string | null;
  readonly nextExerciseTitle: string | null;
  readonly actionLabel: 'Começar' | 'Continuar' | 'Revisar';
  readonly actionHref: string;
  readonly archivedNotice: string | null;
}

export interface MeuEspacoTotals {
  readonly totalGuides: number;
  readonly completedGuides: number;
  readonly inProgressGuides: number;
  readonly favoriteGuides: number;
  readonly completedExercises: number;
  readonly totalExercises: number;
}

export interface MeuEspacoNextActivity {
  readonly guideSlug: string;
  readonly guideTitle: string;
  readonly exerciseSlug: string | null;
  readonly exerciseTitle: string | null;
  readonly label: string;
  readonly href: string;
}

export interface MeuEspacoDashboard {
  readonly actorKind: 'account' | 'visitor' | 'anonymous';
  readonly retentionDays: number;
  readonly lastActivityAt: string | null;
  readonly totals: MeuEspacoTotals;
  readonly nextActivity: MeuEspacoNextActivity | null;
  readonly importPreview: ImportPreviewResult | null;
  readonly continueGuides: readonly MeuEspacoGuideCard[];
  readonly favoriteGuides: readonly MeuEspacoGuideCard[];
  readonly completedGuides: readonly MeuEspacoGuideCard[];
  readonly allGuides: readonly MeuEspacoGuideCard[];
}

export interface ExpiredVisitorCleanupResult {
  readonly expiredDisposableActorsRemoved: number;
  readonly importedSourceActorsPreserved: number;
  readonly attemptsRemoved: number;
  readonly eventsRemoved: number;
}
